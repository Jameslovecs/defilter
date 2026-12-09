CREATE TABLE auth_links (firebase_uid TEXT PRIMARY KEY, profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE);
--> statement-breakpoint
CREATE TABLE deleted_auth_users (firebase_uid TEXT PRIMARY KEY, deleted_at INTEGER NOT NULL);
