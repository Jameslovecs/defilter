"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Aperture,
  Bell,
  Bookmark,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Compass,
  Download,
  Ellipsis,
  Eye,
  Flag,
  Focus,
  HeartHandshake,
  Home,
  Image as ImageIcon,
  Info,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  dailyPrompt,
  EXAMPLES,
  TOPICS,
  type Comment,
  type Notification,
  type Post,
  type Profile,
} from "../lib/shared";

type Me = {
  signedIn: boolean;
  profile: Profile | null;
  admin: boolean;
  hasPosted: boolean;
  unread: number;
};
type ModalState = {
  type:
    | "signin"
    | "profile"
    | "camera"
    | "post"
    | "report"
    | "rules"
    | "privacy"
    | "about"
    | "delete"
    | "block"
    | "deletePost";
  post?: Post;
  commentId?: string;
  handle?: string;
  prompt?: string;
} | null;
type View =
  "feed" | "explore" | "saved" | "activity" | "profile" | "settings" | "admin";
if (import.meta.env.DEV && typeof window !== "undefined") {
  import("../lib/local-test-camera").then((m) => m.installLocalTestCamera());
}
const initialMe: Me = {
  signedIn: false,
  profile: null,
  admin: false,
  hasPosted: false,
  unread: 0,
};
async function api(path: string, options: RequestInit = {}) {
  const response = await fetch(`/api/${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  const data: any = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Unable to connect. Please try again.");
  return data;
}
const send = (path: string, data: unknown, method = "POST") =>
  api(path, { method, body: JSON.stringify(data) });
const photoUrl = (p: Post) => p.photo || `/api/photos/${p.id}`;
function timeAgo(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? `${minutes}m ago`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)}h ago`
        : new Date(time).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
}
function Avatar({
  name,
  color = "coral",
  small = false,
}: {
  name: string;
  color?: string;
  small?: boolean;
}) {
  return (
    <span
      className={`avatar ${color} ${small ? "small" : ""}`}
      aria-hidden="true"
    >
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <Focus size={28} strokeWidth={2.5} />
      </span>
      defilter<span className="brand-dot">.</span>
    </span>
  );
}
function Modal({
  children,
  title,
  onClose,
  wide = false,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el?.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-label={title}
    >
      <div className="modal-header">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Empty({
  icon: Icon = Camera,
  title,
  children,
  action,
}: {
  icon?: any;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={28} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

export default function Defilter() {
  const [me, setMe] = useState<Me>(initialMe),
    [ready, setReady] = useState(false),
    [view, setView] = useState<View>("feed"),
    [tab, setTab] = useState("everyone"),
    [topic, setTopic] = useState("All moments"),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [handle, setHandle] = useState(""),
    [person, setPerson] = useState<Profile | null>(null),
    [posts, setPosts] = useState<Post[]>([]),
    [next, setNext] = useState<string | null>(null),
    [people, setPeople] = useState<Profile[]>([]),
    [notifications, setNotifications] = useState<Notification[]>([]),
    [blocks, setBlocks] = useState<Profile[]>([]),
    [reports, setReports] = useState<any[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [modal, setModal] = useState<ModalState>(null),
    [toast, setToast] = useState(""),
    [mobile, setMobile] = useState(false),
    [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false);
  const prompt = dailyPrompt();
  const refreshMe = useCallback(async () => {
    const data = await api("me");
    setMe(data);
    return data as Me;
  }, []);
  const refresh = () => {
    setRevision((v) => v + 1);
    refreshMe().catch(() => {});
  };
  const notify = (text: string) => setToast(text);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    refreshMe()
      .catch((e) => setError(e.message))
      .finally(() => setReady(true));
    const p = new URLSearchParams(location.search).get("post");
    if (p)
      api(`posts/${encodeURIComponent(p)}`)
        .then((d) => setModal({ type: "post", post: d.post }))
        .catch((e) => setToast(e.message));
  }, [refreshMe]);
  useEffect(() => {
    if (!ready) return;
    if (me.signedIn && !me.profile) setModal({ type: "profile" });
  }, [ready, me.signedIn, me.profile]);
  useEffect(() => {
    if (!me.signedIn) return;
    const id = setInterval(() => refreshMe().catch(() => {}), 45000);
    return () => clearInterval(id);
  }, [me.signedIn, refreshMe]);
  const ensure = (shared = false) => {
    if (!me.signedIn) {
      setModal({ type: "signin" });
      return false;
    }
    if (!me.profile) {
      setModal({ type: "profile" });
      return false;
    }
    if (shared && !me.hasPosted) {
      setModal({ type: "camera" });
      notify("One real moment opens the conversation. Share yours first.");
      return false;
    }
    return true;
  };
  const navigate = (v: View, h = "") => {
    if (["saved", "activity", "settings", "admin"].includes(v) && !ensure())
      return;
    if (v === "profile" && !h) {
      if (!ensure()) return;
      h = me.profile!.handle;
    }
    setView(v);
    setHandle(h);
    setSearch("");
    setQuery("");
    setTopic("All moments");
    setMobile(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const params = (cursor?: string) => {
    const p = new URLSearchParams();
    p.set(
      "view",
      view === "saved"
        ? "saved"
        : tab === "following" && view === "feed"
          ? "following"
          : "everyone",
    );
    if (view === "profile") p.set("handle", handle);
    if (topic !== "All moments") p.set("topic", topic);
    if (query) p.set("q", query);
    if (cursor) p.set("cursor", cursor);
    return p.toString();
  };
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setLoading(true);
    setError("");
    setPosts([]);
    setPerson(null);
    setNext(null);
    (async () => {
      if (["feed", "explore", "saved", "profile"].includes(view)) {
        const p = new URLSearchParams();
        p.set(
          "view",
          view === "saved"
            ? "saved"
            : tab === "following" && view === "feed"
              ? "following"
              : "everyone",
        );
        if (view === "profile") p.set("handle", handle);
        if (topic !== "All moments") p.set("topic", topic);
        if (query) p.set("q", query);
        const [d, extra] = await Promise.all([
          api(`posts?${p}`),
          view === "profile"
            ? api(`people/${encodeURIComponent(handle)}`)
            : view === "explore"
              ? api(`people?q=${encodeURIComponent(query)}`)
              : Promise.resolve(null),
        ]);
        if (alive) {
          setPosts(d.posts);
          setNext(d.next);
          if (view === "profile") setPerson(extra.profile);
          if (view === "explore") setPeople(extra.people);
        }
      } else if (view === "activity") {
        const d = await api("notifications");
        if (alive) setNotifications(d.notifications);
      } else if (view === "settings") {
        const d = await api("blocks");
        if (alive) setBlocks(d.people);
      } else if (view === "admin") {
        const d = await api("admin");
        if (alive) setReports(d.reports);
      }
    })()
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ready, view, tab, topic, query, handle, revision]);
  const act = async (action: () => Promise<any>, message?: string) => {
    try {
      await action();
      if (message) notify(message);
      refresh();
      return true;
    } catch (e) {
      notify((e as Error).message);
      return false;
    }
  };
  const toggleSave = async (p: Post) => {
    if (!ensure()) return;
    try {
      await send(`save/${p.id}`, { saved: !p.saved });
      setPosts((ps) =>
        ps.map((x) => (x.id === p.id ? { ...x, saved: p.saved ? 0 : 1 } : x)),
      );
      if (modal?.post?.id === p.id)
        setModal({ ...modal, post: { ...p, saved: p.saved ? 0 : 1 } });
      notify(p.saved ? "Removed from saved moments." : "Saved just for you.");
      if (view === "saved") refresh();
    } catch (e) {
      notify((e as Error).message);
    }
  };
  const follow = async (p: Profile | Post) => {
    if (!ensure(true)) return;
    await act(
      () => send(`people/${p.handle}`, { follow: !p.isFollowing }),
      p.isFollowing ? "Unfollowed." : "You’re now following " + p.name + ".",
    );
  };
  const openPost = (p: Post) => {
    setModal({ type: "post", post: p });
  };
  const sharePost = async (p: Post) => {
    const url = `${location.origin}/?post=${p.id}`;
    try {
      await navigator.clipboard.writeText(url);
      notify("Moment link copied.");
    } catch {
      notify("Copy this link from your browser: " + url);
    }
  };
  const navItems: [View, string, any][] = [
    ["feed", "Your feed", Home],
    ["explore", "Explore", Compass],
    ["activity", "Activity", Bell],
    ["saved", "Saved moments", Bookmark],
  ];
  const title =
    view === "feed"
      ? "Your daily dose of real."
      : view === "explore"
        ? "A world of ordinary wonders."
        : view === "saved"
          ? "A little worth keeping."
          : view === "activity"
            ? "Good things start with hello."
            : view === "settings"
              ? "Make yourself at home."
              : view === "admin"
                ? "Keep the community kind."
                : "Come as you are.";
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {mobile && (
        <div className="mobile-scrim" onClick={() => setMobile(false)} />
      )}
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <button
          className="brand-button"
          onClick={() => navigate("feed")}
          aria-label="Defilter home"
        >
          <Brand />
        </button>
        <div className="sidebar-tag">Less perfect. More connected.</div>
        <nav aria-label="Main navigation">
          {navItems.map(([v, label, Icon]) => (
            <button
              key={v}
              className={`nav-item ${view === v ? "active" : ""}`}
              onClick={() => navigate(v)}
            >
              <Icon size={21} />
              <span>{label}</span>
              {v === "activity" && me.unread > 0 && (
                <span className="notification-count">
                  {me.unread > 9 ? "9+" : me.unread}
                </span>
              )}
            </button>
          ))}
          <span className="nav-divider" />
          <button
            className={`nav-item ${view === "profile" ? "active" : ""}`}
            onClick={() => navigate("profile")}
          >
            <User size={21} />
            Your profile
          </button>
          <button
            className={`nav-item ${view === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Settings size={21} />
            Settings
          </button>
          {me.admin && (
            <button
              className={`nav-item ${view === "admin" ? "active" : ""}`}
              onClick={() => navigate("admin")}
            >
              <Shield size={21} />
              Moderation
            </button>
          )}
        </nav>
        <button
          className="button primary share-button"
          onClick={() => {
            if (ensure()) setModal({ type: "camera" });
          }}
        >
          <Plus size={20} />
          Share a moment
        </button>
        <div className="sidebar-bottom">
          <div className="mini-manifesto">
            <HeartHandshake size={23} />
            <p>
              A little less scrolling.
              <br />
              <strong>A little more belonging.</strong>
            </p>
          </div>
          <div className="sidebar-links">
            <button onClick={() => setModal({ type: "about" })}>
              Our story
            </button>
            <span>·</span>
            <button onClick={() => setModal({ type: "rules" })}>
              Guidelines
            </button>
            <span>·</span>
            <button onClick={() => setModal({ type: "privacy" })}>
              Privacy
            </button>
          </div>
          <button
            className="account-button"
            onClick={() =>
              me.profile
                ? navigate("profile")
                : setModal({ type: me.signedIn ? "profile" : "signin" })
            }
          >
            <Avatar
              name={me.profile?.name || "You"}
              color={me.profile?.color}
            />
            <span>
              <strong>{me.profile?.name || "Your unfiltered self"}</strong>
              <small>
                {me.profile
                  ? "@" + me.profile.handle
                  : "Join the good kind of social"}
              </small>
            </span>
            {me.profile ? <ChevronRight size={17} /> : <LogIn size={18} />}
          </button>
        </div>
      </aside>
      <div className="page-shell">
        <header className="topbar">
          <div className="mobile-brand">
            <button
              className="icon-button"
              aria-label="Open navigation"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={24} />
            </button>
            <button className="brand-button" onClick={() => navigate("feed")}>
              <Brand />
            </button>
          </div>
          <div className="topbar-label">
            <span className="tiny-sun">
              <Sun size={18} />
            </span>
            A space to be yourself
          </div>
          <div className="topbar-actions">
            <button
              className="icon-button"
              aria-label="Search moments and people"
              onClick={() => navigate("explore")}
            >
              <Search size={21} />
            </button>
            <button
              className="icon-button notification-button"
              aria-label={
                me.unread ? `${me.unread} unread notifications` : "Activity"
              }
              onClick={() => navigate("activity")}
            >
              <Bell size={21} />
              {me.unread > 0 && <span className="notification-dot" />}
            </button>
            {me.profile ? (
              <button
                className="profile-icon"
                aria-label="Your profile"
                onClick={() => navigate("profile")}
              >
                <Avatar name={me.profile.name} color={me.profile.color} small />
              </button>
            ) : (
              <button
                className="button compact dark"
                onClick={() =>
                  setModal({ type: me.signedIn ? "profile" : "signin" })
                }
              >
                Join Defilter
              </button>
            )}
          </div>
        </header>
        <main id="main" className="main-layout">
          <section className="main-column">
            {me.profile?.suspended ? (
              <div className="notice">
                <Shield size={20} />
                <p>
                  Your account is paused. You can still export or delete your
                  data in{" "}
                  <button
                    className="text-button"
                    onClick={() => navigate("settings")}
                  >
                    Settings
                  </button>
                  .
                </p>
              </div>
            ) : null}
            {view === "feed" && (
              <div className="hero">
                <div className="hero-copy">
                  <span className="eyebrow">
                    <span />
                    REAL LIFE. GOOD COMPANY.
                  </span>
                  <h1>
                    Life looks better
                    <br />
                    <span>unfiltered.</span>
                    <svg
                      className="hand-line"
                      width="270"
                      height="16"
                      viewBox="0 0 270 16"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 11Q133-6 266 7M38 14Q160 2 239 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                  </h1>
                  <p>
                    No touch-ups. No keeping up.
                    <br />
                    Just everyday moments, and the people in them.
                  </p>
                  <button
                    className="button primary"
                    onClick={() => {
                      if (ensure()) setModal({ type: "camera" });
                    }}
                  >
                    <Camera size={19} />
                    Share your real
                  </button>
                  <div className="hero-note">
                    <ShieldCheck size={14} />
                    Camera only. Always you.
                  </div>
                </div>
                <div className="hero-visual" aria-hidden="true">
                  <div className="scribble-star">✳</div>
                  <div className="polaroid back">
                    <img src="/examples/walk.jpg" alt="" />
                    <span>a little fresh air.</span>
                  </div>
                  <div className="polaroid front">
                    <span className="photo-tape" />
                    <img src="/examples/coffee.jpg" alt="" />
                    <span>nothing fancy. just today.</span>
                  </div>
                  <span className="photo-note">
                    the little things
                    <br />
                    are the big things.
                  </span>
                  <span className="image-credit">
                    Illustrative stock photos
                  </span>
                </div>
              </div>
            )}
            <div className="section-heading">
              <div>
                <span className="eyebrow muted">
                  {view === "feed"
                    ? "THE EVERYDAY, SHARED"
                    : view === "explore"
                      ? "FIND YOUR KIND OF PEOPLE"
                      : view === "profile"
                        ? "A LITTLE PIECE OF LIFE"
                        : view === "saved"
                          ? "ONLY VISIBLE TO YOU"
                          : view === "admin"
                            ? "COMMUNITY CARE"
                            : "YOUR CORNER OF DEFILTER"}
                </span>
                <h1 className="section-title">{title}</h1>
              </div>
              {["feed", "explore"].includes(view) && (
                <button
                  className="icon-button"
                  aria-label="Refresh feed"
                  onClick={refresh}
                >
                  <RefreshCw size={18} />
                </button>
              )}
            </div>
            {view === "feed" && (
              <div className="feed-tabs">
                <div role="tablist" aria-label="Feed">
                  <button
                    role="tab"
                    aria-selected={tab === "everyone"}
                    className={tab === "everyone" ? "selected" : ""}
                    onClick={() => setTab("everyone")}
                  >
                    Everyone
                  </button>
                  <button
                    role="tab"
                    aria-selected={tab === "following"}
                    className={tab === "following" ? "selected" : ""}
                    onClick={() => {
                      if (ensure()) setTab("following");
                    }}
                  >
                    Following
                  </button>
                </div>
                <span>
                  <span className="live-dot" />
                  Latest moments first
                </span>
              </div>
            )}
            {view === "explore" && (
              <label className="search-field">
                <Search size={21} />
                <input
                  autoFocus
                  placeholder="Search moments, names, or @handles"
                  aria-label="Search moments and people"
                  value={search}
                  onChange={(e) => setSearch(e.target.value.replace(/^@/, ""))}
                />
                {search && (
                  <button
                    className="icon-button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                  >
                    <X size={18} />
                  </button>
                )}
              </label>
            )}
            {["feed", "explore"].includes(view) && (
              <div className="topic-chips" aria-label="Filter by topic">
                {["All moments", ...TOPICS].map((t) => (
                  <button
                    key={t}
                    aria-pressed={topic === t}
                    className={topic === t ? "selected" : ""}
                    onClick={() => setTopic(t)}
                  >
                    {t === "All moments" && <Aperture size={14} />} {t}
                  </button>
                ))}
              </div>
            )}
            {error ? (
              <div className="error-panel" role="alert">
                <Info size={23} />
                <h3>We couldn’t load this just yet.</h3>
                <p>{error}</p>
                <button className="button secondary" onClick={refresh}>
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="loading-state" role="status">
                <Loader2 className="spin" size={26} />
                <span>Finding a little real life…</span>
              </div>
            ) : (
              <>
                {view === "profile" && person && (
                  <div className="profile-card">
                    <Avatar name={person.name} color={person.color} />
                    <div>
                      <h2>{person.name}</h2>
                      <span className="muted">@{person.handle}</span>
                      <p>{person.bio || "Finding the good in the everyday."}</p>
                      <span className="profile-meta">
                        {person.post_count}{" "}
                        {person.post_count === 1 ? "moment" : "moments"} shared
                        · Here since{" "}
                        {new Date(person.created_at).toLocaleDateString(
                          "en-US",
                          { month: "short", year: "numeric" },
                        )}
                      </span>
                    </div>
                    {person.id === me.profile?.id ? (
                      <button
                        className="button secondary compact"
                        onClick={() => setModal({ type: "profile" })}
                      >
                        Edit profile
                      </button>
                    ) : (
                      <div className="profile-actions">
                        <button
                          className={`button ${person.isFollowing ? "secondary" : "primary"} compact`}
                          onClick={() => follow(person)}
                        >
                          {person.isFollowing ? (
                            <Check size={16} />
                          ) : (
                            <UserPlus size={16} />
                          )}{" "}
                          {person.isFollowing ? "Following" : "Follow"}
                        </button>
                        <button
                          className="text-button muted"
                          onClick={() => {
                            if (ensure())
                              setModal({
                                type: "block",
                                handle: person.handle,
                              });
                          }}
                        >
                          Block
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {view === "explore" && people.length > 0 && (
                  <div className="people-section">
                    <div className="subheading">
                      <h3>{query ? "People" : "New around here"}</h3>
                      <span>No follower scores. Just people.</span>
                    </div>
                    <div className="people-grid">
                      {people.slice(0, 8).map((p) => (
                        <button
                          key={p.id}
                          className="person-card"
                          onClick={() => navigate("profile", p.handle)}
                        >
                          <Avatar name={p.name} color={p.color} />
                          <strong>{p.name}</strong>
                          <span>@{p.handle}</span>
                          <small>{p.post_count} moments</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {["feed", "explore", "saved", "profile"].includes(view) && (
                  <>
                    {posts.length > 0 ? (
                      <div className="post-grid">
                        {posts.map((p) => (
                          <PostCard
                            key={p.id}
                            post={p}
                            me={me}
                            onOpen={() => openPost(p)}
                            onProfile={() => navigate("profile", p.handle)}
                            onSave={() => toggleSave(p)}
                            onReport={() => {
                              if (ensure())
                                setModal({ type: "report", post: p });
                            }}
                            onDelete={() =>
                              setModal({ type: "deletePost", post: p })
                            }
                          />
                        ))}
                      </div>
                    ) : (
                      <Empty
                        icon={
                          view === "saved"
                            ? Bookmark
                            : view === "explore"
                              ? Search
                              : Camera
                        }
                        title={
                          query || topic !== "All moments"
                            ? "No moments here just yet."
                            : view === "saved"
                              ? "Keep what makes you pause."
                              : tab === "following" && view === "feed"
                                ? "Your kind of company is out there."
                                : view === "profile"
                                  ? "A story waiting for its first moment."
                                  : "Every community starts with a hello."
                        }
                        action={
                          <button
                            className="button secondary"
                            onClick={() => {
                              if (query || topic !== "All moments") {
                                setSearch("");
                                setQuery("");
                                setTopic("All moments");
                              } else if (tab === "following" && view === "feed")
                                navigate("explore");
                              else if (ensure()) setModal({ type: "camera" });
                            }}
                          >
                            {query || topic !== "All moments"
                              ? "Clear filters"
                              : tab === "following" && view === "feed"
                                ? "Find your people"
                                : view === "saved"
                                  ? "Share a moment"
                                  : "Be part of the beginning"}
                          </button>
                        }
                      >
                        {query || topic !== "All moments"
                          ? "Try a different topic or a few different words."
                          : view === "saved"
                            ? "Tap the bookmark on a moment to come back to it here."
                            : tab === "following" && view === "feed"
                              ? "Follow someone to see their everyday moments here."
                              : view === "profile"
                                ? "No poses needed. An ordinary little piece of today is enough."
                                : "We’re just getting started. Your ordinary Tuesday could be someone else’s reason to smile."}
                      </Empty>
                    )}
                    {next && (
                      <div className="load-more">
                        <button
                          className="button secondary"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              const d = await api(`posts?${params(next)}`);
                              setPosts((p) => [...p, ...d.posts]);
                              setNext(d.next);
                            } catch (e) {
                              notify((e as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          {busy ? (
                            <Loader2 className="spin" size={18} />
                          ) : (
                            <ChevronDown size={18} />
                          )}
                          More moments
                        </button>
                      </div>
                    )}
                    {view === "feed" &&
                      tab === "everyone" &&
                      posts.length === 0 &&
                      !query &&
                      topic === "All moments" && (
                        <div className="inspiration">
                          <div className="subheading">
                            <div>
                              <h3>Ordinary is more than enough.</h3>
                              <p>A little inspiration for your first moment.</p>
                            </div>
                            <span className="example-badge">
                              Examples, not member posts
                            </span>
                          </div>
                          <div className="post-grid examples">
                            {EXAMPLES.map((p) => (
                              <PostCard
                                key={p.id}
                                post={p}
                                me={me}
                                onOpen={() => openPost(p)}
                                onProfile={() => {}}
                                onSave={() => {}}
                                onReport={() => {}}
                                onDelete={() => {}}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    {posts.length > 0 && !next && (
                      <p className="feed-end">
                        <Sun size={17} />
                        You’re all caught up. There’s a whole day out there.
                      </p>
                    )}
                  </>
                )}
                {view === "activity" && (
                  <div className="activity-list">
                    <div className="subheading">
                      <h3>Your connections</h3>
                      {notifications.some((n) => !n.seen) && (
                        <button
                          className="text-button"
                          onClick={() =>
                            act(
                              () => send("notifications", {}),
                              "All caught up.",
                            )
                          }
                        >
                          <CheckCheck size={16} />
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <Empty
                        icon={MessageCircle}
                        title="The start of something good."
                      >
                        When someone follows you or replies to a moment, you’ll
                        hear about it here.
                      </Empty>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          className={`activity-item ${!n.seen ? "unread" : ""}`}
                          onClick={async () => {
                            if (n.post_id) {
                              try {
                                const d = await api(`posts/${n.post_id}`);
                                openPost(d.post);
                              } catch (e) {
                                notify((e as Error).message);
                              }
                            } else navigate("profile", n.handle);
                          }}
                        >
                          <Avatar name={n.name} color={n.color} />
                          <span>
                            <strong>{n.name}</strong>{" "}
                            {n.type === "follow"
                              ? "started following you."
                              : "replied to your moment."}
                            {n.body && <p>{n.body}</p>}
                            <small>{timeAgo(n.created_at)}</small>
                          </span>
                          {!n.seen && (
                            <span className="notification-dot inline" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
                {view === "settings" && (
                  <div className="settings-list">
                    <SettingsSection
                      title="Your little corner"
                      description="A name, a few words, a little personality."
                    >
                      <button
                        className="button secondary"
                        onClick={() => setModal({ type: "profile" })}
                      >
                        Edit profile
                      </button>
                      <a
                        className="button text-button"
                        href="/signout-with-chatgpt?return_to=/"
                        target="_top"
                      >
                        <LogOut size={17} />
                        Sign out
                      </a>
                    </SettingsSection>
                    <SettingsSection
                      title="People you’ve blocked"
                      description="Blocked members can’t interact with you while signed in. Public moments remain visible to signed-out visitors."
                    >
                      {blocks.length ? (
                        blocks.map((p) => (
                          <div className="blocked-row" key={p.id}>
                            <Avatar name={p.name} color={p.color} small />
                            <span>
                              {p.name} <small>@{p.handle}</small>
                            </span>
                            <button
                              className="text-button"
                              onClick={() =>
                                act(
                                  () =>
                                    send("blocks", {
                                      handle: p.handle,
                                      block: false,
                                    }),
                                  "Unblocked.",
                                )
                              }
                            >
                              Unblock
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="muted">No blocked members.</p>
                      )}
                    </SettingsSection>
                    <SettingsSection
                      title="Your data belongs to you"
                      description="Download a JSON copy of your profile, moments, replies, connections, and saved moments. Photo download links are included."
                    >
                      <button
                        className="button secondary"
                        onClick={async () => {
                          try {
                            const d = await api("account/export");
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(
                              new Blob([JSON.stringify(d, null, 2)], {
                                type: "application/json",
                              }),
                            );
                            a.download = "defilter-export.json";
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                            notify("Your export is ready.");
                          } catch (e) {
                            notify((e as Error).message);
                          }
                        }}
                      >
                        <Download size={17} />
                        Export my data
                      </button>
                      <button
                        className="text-button"
                        onClick={() => setModal({ type: "privacy" })}
                      >
                        Read our privacy notice
                      </button>
                    </SettingsSection>
                    <SettingsSection
                      title="A fresh start"
                      description="Permanently delete your profile, uploaded photos, replies, and connections. This cannot be undone."
                    >
                      <button
                        className="button danger-outline"
                        onClick={() => setModal({ type: "delete" })}
                      >
                        <Trash2 size={17} />
                        Delete account
                      </button>
                    </SettingsSection>
                  </div>
                )}
                {view === "admin" && (
                  <div className="moderation-list">
                    <div className="notice">
                      <Shield size={20} />
                      <p>
                        Reports are reviewed manually. Removing a moment hides
                        it from public view. Suspending an author also disables
                        their posting and hides their content.
                      </p>
                    </div>
                    {reports.length === 0 ? (
                      <Empty icon={ShieldCheck} title="No open reports.">
                        New community reports will appear here for review.
                      </Empty>
                    ) : (
                      reports.map((r) => (
                        <div className="report-card" key={r.id}>
                          <span className="eyebrow">{r.reason}</span>
                          <h3>@{r.handle}</h3>
                          <p>{r.comment_body || r.caption}</p>
                          {r.detail && <blockquote>{r.detail}</blockquote>}
                          <small>
                            Reported by @{r.reporter || "deleted account"} ·{" "}
                            {timeAgo(r.created_at)}
                          </small>
                          <div className="button-row">
                            <button
                              className="button secondary compact"
                              onClick={async () => {
                                try {
                                  const d = await api(`posts/${r.post_id}`);
                                  openPost(d.post);
                                } catch (e) {
                                  notify((e as Error).message);
                                }
                              }}
                            >
                              View moment
                            </button>
                            {["dismiss", "remove", "suspend"].map((action) => (
                              <button
                                key={action}
                                className={`button compact ${action === "dismiss" ? "secondary" : "danger-outline"}`}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `${action === "dismiss" ? "Dismiss this report" : action === "remove" ? "Remove the reported content" : "Suspend this author"}?`,
                                    )
                                  )
                                    act(
                                      () =>
                                        send("admin", {
                                          reportId: r.id,
                                          action,
                                        }),
                                      "Report reviewed.",
                                    );
                                }}
                              >
                                {action === "dismiss"
                                  ? "Dismiss"
                                  : action === "remove"
                                    ? "Remove content"
                                    : "Suspend author"}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </section>
          <aside className="right-rail">
            <div className="prompt-card">
              <div className="prompt-label">
                <span>
                  <Sun size={16} />
                  TODAY’S LITTLE PROMPT
                </span>
                <span className="prompt-star">✳</span>
              </div>
              <h2>{prompt.title}</h2>
              <p>{prompt.description}</p>
              <button
                className="button light"
                onClick={() => {
                  if (ensure())
                    setModal({ type: "camera", prompt: prompt.title });
                }}
              >
                <Camera size={17} />
                Give it a shot
              </button>
              <small>Just a nudge. Never an assignment.</small>
            </div>
            <div className="promise-card">
              <span className="eyebrow">THE DEFILTER WAY</span>
              <h3>A breath of fresh social.</h3>
              <div>
                <span className="promise-icon coral">
                  <Camera size={19} />
                </span>
                <p>
                  <strong>Life through your lens</strong>
                  <span>
                    Captured here. No uploads,
                    <br />
                    filters, or beauty tools.
                  </span>
                </p>
              </div>
              <div>
                <span className="promise-icon sage">
                  <HeartHandshake size={19} />
                </span>
                <p>
                  <strong>Connection over comparison</strong>
                  <span>
                    Real conversations.
                    <br />
                    No public like counts.
                  </span>
                </p>
              </div>
              <div>
                <span className="promise-icon yellow">
                  <Smile size={19} />
                </span>
                <p>
                  <strong>Come as you are</strong>
                  <span>
                    Your face is optional.
                    <br />
                    Your perspective is enough.
                  </span>
                </p>
              </div>
              <button
                className="text-button"
                onClick={() => setModal({ type: "rules" })}
              >
                A few things we believe in <ChevronRight size={15} />
              </button>
            </div>
            <div className="invite-card">
              <span className="little-flower">✺</span>
              <h3>
                Good company starts
                <br />
                with one friend.
              </h3>
              <p>Make a little space for your people.</p>
              <button
                className="button secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.origin);
                    notify(
                      "Invite link copied. Send it to someone you’d love to see here.",
                    );
                  } catch {
                    notify("Share this address: " + location.origin);
                  }
                }}
              >
                <Users size={17} />
                Invite a friend
              </button>
            </div>
            <div className="rail-footer">
              <Brand />
              <p>Human, by design.</p>
              <span>© {new Date().getFullYear()} Defilter</span>
            </div>
          </aside>
        </main>
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <button
            aria-label="Your feed"
            className={view === "feed" ? "active" : ""}
            onClick={() => navigate("feed")}
          >
            <Home size={22} />
            <span>Feed</span>
          </button>
          <button
            aria-label="Explore"
            className={view === "explore" ? "active" : ""}
            onClick={() => navigate("explore")}
          >
            <Compass size={22} />
            <span>Explore</span>
          </button>
          <button
            className="mobile-capture"
            aria-label="Share a moment"
            onClick={() => {
              if (ensure()) setModal({ type: "camera" });
            }}
          >
            <Plus size={26} />
          </button>
          <button
            aria-label="Activity"
            className={view === "activity" ? "active" : ""}
            onClick={() => navigate("activity")}
          >
            <Bell size={22} />
            <span>Activity</span>
          </button>
          <button
            aria-label="Your profile"
            className={view === "profile" ? "active" : ""}
            onClick={() => navigate("profile")}
          >
            <User size={22} />
            <span>You</span>
          </button>
        </nav>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {modal?.type === "signin" && (
        <Modal
          title="A little less perfect. A lot more you."
          onClose={() => setModal(null)}
        >
          <div className="signin-body">
            <span className="signin-icon">
              <Focus size={40} />
            </span>
            <h3>Come as you are.</h3>
            <p>
              Make a little space for real life. Share a camera moment, find
              your people, and start a conversation.
            </p>
            <a
              href="/signin-with-chatgpt?return_to=/"
              target="_top"
              className="button primary full"
            >
              <LogIn size={19} />
              Continue with ChatGPT
            </a>
            <small>
              Secure sign-in. No new password. Your email stays private.
            </small>
            <div className="signin-benefits">
              <span>
                <Check size={15} />
                Free to join
              </span>
              <span>
                <Check size={15} />
                18+ community
              </span>
              <span>
                <Check size={15} />
                No beauty filters
              </span>
            </div>
            <p className="fine-print">
              By joining, you agree to our{" "}
              <button onClick={() => setModal({ type: "rules" })}>
                community guidelines
              </button>{" "}
              and{" "}
              <button onClick={() => setModal({ type: "privacy" })}>
                privacy notice
              </button>
              .
            </p>
          </div>
        </Modal>
      )}
      {modal?.type === "profile" && (
        <ProfileEditor
          profile={me.profile}
          onClose={() => setModal(null)}
          onSave={async () => {
            await refreshMe();
            setModal(null);
            refresh();
            notify(
              me.profile
                ? "Profile updated."
                : "You’re in. Your first real moment is next.",
            );
          }}
        />
      )}
      {modal?.type === "camera" && (
        <CameraComposer
          prompt={modal.prompt || ""}
          onClose={() => setModal(null)}
          onSave={async (pid) => {
            await refreshMe();
            setModal(null);
            setView("feed");
            setTab("everyone");
            setTopic("All moments");
            refresh();
            notify("A little piece of your real life, shared.");
          }}
        />
      )}
      {modal?.type === "post" && modal.post && (
        <PostDetail
          post={modal.post}
          me={me}
          onClose={() => {
            setModal(null);
            if (location.search.includes("post="))
              history.replaceState(null, "", location.pathname);
          }}
          onSave={() => toggleSave(modal.post!)}
          onShare={() => sharePost(modal.post!)}
          onProfile={() => {
            setModal(null);
            if (!modal.post!.example) navigate("profile", modal.post!.handle);
          }}
          onReport={(commentId) => {
            if (ensure())
              setModal({ type: "report", post: modal.post, commentId });
          }}
          onRequire={() => ensure(true)}
          onChanged={refresh}
          notify={notify}
        />
      )}
      {modal?.type === "report" && modal.post && (
        <ReportForm
          post={modal.post}
          commentId={modal.commentId}
          onClose={() => setModal(null)}
          onSave={() => {
            setModal(null);
            notify(
              "Report received. Thank you for looking out for this space.",
            );
          }}
        />
      )}
      {modal?.type === "block" && (
        <Modal title="Give yourself some space." onClose={() => setModal(null)}>
          <div className="modal-body">
            <p>
              Block @{modal.handle}? Their moments and replies will disappear
              for you, and neither of you can follow or reply to the other while
              signed in.
            </p>
            <p className="muted">
              Your public moments can still be seen by visitors who aren’t
              signed in. You can unblock this person in Settings.
            </p>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="button primary"
                onClick={async () => {
                  if (
                    await act(
                      () =>
                        send("blocks", { handle: modal.handle, block: true }),
                      "Member blocked.",
                    )
                  ) {
                    setModal(null);
                    navigate("feed");
                  }
                }}
              >
                Block member
              </button>
            </div>
          </div>
        </Modal>
      )}
      {modal?.type === "deletePost" && modal.post && (
        <Modal title="Delete this moment?" onClose={() => setModal(null)}>
          <div className="modal-body">
            <p>
              Your photo and its replies will be permanently removed. You can’t
              undo this.
            </p>
            <div className="button-row">
              <button
                className="button secondary"
                onClick={() => setModal(null)}
              >
                Keep moment
              </button>
              <button
                className="button danger"
                onClick={async () => {
                  if (
                    await act(
                      () =>
                        api(`posts/${modal.post!.id}`, { method: "DELETE" }),
                      "Moment deleted.",
                    )
                  )
                    setModal(null);
                }}
              >
                Delete moment
              </button>
            </div>
          </div>
        </Modal>
      )}
      {modal?.type === "delete" && (
        <DeleteAccount
          handle={me.profile?.handle || ""}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            setMe({ ...initialMe, signedIn: true });
            setView("feed");
            refresh();
            notify("Your Defilter account and photos have been deleted.");
            location.assign("/signout-with-chatgpt?return_to=/");
          }}
        />
      )}
      {modal && ["rules", "privacy", "about"].includes(modal.type) && (
        <Modal
          title={
            modal.type === "rules"
              ? "A good place to be real."
              : modal.type === "privacy"
                ? "Your life. Your boundaries."
                : "A little more human."
          }
          onClose={() => setModal(null)}
        >
          <InfoContent kind={modal.type} />
        </Modal>
      )}
    </div>
  );
}

function PostCard({
  post: p,
  me,
  onOpen,
  onProfile,
  onSave,
  onReport,
  onDelete,
}: {
  post: Post;
  me: Me;
  onOpen: () => void;
  onProfile: () => void;
  onSave: () => void;
  onReport: () => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <article className="post-card">
      <div className="post-header">
        <button
          className="author-button"
          onClick={p.example ? onOpen : onProfile}
        >
          {p.example ? (
            <span className="example-avatar">
              <Sun size={19} />
            </span>
          ) : (
            <Avatar name={p.name} color={p.color} small />
          )}
          <span>
            <strong>{p.name}</strong>
            <small>
              {p.example
                ? "A little inspiration"
                : `@${p.handle} · ${timeAgo(p.created_at)}`}
            </small>
          </span>
        </button>
        {!p.example && (
          <div className="post-menu-wrap">
            <button
              className="icon-button"
              aria-label={`Options for ${p.name}'s moment`}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Ellipsis size={20} />
            </button>
            {menu && (
              <div className="post-menu">
                <button
                  onClick={() => {
                    setMenu(false);
                    me.profile?.id === p.user_id ? onDelete() : onReport();
                  }}
                >
                  {me.profile?.id === p.user_id ? (
                    <Trash2 size={15} />
                  ) : (
                    <Flag size={15} />
                  )}{" "}
                  {me.profile?.id === p.user_id
                    ? "Delete moment"
                    : "Report moment"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <button
        className="post-image-button"
        onClick={onOpen}
        aria-label={`Open moment: ${p.caption}`}
      >
        <img src={photoUrl(p)} alt={p.caption} loading="lazy" />
        <span className={`camera-badge ${p.example ? "example" : ""}`}>
          {p.example ? <ImageIcon size={12} /> : <Camera size={12} />}{" "}
          {p.example ? "EXAMPLE" : "CAMERA MOMENT"}
        </span>
      </button>
      <div className="post-content">
        <span className="post-topic">{p.topic}</span>
        <p>{p.caption}</p>
        <div className="post-footer">
          <button className="reply-button" onClick={onOpen}>
            <MessageCircle size={18} />
            {p.example
              ? "A moment like this"
              : p.comment_count
                ? `${p.comment_count} ${p.comment_count === 1 ? "reply" : "replies"}`
                : "Start a conversation"}
          </button>
          {!p.example && (
            <button
              className={`icon-button ${p.saved ? "saved" : ""}`}
              onClick={onSave}
              aria-label={p.saved ? "Unsave moment" : "Save moment"}
              aria-pressed={!!p.saved}
            >
              <Bookmark size={19} fill={p.saved ? "currentColor" : "none"} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="settings-section">
      <h3>{title}</h3>
      <p>{description}</p>
      <div>{children}</div>
    </section>
  );
}
function ProfileEditor({
  profile,
  onClose,
  onSave,
}: {
  profile: Profile | null;
  onClose: () => void;
  onSave: () => void;
}) {
  const [name, setName] = useState(profile?.name || ""),
    [handle, setHandle] = useState(profile?.handle || ""),
    [bio, setBio] = useState(profile?.bio || ""),
    [color, setColor] = useState(profile?.color || "coral"),
    [accepted, setAccepted] = useState(!!profile),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Modal
      title={
        profile ? "A little about you." : "Let’s put a name to your moments."
      }
      onClose={onClose}
    >
      <form
        className="modal-body form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await send(
              "profile",
              { name, handle, bio, color, accepted },
              profile ? "PATCH" : "POST",
            );
            onSave();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="profile-preview">
          <Avatar name={name || "You"} color={color} />
          <div>
            <strong>Your color, your corner.</strong>
            <div className="color-picker">
              {["coral", "sage", "blue", "yellow", "lilac"].map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`color-option ${c} ${c === color ? "selected" : ""}`}
                  aria-label={`${c} avatar color`}
                  aria-pressed={c === color}
                  onClick={() => setColor(c)}
                >
                  {c === color && <Check size={15} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label>
          Your name
          <input
            autoComplete="name"
            required
            maxLength={40}
            value={name}
            placeholder="What should we call you?"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Choose a handle
          <div className="input-prefix">
            <span>@</span>
            <input
              required
              minLength={3}
              maxLength={24}
              pattern="[a-z][a-z0-9_]{2,23}"
              value={handle}
              placeholder="your_corner"
              onChange={(e) =>
                setHandle(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                )
              }
            />
          </div>
          <small>3–24 characters. Start with a letter.</small>
        </label>
        <label>
          A few words about you <span className="optional">(optional)</span>
          <textarea
            maxLength={180}
            value={bio}
            placeholder="Small joys, big interests, or just hello."
            onChange={(e) => setBio(e.target.value)}
          />
          <small>{bio.length}/180</small>
        </label>
        {!profile && (
          <label className="checkbox-label">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              I’m 18 or older. I agree to share camera-captured moments, respect
              other people, and follow Defilter’s community guidelines. I
              understand my profile and moments are public.
            </span>
          </label>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button primary full" disabled={busy}>
          {busy ? <Loader2 className="spin" size={18} /> : <Check size={18} />}{" "}
          {profile ? "Save profile" : "Make yourself at home"}
        </button>
      </form>
    </Modal>
  );
}

function CameraComposer({
  prompt,
  onClose,
  onSave,
}: {
  prompt: string;
  onClose: () => void;
  onSave: (id: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    alive = useRef(true),
    photoRef = useRef<Blob | null>(null),
    cameraGeneration = useRef(0);
  const [step, setStep] = useState<"intro" | "camera" | "review">("intro"),
    [facing, setFacing] = useState<"user" | "environment">("environment"),
    [cameraReady, setCameraReady] = useState(false),
    [photo, setPhoto] = useState(""),
    [dimensions, setDimensions] = useState({ width: 0, height: 0 }),
    [token, setToken] = useState(""),
    [caption, setCaption] = useState(""),
    [topic, setTopic] = useState("Everyday life"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cameraGeneration.current++;
      stop();
    };
  }, []);
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  const start = async (f = facing) => {
    stop();
    setError("");
    setCameraReady(false);
    setStep("camera");
    setBusy(true);
    const generation = ++cameraGeneration.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error(
          "Your browser can’t open a camera here. Use Safari or Chrome over HTTPS on a device with a camera.",
        );
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: f },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      if (!alive.current || generation !== cameraGeneration.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const d = await api("capture", { method: "POST" });
      if (!alive.current || generation !== cameraGeneration.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      setToken(d.token);
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
        setCameraReady(true);
      }
    } catch (e) {
      stop();
      const err = e as Error;
      setError(
        err.name === "NotAllowedError"
          ? "Camera access is off. Allow the camera in your browser’s site settings, then try again."
          : err.name === "NotFoundError"
            ? "No camera was found. Open Defilter on your phone or connect a webcam."
            : err.message,
      );
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setBusy(true);
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Unable to capture this moment. Try another browser.");
      setBusy(false);
      return;
    }
    ctx.drawImage(v, 0, 0);
    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (!alive.current) return;
        if (!blob) {
          setError("Unable to capture this moment. Please try again.");
          return;
        }
        if (blob.size > 10000000) {
          setError(
            "This camera frame is too large. Try a lower-resolution camera.",
          );
          return;
        }
        photoRef.current = blob;
        setPhoto(URL.createObjectURL(blob));
        setDimensions({ width: canvas.width, height: canvas.height });
        stop();
        setStep("review");
      },
      "image/jpeg",
      0.94,
    );
  };
  return (
    <Modal
      title={
        step === "review"
          ? "One little moment. All yours."
          : "Life, just as it is."
      }
      onClose={onClose}
      wide
    >
      <div className="camera-composer">
        {step === "intro" ? (
          <div className="camera-intro">
            <span className="camera-intro-icon">
              <Camera size={43} />
            </span>
            <h3>
              You don’t have to be in the photo.
              <br />
              Just be in the moment.
            </h3>
            <p>
              A cup of coffee. Your walk home. A beautifully ordinary Tuesday.
              Open your camera and share what’s real.
            </p>
            {prompt && (
              <div className="prompt-hint">
                <Sun size={17} />
                {prompt}
              </div>
            )}
            <button className="button primary" onClick={() => start()}>
              <Camera size={19} />
              Open camera
            </button>
            <div className="camera-promises">
              <span>
                <Check size={15} />
                No uploads
              </span>
              <span>
                <Check size={15} />
                No beauty tools
              </span>
              <span>
                <Check size={15} />
                No pressure
              </span>
            </div>
            <p className="fine-print">
              Your camera is used only while this window is open. Nothing is
              uploaded until you choose “Share moment.”
            </p>
          </div>
        ) : step === "camera" ? (
          <>
            <div className="camera-view">
              <video
                ref={video}
                playsInline
                muted
                autoPlay
                onLoadedData={() => setCameraReady(true)}
                aria-label="Live camera preview"
              />
              <span className="viewfinder-corner tl" />
              <span className="viewfinder-corner tr" />
              <span className="viewfinder-corner bl" />
              <span className="viewfinder-corner br" />
              {!cameraReady && (
                <div className="camera-wait">
                  {busy ? (
                    <Loader2 className="spin" size={34} />
                  ) : (
                    <Camera size={38} />
                  )}
                  <span>
                    {busy
                      ? "Opening your camera…"
                      : "Your real life goes here."}
                  </span>
                </div>
              )}
              <span className="camera-live">
                <span />
                LIVE CAMERA · NO FILTERS
              </span>
            </div>
            {error && (
              <div className="camera-error" role="alert">
                <Info size={19} />
                <p>{error}</p>
                <button className="text-button" onClick={() => start()}>
                  Try again
                </button>
              </div>
            )}
            <div className="camera-controls">
              <span>
                Just a little piece
                <br />
                of right now.
              </span>
              <button
                className="shutter"
                disabled={!cameraReady || busy}
                onClick={capture}
                aria-label="Take photo"
              >
                <span />
              </button>
              <button
                className="icon-button"
                disabled={busy}
                onClick={() => {
                  const f = facing === "user" ? "environment" : "user";
                  setFacing(f);
                  start(f);
                }}
                aria-label="Switch camera"
              >
                <RefreshCw size={23} />
              </button>
            </div>
          </>
        ) : (
          <form
            className="review-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!photoRef.current) return;
              setBusy(true);
              setError("");
              try {
                const form = new FormData();
                form.set("photo", photoRef.current, "moment.jpg");
                form.set("token", token);
                form.set("caption", caption);
                form.set("topic", topic);
                form.set("prompt", prompt);
                form.set("width", String(dimensions.width));
                form.set("height", String(dimensions.height));
                const d = await api("posts", { method: "POST", body: form });
                onSave(d.id);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="review-image">
              <img src={photo} alt="Your captured moment" />
              <span className="camera-badge">
                <Camera size={13} />
                CAPTURED HERE
              </span>
            </div>
            <div className="review-fields form">
              {prompt && (
                <div className="prompt-hint">
                  <Sun size={16} />
                  {prompt}
                </div>
              )}
              <label>
                A little context goes a long way
                <textarea
                  required
                  maxLength={500}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What’s the little story behind this moment?"
                />
                <small>{caption.length}/500</small>
              </label>
              <label>
                Find its little corner
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  {TOPICS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <p className="privacy-hint">
                <Eye size={16} />
                Public moment. Share only what you’re comfortable with everyone
                seeing.
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="button-row">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    photoRef.current = null;
                    setPhoto("");
                    start();
                  }}
                >
                  <RefreshCw size={17} />
                  Retake
                </button>
                <button
                  className="button primary"
                  disabled={busy || !caption.trim()}
                >
                  {busy ? (
                    <Loader2 className="spin" size={17} />
                  ) : (
                    <Send size={17} />
                  )}{" "}
                  {busy ? "Sharing…" : "Share moment"}
                </button>
              </div>
              <p className="fine-print">
                No app filters or edits. Your browser encodes the camera frame
                as a JPEG; normal device image processing still applies.
              </p>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}

function PostDetail({
  post: p,
  me,
  onClose,
  onSave,
  onShare,
  onProfile,
  onReport,
  onRequire,
  onChanged,
  notify,
}: {
  post: Post;
  me: Me;
  onClose: () => void;
  onSave: () => void;
  onShare: () => void;
  onProfile: () => void;
  onReport: (id?: string) => void;
  onRequire: () => boolean;
  onChanged: () => void;
  notify: (text: string) => void;
}) {
  const [comments, setComments] = useState<Comment[]>([]),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(!p.example);
  const load = useCallback(
    () => api(`comments/${p.id}`).then((d) => setComments(d.comments)),
    [p.id],
  );
  useEffect(() => {
    if (!p.example)
      load()
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
  }, [p.example, load]);
  return (
    <Modal
      title={p.example ? "A little inspiration." : "A moment of real life."}
      onClose={onClose}
      wide
    >
      <div className="detail-layout">
        <div className="detail-photo">
          <img src={photoUrl(p)} alt={p.caption} />
          <span className={`camera-badge ${p.example ? "example" : ""}`}>
            <Camera size={13} />
            {p.example ? "EXAMPLE PHOTO" : "CAPTURED WITH DEFILTER"}
          </span>
        </div>
        <div className="detail-body">
          <button className="author-button" onClick={onProfile}>
            <Avatar name={p.name} color={p.color} />
            <span>
              <strong>{p.name}</strong>
              <small>
                {p.example
                  ? "Illustrative stock photo"
                  : "@" + p.handle + " · " + timeAgo(p.created_at)}
              </small>
            </span>
          </button>
          <span className="post-topic">{p.topic}</span>
          <p className="detail-caption">{p.caption}</p>
          {p.prompt && (
            <p className="prompt-hint">
              <Sun size={15} />
              {p.prompt}
            </p>
          )}
          {p.example ? (
            <div className="example-explainer">
              <Sparkles size={23} />
              <h3>Small moments. Real connection.</h3>
              <p>
                This is an example to spark an idea, not a member’s post or a
                verified camera capture. Your moment will be taken directly in
                Defilter, with no upload or editing tools.
              </p>
              <small>
                Illustrative photography from{" "}
                <a href="https://unsplash.com" target="_blank" rel="noreferrer">
                  Unsplash
                </a>
                .
              </small>
            </div>
          ) : (
            <>
              <div className="detail-actions">
                <button
                  className={`text-button ${p.saved ? "saved" : ""}`}
                  onClick={onSave}
                >
                  <Bookmark
                    size={17}
                    fill={p.saved ? "currentColor" : "none"}
                  />
                  {p.saved ? "Saved" : "Save"}
                </button>
                <button className="text-button" onClick={onShare}>
                  <Users size={17} />
                  Share link
                </button>
                <button
                  className="icon-button"
                  aria-label="Report moment"
                  onClick={() => onReport()}
                >
                  <Flag size={16} />
                </button>
              </div>
              <h3 className="replies-heading">A little conversation</h3>
              <div className="comments">
                {loading ? (
                  <Loader2 className="spin" size={20} />
                ) : comments.length === 0 ? (
                  <p className="muted">
                    Notice something? Ask a question. A thoughtful hello goes a
                    long way.
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="comment">
                      <Avatar name={c.name} color={c.color} small />
                      <div>
                        <strong>{c.name}</strong>
                        <small>{timeAgo(c.created_at)}</small>
                        <p>{c.body}</p>
                        <div className="comment-tools">
                          {me.profile?.id === c.user_id ||
                          me.profile?.id === p.user_id ? (
                            <button
                              onClick={async () => {
                                if (!window.confirm("Delete this reply?"))
                                  return;
                                try {
                                  await api(`comments/${p.id}/${c.id}`, {
                                    method: "DELETE",
                                  });
                                  await load();
                                  onChanged();
                                } catch (e) {
                                  notify((e as Error).message);
                                }
                              }}
                            >
                              Delete
                            </button>
                          ) : (
                            <button onClick={() => onReport(c.id)}>
                              Report
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <form
                className="reply-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onRequire()) return;
                  setBusy(true);
                  setError("");
                  try {
                    await send(`comments/${p.id}`, { body: text });
                    setText("");
                    await load();
                    onChanged();
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label className="sr-only" htmlFor="reply">
                  Write a thoughtful reply
                </label>
                <textarea
                  id="reply"
                  maxLength={500}
                  value={text}
                  placeholder="Say something real…"
                  onChange={(e) => setText(e.target.value)}
                />
                <button
                  className="button primary compact"
                  disabled={busy || !text.trim()}
                  aria-label="Send reply"
                >
                  {busy ? (
                    <Loader2 className="spin" size={18} />
                  ) : (
                    <Send size={18} />
                  )}
                </button>
              </form>
              {!me.hasPosted && (
                <button className="text-button share-first" onClick={onRequire}>
                  Share your first moment to join the conversation.
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
function ReportForm({
  post,
  commentId,
  onClose,
  onSave,
}: {
  post: Post;
  commentId?: string;
  onClose: () => void;
  onSave: () => void;
}) {
  const [reason, setReason] = useState("Edited or misleading"),
    [detail, setDetail] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal title="Help keep this space kind." onClose={onClose}>
      <form
        className="modal-body form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await send("reports", {
              postId: post.id,
              commentId,
              reason,
              detail,
            });
            onSave();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          Report this {commentId ? "reply" : "moment"} to the site owner. The
          author won’t see who reported it. Reviews are manual and may take
          time.
        </p>
        <label>
          What’s going on?
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            {[
              "Edited or misleading",
              "Harassment or hate",
              "Sexual or violent content",
              "Spam or scam",
              "Privacy concern",
              "Other",
            ].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          A little more context <span className="optional">(optional)</span>
          <textarea
            maxLength={500}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="What should we know? Please don’t include sensitive personal details."
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button primary full" disabled={busy}>
          {busy ? <Loader2 className="spin" size={17} /> : <Flag size={17} />}
          Send report
        </button>
      </form>
    </Modal>
  );
}
function DeleteAccount({
  handle,
  onClose,
  onDone,
}: {
  handle: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Modal title="Leave no moments behind." onClose={onClose}>
      <form
        className="modal-body form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await send("account", { confirm }, "DELETE");
            onDone();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          This permanently deletes your Defilter profile, uploaded photos,
          replies, saved moments, and connections. Your ChatGPT account is
          unaffected.
        </p>
        <label>
          Type <strong>{handle}</strong> to confirm
          <input
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button danger full"
          disabled={confirm !== handle || busy}
        >
          {busy ? <Loader2 className="spin" size={18} /> : <Trash2 size={18} />}
          Permanently delete my account
        </button>
        <button
          className="button secondary full"
          type="button"
          onClick={onClose}
        >
          Stay a little longer
        </button>
      </form>
    </Modal>
  );
}
function InfoContent({ kind }: { kind: string }) {
  return (
    <div className="info-content">
      {kind === "about" ? (
        <>
          <span className="about-flower">✳</span>
          <h3>You don’t need a better version of yourself to belong.</h3>
          <p>
            Somewhere along the way, sharing our lives started to feel like
            presenting them. Defilter is a small invitation to do it
            differently.
          </p>
          <p>
            A coffee that went cold. The light on the walk home. A face that
            looks like a face. We think the everyday is worth sharing, and that
            connection starts when the performance stops.
          </p>
          <h4>Less polishing. More being.</h4>
          <p>
            Take a photo here. Add a little context. Say something thoughtful to
            someone else. No public like counts, popularity rankings, or
            pressure to post every day.
          </p>
          <p>
            This is a new, independent community. There’s room to help shape it.
          </p>
          <a
            href="https://github.com/Jameslovecs/defilter"
            target="_blank"
            rel="noreferrer"
            className="text-button"
          >
            Explore the open-source project <ChevronRight size={15} />
          </a>
        </>
      ) : kind === "rules" ? (
        <>
          <p className="lead">
            Be real. Be kind. Leave room for other people to be themselves.
          </p>
          <h4>Capture here, share honestly.</h4>
          <p>
            Use Defilter’s live camera. No uploaded photos, beauty filters, face
            reshaping, or deceptive screen rephotography. Your face doesn’t have
            to be in the picture. Captions should represent the moment honestly.
          </p>
          <h4>We promise tools, not proof.</h4>
          <p>
            “Camera moment” means a photo was submitted through our camera flow.
            It is not a forensic guarantee. Browsers and devices process images,
            and a web app cannot rule out virtual cameras, altered device feeds,
            or photos of screens. Report misleading content so it can be
            reviewed.
          </p>
          <h4>Connection comes first.</h4>
          <p>
            Share at least one moment before following people or replying. Be
            curious and respectful. No harassment, hate, sexual content, graphic
            violence, scams, spam, or impersonation. Don’t comment on someone’s
            body or appearance without invitation.
          </p>
          <h4>Respect everyone’s boundaries.</h4>
          <p>
            This community is for adults 18 and over. Ask permission before
            sharing identifiable people. Never post private documents, someone’s
            address, or identifying information without consent.
          </p>
          <h4>You’re in control.</h4>
          <p>
            Delete your moments and replies, remove replies on your own posts,
            block members, and report concerns from the moment menu. Reports go
            to the site owner for manual review; there is no guaranteed response
            time. Content can be removed and accounts suspended for breaking
            these rules.
          </p>
          <h4>Keep your own limits.</h4>
          <p>
            No daily streak to protect. No ranking to climb. Take a break
            whenever you want. Your feed will be here.
          </p>
        </>
      ) : (
        <>
          <p className="lead">
            Clear boundaries make room for real connection.
          </p>
          <small>Effective December 9, 2026</small>
          <h4>What is public</h4>
          <p>
            Your display name, handle, bio, avatar color, posted photos, and
            replies are visible to anyone, including signed-out visitors. Don’t
            share sensitive information. Saved moments, notifications, and your
            block list are private to your account. Reports are visible to the
            site owner.
          </p>
          <h4>What we collect and why</h4>
          <p>
            ChatGPT sign-in supplies a site-specific user ID and email. We use
            the ID for ownership and access; email is used only to recognize the
            configured moderator and is not stored in the public profile. We
            store your profile, camera photos, captions, replies, follows, saved
            moments, notifications, reports, and temporary capture/rate-limit
            records to operate Defilter.
          </p>
          <h4>Your camera</h4>
          <p>
            Camera access is requested only when you open it. Audio is never
            requested. A still image uploads only when you press “Share moment.”
            Defilter encodes the camera frame as a JPEG without beauty tools or
            image filters. No location permission is requested and source camera
            metadata is not copied.
          </p>
          <h4>Hosting and sign-in</h4>
          <p>
            The service uses ChatGPT Sites for hosting and sign-in and
            Cloudflare-backed database and object storage. These providers
            process requests under their own policies. Authentication may use
            essential cookies. Defilter does not install advertising trackers or
            sell your data. Example images are bundled with the app.
          </p>
          <h4>Retention and deletion</h4>
          <p>
            Content stays until you delete it or your account. Account deletion
            removes your live profile, photos, replies, and connections.
            Provider logs and backups may persist under provider retention
            policies. Copies others have made cannot be recalled. Export your
            data from Settings before deleting.
          </p>
          <h4>Blocking and visibility</h4>
          <p>
            Blocking limits signed-in discovery and interaction in both
            directions. It does not make your public profile or photos private
            to signed-out visitors. There are no private messages or
            private-post controls in this release.
          </p>
          <h4>Questions or concerns</h4>
          <p>
            Use the report action for community concerns. For technical or
            privacy support, open an issue in the{" "}
            <a
              href="https://github.com/Jameslovecs/defilter/issues"
              target="_blank"
              rel="noreferrer"
            >
              project repository
            </a>
            . GitHub issues are public: do not include private information or
            sensitive photos.
          </p>
        </>
      )}
    </div>
  );
}
