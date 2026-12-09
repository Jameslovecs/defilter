import { TOPICS } from "./shared";
import { jpegDimensions } from "./jpeg";
import {
  AuthError,
  authConfig,
  getIdentity,
  canParticipate,
  deleteFirebaseIdentity,
  type AuthBindings,
} from "./auth-server";
export type Bindings = AuthBindings & {
  DB: D1Database;
  BUCKET: R2Bucket;
  ADMIN_EMAIL?: string;
};
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function fail(status: number, message: string): never {
  throw new HttpError(status, message);
}
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const now = () => Date.now();
const id = () => crypto.randomUUID();
function string(value: unknown, max: number, label: string, min = 0) {
  if (typeof value !== "string") fail(400, `${label} is required.`);
  const s = (value as string).trim();
  if (s.length < min || s.length > max)
    fail(400, `${label} must be ${min}–${max} characters.`);
  return s;
}
async function body(req: Request) {
  if (!req.headers.get("content-type")?.includes("application/json"))
    fail(415, "Send JSON.");
  if (Number(req.headers.get("content-length") || 0) > 20000)
    fail(413, "Request too large.");
  const text = await req.text();
  if (text.length > 20000) fail(413, "Request too large.");
  try {
    const value = JSON.parse(text);
    if (!value || Array.isArray(value) || typeof value !== "object")
      fail(400, "Send a JSON object.");
    return value;
  } catch {
    fail(400, "Invalid JSON.");
  }
}
const blocked = `NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.user_id=? AND b.blocked_id=p.user_id) OR (b.blocked_id=? AND b.user_id=p.user_id))`;
export async function handleApi(
  req: Request,
  env: Bindings,
): Promise<Response> {
  try {
    const { DB: db, BUCKET: bucket } = env;
    const url = new URL(req.url);
    const path = url.pathname
      .replace(/^\/api\/?/, "")
      .split("/")
      .filter(Boolean);
    const method = req.method;
    if (path.join("/") === "auth/config" && method === "GET")
      return json(authConfig(req, env));
    const identity = await getIdentity(req, env);
    const firebaseUid = identity?.id || "";
    const linked = firebaseUid
      ? await db
          .prepare("SELECT profile_id FROM auth_links WHERE firebase_uid=?")
          .bind(firebaseUid)
          .first<{ profile_id: string }>()
      : null;
    const uid = linked?.profile_id || firebaseUid;
    const deletionPending =
      !!firebaseUid &&
      !!(await db
        .prepare("SELECT 1 FROM deleted_auth_users WHERE firebase_uid=?")
        .bind(firebaseUid)
        .first());
    const email = identity?.email || "";
    const admin =
      !!uid &&
      !!identity?.emailVerified &&
      !!email &&
      !!env.ADMIN_EMAIL &&
      email === env.ADMIN_EMAIL.toLowerCase();
    const query = (sql: string, ...args: any[]) =>
      db.prepare(sql).bind(...args);
    const one = async (sql: string, ...args: any[]) =>
      query(sql, ...args).first<any>();
    const rows = async (sql: string, ...args: any[]) =>
      (await query(sql, ...args).all<any>()).results;
    const run = async (sql: string, ...args: any[]) =>
      query(sql, ...args).run();
    if (method !== "GET" && method !== "HEAD") {
      const origin = req.headers.get("origin");
      if (
        !origin ||
        origin !== url.origin ||
        req.headers.get("sec-fetch-site") === "cross-site"
      )
        fail(403, "Please submit from Defilter.");
      if (!uid) fail(401, "Sign in to continue.");
    }
    if (
      deletionPending &&
      path.join("/") === "auth/delete-identity" &&
      method === "POST"
    ) {
      if (!identity || Date.now() / 1000 - identity.authTime > 300)
        fail(401, "Sign in again to finish deleting your account.");
      await deleteFirebaseIdentity(req, env);
      return json({ ok: true });
    }
    if (deletionPending && path[0] !== "me")
      fail(403, "This account has been deleted.");
    const profile = uid
      ? await one("SELECT * FROM profiles WHERE id=?", uid)
      : null;
    const legacyId = req.headers.get("oai-authenticated-user-id") || "";
    const legacyProfile =
      legacyId && legacyId !== uid && !profile
        ? await one(
            "SELECT id,handle FROM profiles WHERE id=? AND NOT EXISTS (SELECT 1 FROM auth_links WHERE profile_id=?)",
            legacyId,
            legacyId,
          )
        : null;
    if (path.join("/") === "auth/migrate" && method === "POST") {
      if (!legacyProfile || !identity || !canParticipate(identity))
        fail(
          403,
          "An existing signed-in profile and verified new login are required.",
        );
      if (Date.now() / 1000 - identity.authTime > 300)
        fail(401, "Sign in again to connect your existing profile.");
      await run(
        "INSERT INTO auth_links(firebase_uid,profile_id) VALUES(?,?)",
        firebaseUid,
        legacyProfile.id,
      );
      return json({ ok: true });
    }
    if (method !== "GET" && method !== "HEAD" && !canParticipate(identity))
      fail(403, "Verify your email before creating a profile or sharing.");
    const requireProfile = (allowSuspended = false) => {
      if (!uid) fail(401, "Sign in to continue.");
      if (!profile) fail(428, "Create your profile first.");
      if (profile.suspended && !allowSuspended)
        fail(
          403,
          "Your account is paused. Contact the site owner through the project repository.",
        );
      return profile;
    };
    const requireShared = async () => {
      requireProfile();
      if (
        !(await one(
          "SELECT id FROM posts WHERE user_id=? AND hidden=0 LIMIT 1",
          uid,
        ))
      )
        fail(428, "Share your first camera moment to join the conversation.");
    };
    const rate = async (action: string, limit: number, window = 3600000) => {
      const time = now();
      const key = `${uid}:${action}:${Math.floor(time / window)}`;
      const r = await one(
        "INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
        key,
        time + window,
      );
      if (r.count > limit)
        fail(429, "You’re moving a little fast. Please try again later.");
      if (Math.random() < 0.02)
        await db.batch([
          query("DELETE FROM rate_limits WHERE expires_at<?", time),
          query("DELETE FROM captures WHERE created_at<?", time - 3600000),
        ]);
    };
    const visiblePost = async (pid: string) => {
      const p = await one(
        `SELECT p.*,u.suspended FROM posts p JOIN profiles u ON u.id=p.user_id WHERE p.id=? AND p.hidden=0 AND u.suspended=0 AND ${blocked}`,
        pid,
        uid,
        uid,
      );
      if (!p) fail(404, "This moment is no longer available.");
      return p;
    };
    const notify = async (
      user: string,
      type: string,
      pid: string | null = null,
      message = "",
    ) => {
      if (user === uid) return;
      await run(
        "INSERT INTO notifications(id,user_id,actor_id,type,post_id,body,created_at) VALUES(?,?,?,?,?,?,?)",
        id(),
        user,
        uid,
        type,
        pid,
        message,
        now(),
      );
    };
    const postSelect = `SELECT p.id,p.user_id,p.caption,p.topic,p.prompt,p.width,p.height,p.created_at,u.handle,u.name,u.color,(SELECT COUNT(*) FROM comments c JOIN profiles cu ON cu.id=c.user_id WHERE c.post_id=p.id AND cu.suspended=0 AND NOT EXISTS(SELECT 1 FROM blocks cb WHERE (cb.user_id=? AND cb.blocked_id=c.user_id) OR (cb.blocked_id=? AND cb.user_id=c.user_id))) AS comment_count,EXISTS(SELECT 1 FROM saves s WHERE s.user_id=? AND s.post_id=p.id) AS saved,EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=? AND f.following_id=p.user_id) AS isFollowing FROM posts p JOIN profiles u ON u.id=p.user_id WHERE p.hidden=0 AND u.suspended=0 AND ${blocked}`;
    const selectArgs = [uid, uid, uid, uid, uid, uid];
    if (path[0] === "health" && method === "GET") {
      await one("SELECT 1");
      return json({ ok: true, version: "1.0.0" });
    }
    if (path[0] === "me" && method === "GET")
      return json({
        signedIn: !!uid,
        account: identity
          ? {
              email,
              emailVerified: identity.emailVerified,
              provider: identity.provider,
              canParticipate: canParticipate(identity),
              deletionPending,
            }
          : null,
        legacyProfile: legacyProfile ? { handle: legacyProfile.handle } : null,
        profile,
        admin,
        hasPosted: profile
          ? !!(await one(
              "SELECT id FROM posts WHERE user_id=? AND hidden=0 LIMIT 1",
              uid,
            ))
          : false,
        unread: uid
          ? (
              await one(
                "SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND seen=0",
                uid,
              )
            ).n
          : 0,
      });
    if (path[0] === "profile" && (method === "POST" || method === "PATCH")) {
      if (profile?.suspended) fail(403, "Your account is paused.");
      const b = await body(req);
      const name = string(b.name, 40, "Name", 1),
        handle = string(b.handle, 24, "Handle", 3).toLowerCase(),
        bio = string(b.bio || "", 180, "Bio");
      if (
        !/^[a-z][a-z0-9_]{2,23}$/.test(handle) ||
        ["admin", "defilter", "support", "example", "moderator"].includes(
          handle,
        )
      )
        fail(
          400,
          "Choose a handle starting with a letter, using 3–24 letters, numbers, or underscores.",
        );
      const color = ["coral", "sage", "blue", "yellow", "lilac"].includes(
        b.color,
      )
        ? b.color
        : "coral";
      if (!profile && b.accepted !== true)
        fail(400, "Please confirm you are 18+ and accept the community rules.");
      if (
        await one(
          "SELECT id FROM profiles WHERE handle=? AND id<>?",
          handle,
          uid,
        )
      )
        fail(409, "That handle is already taken.");
      await rate("profile", 20);
      if (profile)
        await run(
          "UPDATE profiles SET name=?,handle=?,bio=?,color=? WHERE id=?",
          name,
          handle,
          bio,
          color,
          uid,
        );
      else
        await db.batch([
          query(
            "INSERT INTO profiles(id,handle,name,bio,color,created_at,accepted_at) VALUES(?,?,?,?,?,?,?)",
            uid,
            handle,
            name,
            bio,
            color,
            now(),
            now(),
          ),
          query(
            "INSERT INTO auth_links(firebase_uid,profile_id) VALUES(?,?)",
            firebaseUid,
            uid,
          ),
        ]);
      return json({ ok: true });
    }
    if (path[0] === "people" && !path[1] && method === "GET") {
      const term = (url.searchParams.get("q") || "").slice(0, 60);
      return json({
        people: await rows(
          `SELECT u.id,u.handle,u.name,u.bio,u.color,u.created_at,EXISTS(SELECT 1 FROM follows WHERE follower_id=? AND following_id=u.id) AS isFollowing,(SELECT COUNT(*) FROM posts WHERE user_id=u.id AND hidden=0) AS post_count FROM profiles u WHERE u.suspended=0 AND (u.name LIKE ? OR u.handle LIKE ?) AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.user_id=? AND b.blocked_id=u.id) OR (b.blocked_id=? AND b.user_id=u.id)) ORDER BY u.created_at DESC LIMIT 40`,
          uid,
          `%${term}%`,
          `%${term}%`,
          uid,
          uid,
        ),
      });
    }
    if (path[0] === "people" && path[1] && method === "POST") {
      await requireShared();
      const target = await one(
        "SELECT id FROM profiles WHERE handle=? AND suspended=0",
        path[1],
      );
      if (!target || target.id === uid) fail(400, "Choose another member.");
      if (
        await one(
          "SELECT 1 FROM blocks WHERE (user_id=? AND blocked_id=?) OR (user_id=? AND blocked_id=?)",
          uid,
          target.id,
          target.id,
          uid,
        )
      )
        fail(403, "This connection is unavailable.");
      const b = await body(req);
      await rate("follow", 60);
      if (b.follow) {
        const r = await run(
          "INSERT OR IGNORE INTO follows VALUES(?,?,?)",
          uid,
          target.id,
          now(),
        );
        if (r.meta.changes) await notify(target.id, "follow");
      } else
        await run(
          "DELETE FROM follows WHERE follower_id=? AND following_id=?",
          uid,
          target.id,
        );
      return json({ ok: true });
    }
    if (path[0] === "people" && path[1] && method === "GET") {
      const p = await one(
        `SELECT u.id,u.handle,u.name,u.bio,u.color,u.created_at,EXISTS(SELECT 1 FROM follows WHERE follower_id=? AND following_id=u.id) AS isFollowing,(SELECT COUNT(*) FROM posts WHERE user_id=u.id AND hidden=0) AS post_count FROM profiles u WHERE handle=? AND suspended=0 AND NOT EXISTS(SELECT 1 FROM blocks WHERE (user_id=? AND blocked_id=u.id) OR (blocked_id=? AND user_id=u.id))`,
        uid,
        path[1],
        uid,
        uid,
      );
      if (!p) fail(404, "Profile not found.");
      return json({ profile: p });
    }
    if (path[0] === "posts" && method === "GET") {
      if (path[1]) {
        const p = await one(`${postSelect} AND p.id=?`, ...selectArgs, path[1]);
        if (!p) fail(404, "This moment is no longer available.");
        return json({ post: p });
      }
      const params: any[] = [...selectArgs];
      let conditions = "";
      const view = url.searchParams.get("view");
      if (view === "following") {
        requireProfile();
        conditions +=
          " AND EXISTS(SELECT 1 FROM follows WHERE follower_id=? AND following_id=p.user_id)";
        params.push(uid);
      }
      if (view === "saved") {
        requireProfile();
        conditions +=
          " AND EXISTS(SELECT 1 FROM saves WHERE user_id=? AND post_id=p.id)";
        params.push(uid);
      }
      const handle = url.searchParams.get("handle");
      if (handle) {
        conditions += " AND u.handle=?";
        params.push(handle);
      }
      const topic = url.searchParams.get("topic");
      if (topic && TOPICS.includes(topic as any)) {
        conditions += " AND p.topic=?";
        params.push(topic);
      }
      const search = (url.searchParams.get("q") || "").slice(0, 80);
      if (search) {
        conditions +=
          " AND (p.caption LIKE ? OR u.name LIKE ? OR u.handle LIKE ?)";
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      const cursor = url.searchParams.get("cursor");
      if (cursor) {
        const [time, cid] = cursor.split("_");
        if (!/^\d+$/.test(time) || !cid) fail(400, "Invalid cursor.");
        conditions += " AND (p.created_at<? OR (p.created_at=? AND p.id<?))";
        params.push(Number(time), Number(time), cid);
      }
      const posts = await rows(
        `${postSelect}${conditions} ORDER BY p.created_at DESC,p.id DESC LIMIT 13`,
        ...params,
      );
      const more = posts.length > 12;
      if (more) posts.pop();
      const last = posts.at(-1);
      return json({
        posts,
        next: more ? `${last.created_at}_${last.id}` : null,
      });
    }
    if (path[0] === "capture" && method === "POST") {
      requireProfile();
      await rate("capture", 30);
      const token = id();
      await run("INSERT INTO captures VALUES(?,?,?,0)", token, uid, now());
      return json({ token, expiresAt: now() + 600000 });
    }
    if (path[0] === "posts" && method === "POST") {
      requireProfile();
      if (!req.headers.get("content-type")?.startsWith("multipart/form-data"))
        fail(415, "A camera form is required.");
      if (Number(req.headers.get("content-length") || 0) > 10500000)
        fail(413, "Please use a photo under 10 MB.");
      await rate("post-attempt", 15);
      const reader = req.body?.getReader();
      if (!reader) fail(400, "A camera form is required.");
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        total += chunk.value.byteLength;
        if (total > 10500000) {
          await reader.cancel();
          fail(413, "Please use a photo under 10 MB.");
        }
        chunks.push(chunk.value);
      }
      const payload = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        payload.set(chunk, offset);
        offset += chunk.length;
      }
      let form: FormData;
      try {
        form = await new Response(payload, {
          headers: { "Content-Type": req.headers.get("content-type")! },
        }).formData();
      } catch {
        fail(400, "Invalid camera form.");
      }
      const photo = form.get("photo");
      if (
        !(photo instanceof File) ||
        photo.size < 100 ||
        photo.size > 10000000 ||
        photo.type !== "image/jpeg"
      )
        fail(400, "A camera JPEG under 10 MB is required.");
      const caption = string(form.get("caption"), 500, "Caption", 1),
        topic = string(form.get("topic"), 40, "Topic"),
        prompt = string(form.get("prompt") || "", 150, "Prompt"),
        token = string(form.get("token"), 80, "Capture token", 1);
      if (!TOPICS.includes(topic as any)) fail(400, "Choose a valid topic.");
      const width = Number(form.get("width")),
        height = Number(form.get("height"));
      if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 100 ||
        height < 100 ||
        width > 8192 ||
        height > 8192
      )
        fail(400, "Invalid camera dimensions.");
      const bytes = new Uint8Array(await photo.arrayBuffer());
      const actual = jpegDimensions(bytes);
      if (!actual || actual.width !== width || actual.height !== height)
        fail(400, "Invalid camera JPEG or dimensions.");
      await rate("post", 5);
      await rate("post-day", 20, 86400000);
      const claim = await run(
        "UPDATE captures SET used=1 WHERE id=? AND user_id=? AND used=0 AND created_at>?",
        token,
        uid,
        now() - 600000,
      );
      if (!claim.meta.changes)
        fail(
          400,
          "Your camera session expired or was used. Please take a new photo.",
        );
      const pid = id(),
        key = `photos/${uid}/${pid}.jpg`;
      await bucket.put(key, bytes, {
        httpMetadata: { contentType: "image/jpeg" },
      });
      try {
        await run(
          "INSERT INTO posts(id,user_id,caption,topic,prompt,photo_key,width,height,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
          pid,
          uid,
          caption,
          topic,
          prompt,
          key,
          width,
          height,
          now(),
        );
      } catch (e) {
        await bucket.delete(key);
        throw e;
      }
      return json({ id: pid }, 201);
    }
    if (path[0] === "posts" && path[1] && method === "DELETE") {
      requireProfile();
      const p = await one("SELECT * FROM posts WHERE id=?", path[1]);
      if (!p || p.user_id !== uid) fail(404, "Moment not found.");
      await bucket.delete(p.photo_key);
      await run("DELETE FROM posts WHERE id=?", p.id);
      return json({ ok: true });
    }
    if (path[0] === "photos" && path[1] && method === "GET") {
      const p = await visiblePost(path[1]);
      const object = await bucket.get(p.photo_key);
      if (!object) fail(404, "Photo not found.");
      return new Response(object.body, {
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": "inline",
        },
      });
    }
    if (path[0] === "comments" && path[1]) {
      const p = await visiblePost(path[1]);
      if (method === "GET")
        return json({
          comments: await rows(
            `SELECT c.id,c.user_id,c.body,c.created_at,u.handle,u.name,u.color FROM comments c JOIN profiles u ON u.id=c.user_id WHERE c.post_id=? AND u.suspended=0 AND NOT EXISTS(SELECT 1 FROM blocks WHERE (user_id=? AND blocked_id=c.user_id) OR (blocked_id=? AND user_id=c.user_id)) ORDER BY c.created_at DESC LIMIT 100`,
            p.id,
            uid,
            uid,
          ).then((items) => items.reverse()),
        });
      if (method === "POST") {
        await requireShared();
        const b = await body(req);
        const text = string(b.body, 500, "Reply", 1);
        await rate("comment", 30);
        await run(
          "INSERT INTO comments VALUES(?,?,?,?,?)",
          id(),
          p.id,
          uid,
          text,
          now(),
        );
        await notify(p.user_id, "reply", p.id, text);
        return json({ ok: true }, 201);
      }
      if (method === "DELETE") {
        requireProfile();
        const c = await one(
          "SELECT * FROM comments WHERE id=? AND post_id=?",
          path[2] || "",
          p.id,
        );
        if (!c || (c.user_id !== uid && p.user_id !== uid))
          fail(404, "Reply not found.");
        await run("DELETE FROM comments WHERE id=?", c.id);
        return json({ ok: true });
      }
    }
    if (path[0] === "save" && path[1] && method === "POST") {
      requireProfile();
      const p = await visiblePost(path[1]);
      const b = await body(req);
      await rate("save", 120);
      if (b.saved)
        await run(
          "INSERT OR IGNORE INTO saves VALUES(?,?,?)",
          uid,
          p.id,
          now(),
        );
      else
        await run("DELETE FROM saves WHERE user_id=? AND post_id=?", uid, p.id);
      return json({ ok: true });
    }
    if (path[0] === "notifications") {
      requireProfile();
      if (method === "GET")
        return json({
          notifications: await rows(
            `SELECT n.id,n.type,n.post_id,n.body,n.created_at,n.seen,u.handle,u.name,u.color FROM notifications n JOIN profiles u ON u.id=n.actor_id WHERE n.user_id=? AND u.suspended=0 AND NOT EXISTS(SELECT 1 FROM blocks WHERE (user_id=? AND blocked_id=n.actor_id) OR (blocked_id=? AND user_id=n.actor_id)) ORDER BY n.created_at DESC LIMIT 100`,
            uid,
            uid,
            uid,
          ),
        });
      if (method === "POST") {
        await run("UPDATE notifications SET seen=1 WHERE user_id=?", uid);
        return json({ ok: true });
      }
    }
    if (path[0] === "blocks") {
      requireProfile(method === "GET");
      if (method === "GET")
        return json({
          people: await rows(
            "SELECT u.id,u.handle,u.name,u.color FROM blocks b JOIN profiles u ON u.id=b.blocked_id WHERE b.user_id=?",
            uid,
          ),
        });
      if (method === "POST") {
        const b = await body(req);
        const p = await one(
          "SELECT id FROM profiles WHERE handle=?",
          string(b.handle, 24, "Handle", 1),
        );
        if (!p || p.id === uid) fail(400, "Choose another member.");
        await rate("block", 60);
        if (b.block) {
          await db.batch([
            query(
              "INSERT OR IGNORE INTO blocks VALUES(?,?,?)",
              uid,
              p.id,
              now(),
            ),
            query(
              "DELETE FROM follows WHERE (follower_id=? AND following_id=?) OR (follower_id=? AND following_id=?)",
              uid,
              p.id,
              p.id,
              uid,
            ),
          ]);
        } else
          await run(
            "DELETE FROM blocks WHERE user_id=? AND blocked_id=?",
            uid,
            p.id,
          );
        return json({ ok: true });
      }
    }
    if (path[0] === "reports" && method === "POST") {
      requireProfile();
      const b = await body(req);
      const p = await visiblePost(string(b.postId, 80, "Moment", 1));
      const reason = string(b.reason, 60, "Reason", 1),
        detail = string(b.detail || "", 500, "Details");
      if (
        ![
          "Edited or misleading",
          "Harassment or hate",
          "Sexual or violent content",
          "Spam or scam",
          "Privacy concern",
          "Other",
        ].includes(reason)
      )
        fail(400, "Choose a report reason.");
      const cid = b.commentId ? string(b.commentId, 80, "Reply", 1) : null;
      if (
        cid &&
        !(await one(
          "SELECT id FROM comments WHERE id=? AND post_id=?",
          cid,
          p.id,
        ))
      )
        fail(404, "Reply not found.");
      await rate("report", 10);
      await run(
        "INSERT INTO reports(id,reporter_id,post_id,comment_id,reason,detail,created_at) VALUES(?,?,?,?,?,?,?)",
        id(),
        uid,
        p.id,
        cid,
        reason,
        detail,
        now(),
      );
      return json({ ok: true }, 201);
    }
    if (path[0] === "account" && path[1] === "export" && method === "GET") {
      requireProfile(true);
      const posts = await rows(
        "SELECT id,caption,topic,prompt,width,height,created_at,hidden FROM posts WHERE user_id=?",
        uid,
      );
      return json({
        exportedAt: new Date().toISOString(),
        profile,
        posts: posts.map((p) => ({
          ...p,
          photoUrl: `${url.origin}/api/photos/${p.id}`,
        })),
        comments: await rows("SELECT * FROM comments WHERE user_id=?", uid),
        follows: await rows(
          "SELECT u.handle FROM follows f JOIN profiles u ON u.id=f.following_id WHERE follower_id=?",
          uid,
        ),
        saved: await rows("SELECT post_id FROM saves WHERE user_id=?", uid),
      });
    }
    if (path[0] === "account" && method === "DELETE") {
      requireProfile(true);
      const b = await body(req);
      if (b.confirm !== profile.handle)
        fail(400, "Type your handle to confirm deletion.");
      if (!identity || Date.now() / 1000 - identity.authTime > 300)
        fail(401, "Confirm your sign-in again before deleting your account.");
      const photos = await rows(
        "SELECT photo_key FROM posts WHERE user_id=?",
        uid,
      );
      for (let i = 0; i < photos.length; i += 100)
        await bucket.delete(photos.slice(i, i + 100).map((p) => p.photo_key));
      await db.batch([
        query(
          "INSERT INTO deleted_auth_users(firebase_uid,deleted_at) VALUES(?,?) ON CONFLICT(firebase_uid) DO NOTHING",
          firebaseUid,
          now(),
        ),
        query("DELETE FROM profiles WHERE id=?", uid),
      ]);
      try {
        await deleteFirebaseIdentity(req, env);
        return json({ ok: true, identityDeleted: true });
      } catch {
        return json({ ok: true, identityDeleted: false }, 202);
      }
    }
    if (path[0] === "admin") {
      if (!admin) fail(403, "Moderator access required.");
      if (method === "GET")
        return json({
          reports: await rows(
            `SELECT r.*,p.caption,p.user_id,u.handle,u.name,c.body AS comment_body,reporter.handle AS reporter FROM reports r LEFT JOIN posts p ON p.id=r.post_id LEFT JOIN profiles u ON u.id=p.user_id LEFT JOIN profiles reporter ON reporter.id=r.reporter_id LEFT JOIN comments c ON c.id=r.comment_id WHERE r.status='open' ORDER BY r.created_at ASC LIMIT 100`,
          ),
        });
      if (method === "POST") {
        const b = await body(req);
        const r = await one(
          "SELECT * FROM reports WHERE id=?",
          string(b.reportId, 80, "Report", 1),
        );
        if (!r) fail(404, "Report not found.");
        if (!["dismiss", "remove", "suspend"].includes(b.action))
          fail(400, "Invalid review action.");
        const p = await one("SELECT * FROM posts WHERE id=?", r.post_id);
        if (b.action === "remove") {
          if (r.comment_id)
            await run("DELETE FROM comments WHERE id=?", r.comment_id);
          else if (p) await run("UPDATE posts SET hidden=1 WHERE id=?", p.id);
        }
        if (b.action === "suspend") {
          const author = r.comment_id
            ? (
                await one(
                  "SELECT user_id FROM comments WHERE id=?",
                  r.comment_id,
                )
              )?.user_id
            : p?.user_id;
          if (author)
            await run("UPDATE profiles SET suspended=1 WHERE id=?", author);
        }
        await run("UPDATE reports SET status=? WHERE id=?", b.action, r.id);
        return json({ ok: true });
      }
    }
    return json({ error: "Not found." }, 404);
  } catch (e) {
    if (e instanceof HttpError || e instanceof AuthError)
      return json({ error: e.message }, e.status);
    console.error(
      "Defilter API error",
      e instanceof Error ? e.message : "Unknown failure",
    );
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
