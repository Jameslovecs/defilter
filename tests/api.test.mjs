import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
await mkdir("work", { recursive: true });
await build({
  entryPoints: ["tests/worker.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  outfile: "work/test-worker.mjs",
});
const mf = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: "work/test-worker.mjs",
    compatibilityDate: "2026-05-01",
    d1Databases: { DB: "defilter-test" },
    r2Buckets: ["BUCKET"],
    bindings: { ADMIN_EMAIL: "mod@test.invalid" },
  }),
);
const db = await mf.getD1Database("DB");
for (const sql of (await readFile("drizzle/0000_schema.sql", "utf8")).split(
  "--> statement-breakpoint",
))
  await db.prepare(sql.trim()).run();
let checks = 0;
async function call(
  path,
  {
    user,
    method = "GET",
    body,
    origin = "https://defilter.test",
    status = 200,
    raw = false,
  } = {},
) {
  const headers = {};
  if (user) {
    headers["oai-authenticated-user-id"] = user;
    headers["oai-authenticated-user-email"] =
      user === "mod" ? "mod@test.invalid" : `${user}@test.invalid`;
  }
  if (method !== "GET") headers.origin = origin;
  if (body instanceof FormData) {
    const request = new Request("https://defilter.test", {
      method: "POST",
      body,
    });
    headers["content-type"] = request.headers.get("content-type");
    body = await request.arrayBuffer();
  } else if (body) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(body);
  }
  const r = await mf.dispatchFetch("https://defilter.test/api/" + path, {
    method,
    headers,
    body,
  });
  const data = raw ? await r.arrayBuffer() : await r.json();
  assert.equal(r.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
  checks++;
  return data;
}
const create = async (user) =>
  call("profile", {
    user,
    method: "POST",
    body: {
      name: user,
      handle: user === "mod" ? "reviewer" : user,
      bio: "A real human.",
      color: "sage",
      accepted: true,
    },
  });
const jpeg = await readFile("public/examples/coffee.jpg");
async function post(user, caption = "A small good thing", token) {
  token ||= (await call("capture", { user, method: "POST" })).token;
  const f = new FormData();
  f.set("photo", new Blob([jpeg], { type: "image/jpeg" }), "photo.jpg");
  f.set("caption", caption);
  f.set("topic", "Little joys");
  f.set("prompt", "");
  f.set("token", token);
  f.set("width", "1000");
  f.set("height", "667");
  return {
    form: f,
    result: await call("posts", { user, method: "POST", body: f, status: 201 }),
  };
}
try {
  assert.equal((await call("health")).ok, true);
  assert.equal((await call("me")).signedIn, false);
  await call("capture", { method: "POST", status: 401 });
  await call("profile", {
    user: "alice",
    method: "POST",
    origin: "https://evil.test",
    body: {},
    status: 403,
  });
  await call("profile", {
    user: "alice",
    method: "POST",
    body: { name: "Alice", handle: "alice", accepted: false },
    status: 400,
  });
  await create("alice");
  await create("bobby");
  await create("mod");
  await call("profile", {
    user: "charlie",
    method: "POST",
    body: { name: "C", handle: "alice", accepted: true },
    status: 409,
  });
  assert.equal((await call("me", { user: "alice" })).hasPosted, false);
  await call("people/bobby", {
    user: "alice",
    method: "POST",
    body: { follow: true },
    status: 428,
  });
  assert.equal((await call("people/alice")).profile.handle, "alice");
  const a = await post("alice");
  const aid = a.result.id;
  await call("posts", {
    user: "alice",
    method: "POST",
    body: a.form,
    status: 400,
  }); // replay rejected
  assert.equal((await call("posts")).posts[0].id, aid);
  assert.equal((await call("me", { user: "alice" })).hasPosted, true);
  assert.equal(
    (await call(`photos/${aid}`, { raw: true })).byteLength,
    jpeg.byteLength,
  );
  await call(`posts/${aid}`, { user: "bobby", method: "DELETE", status: 404 });
  await call(`comments/${aid}`, {
    user: "bobby",
    method: "POST",
    body: { body: "hello" },
    status: 428,
  });
  const b = await post("bobby", "The view from here");
  const bid = b.result.id;
  await call("people/alice", {
    user: "bobby",
    method: "POST",
    body: { follow: true },
  });
  assert.equal(
    (await call("posts?view=following", { user: "bobby" })).posts[0].id,
    aid,
  );
  await call(`comments/${aid}`, {
    user: "bobby",
    method: "POST",
    body: { body: "What a lovely little moment." },
    status: 201,
  });
  assert.equal((await call(`comments/${aid}`)).comments.length, 1);
  assert.equal(
    (await call("notifications", { user: "alice" })).notifications.length,
    2,
  );
  await call("notifications", { user: "alice", method: "POST" });
  assert.equal((await call("me", { user: "alice" })).unread, 0);
  await call(`save/${aid}`, {
    user: "bobby",
    method: "POST",
    body: { saved: true },
  });
  assert.equal(
    (await call("posts?view=saved", { user: "bobby" })).posts[0].id,
    aid,
  );
  assert.equal(
    (await call("posts?view=saved", { user: "alice" })).posts.length,
    0,
  );
  await call("posts?view=saved", { status: 401 });
  assert.equal((await call("posts?q=small")).posts.length, 1);
  assert.equal((await call("posts?topic=Outside")).posts.length, 0);
  await call("blocks", {
    user: "alice",
    method: "POST",
    body: { handle: "bobby", block: true },
  });
  assert.equal((await call("posts", { user: "alice" })).posts.length, 1);
  assert.equal(
    (await call(`comments/${aid}`, { user: "alice" })).comments.length,
    0,
  );
  await call(`photos/${aid}`, { user: "bobby", raw: true, status: 404 });
  await call(`comments/${aid}`, {
    user: "bobby",
    method: "POST",
    body: { body: "blocked" },
    status: 404,
  });
  await call("people/alice", {
    user: "bobby",
    method: "POST",
    body: { follow: true },
    status: 403,
  });
  assert.equal((await call("posts")).posts.length, 2); // public remains public
  await call("blocks", {
    user: "alice",
    method: "POST",
    body: { handle: "bobby", block: false },
  });
  await call("reports", {
    user: "bobby",
    method: "POST",
    body: {
      postId: aid,
      reason: "Edited or misleading",
      detail: "Review please",
    },
    status: 201,
  });
  await call("admin", { user: "alice", status: 403 });
  let report = (await call("admin", { user: "mod" })).reports[0];
  await call("admin", {
    user: "mod",
    method: "POST",
    body: { reportId: report.id, action: "remove" },
  });
  await call(`posts/${aid}`, { status: 404 });
  await call(`photos/${aid}`, { raw: true, status: 404 });
  assert.equal((await call("posts")).posts.length, 1);
  const exportData = await call("account/export", { user: "alice" });
  assert.equal(exportData.posts.length, 1);
  assert.equal(exportData.profile.handle, "alice");
  await call("account", {
    user: "alice",
    method: "DELETE",
    body: { confirm: "wrong" },
    status: 400,
  });
  await call("account", {
    user: "alice",
    method: "DELETE",
    body: { confirm: "alice" },
  });
  assert.equal((await call("me", { user: "alice" })).profile, null);
  const bucket = await mf.getR2Bucket("BUCKET");
  assert.equal((await bucket.list()).objects.length, 1);
  assert.equal(
    (await db.prepare("SELECT COUNT(*) n FROM comments").first()).n,
    0,
  );
  const c = await post("bobby", "Another small moment");
  await call(`posts/${c.result.id}`, { user: "bobby", method: "DELETE" });
  await call(`photos/${c.result.id}`, { raw: true, status: 404 });
  await call("reports", {
    user: "mod",
    method: "POST",
    body: { postId: bid, reason: "Spam or scam" },
    status: 201,
  });
  report = (await call("admin", { user: "mod" })).reports[0];
  await call("admin", {
    user: "mod",
    method: "POST",
    body: { reportId: report.id, action: "suspend" },
  });
  await call("capture", { user: "bobby", method: "POST", status: 403 });
  assert.equal((await call("posts")).posts.length, 0);
  await call("account/export", { user: "bobby" });
  await call("blocks", { user: "bobby" });
  await call("account", {
    user: "bobby",
    method: "DELETE",
    body: { confirm: "bobby" },
  });
  assert.equal((await bucket.list()).objects.length, 0);
  await create("dora");
  const expired = (await call("capture", { user: "dora", method: "POST" }))
    .token;
  await db
    .prepare("UPDATE captures SET created_at=? WHERE id=?")
    .bind(Date.now() - 700000, expired)
    .run();
  a.form.set("token", expired);
  await call("posts", {
    user: "dora",
    method: "POST",
    body: a.form,
    status: 400,
  });
  const token = (await call("capture", { user: "dora", method: "POST" })).token;
  a.form.set("token", token);
  await call("posts", {
    user: "mod",
    method: "POST",
    body: a.form,
    status: 400,
  });
  a.form.set("width", "1001");
  await call("posts", {
    user: "dora",
    method: "POST",
    body: a.form,
    status: 400,
  });
  a.form.set("width", "1000");
  a.form.set(
    "photo",
    new Blob([new Uint8Array(200)], { type: "image/jpeg" }),
    "fake.jpg",
  );
  await call("posts", {
    user: "dora",
    method: "POST",
    body: a.form,
    status: 400,
  });
  await call("posts", {
    user: "dora",
    method: "POST",
    body: { caption: "No photo" },
    status: 415,
  });
  await call("profile", {
    user: "dora",
    method: "PATCH",
    body: { name: "dora", handle: "dora", bio: "x".repeat(181) },
    status: 400,
  });
  await call("posts?cursor=bad", { status: 400 });
  await create("eve");
  const statuses = await Promise.all(
    Array.from({ length: 35 }, () =>
      mf
        .dispatchFetch("https://defilter.test/api/capture", {
          method: "POST",
          headers: {
            origin: "https://defilter.test",
            "oai-authenticated-user-id": "eve",
            "oai-authenticated-user-email": "eve@test.invalid",
          },
        })
        .then((r) => r.status),
    ),
  );
  assert.equal(statuses.filter((s) => s === 200).length, 30);
  assert.equal(statuses.filter((s) => s === 429).length, 5);
  checks += 35;
  console.log(
    `PASS: ${checks} API checks. Auth, CSRF, onboarding, camera token replay, persistence, ownership, follows, comments, notifications, private saves, search, blocks, reports, moderation, export, and deletion.`,
  );
} finally {
  await mf.dispose();
}
