CREATE TABLE profiles (id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT 'coral', created_at INTEGER NOT NULL, accepted_at INTEGER NOT NULL, suspended INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE posts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, caption TEXT NOT NULL, topic TEXT NOT NULL, prompt TEXT NOT NULL DEFAULT '', photo_key TEXT NOT NULL UNIQUE, width INTEGER NOT NULL, height INTEGER NOT NULL, created_at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX posts_time ON posts(created_at DESC);
--> statement-breakpoint
CREATE INDEX posts_user ON posts(user_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE comments (id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX comments_post ON comments(post_id, created_at);
--> statement-breakpoint
CREATE TABLE follows (follower_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, following_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, PRIMARY KEY(follower_id, following_id));
--> statement-breakpoint
CREATE TABLE saves (user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, PRIMARY KEY(user_id, post_id));
--> statement-breakpoint
CREATE TABLE blocks (user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, blocked_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, PRIMARY KEY(user_id, blocked_id));
--> statement-breakpoint
CREATE TABLE notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, actor_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, type TEXT NOT NULL, post_id TEXT REFERENCES posts(id) ON DELETE CASCADE, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX notifications_user ON notifications(user_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE reports (id TEXT PRIMARY KEY, reporter_id TEXT REFERENCES profiles(id) ON DELETE SET NULL, post_id TEXT REFERENCES posts(id) ON DELETE CASCADE, comment_id TEXT REFERENCES comments(id) ON DELETE CASCADE, reason TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open');
--> statement-breakpoint
CREATE TABLE captures (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
