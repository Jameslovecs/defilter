# Security model

Production request identity comes from the trusted ChatGPT Sites gateway. The app does not accept a client-selected account ID in a mutation payload. **Do not self-host this Worker without replacing that trusted authentication boundary.** The development sign-in middleware strips incoming identity headers and operates only on loopback; it is excluded from production.

All mutations enforce same-origin requests. The database uses prepared statements, and user captions/replies are rendered as text by React. Ownership is checked for deletion and edits. Private account endpoints reject anonymous callers. Blocking is enforced in the server's post/profile/comment/media reads and social writes. Reports require an account; moderation requires an environment-configured authenticated email.

Photos are bounded by size and JPEG structure/dimension checks, stored outside the source tree, and served with explicit JPEG MIME type and `nosniff`. Capture tokens are short-lived and single-use. These controls protect the supported flow; they do not prove a photograph is authentic or unedited. Deliberate clients and virtual cameras remain possible.

Secrets, `.dev.vars`, local runtime state, archives, and generated build output are ignored by Git. CI requires no runtime credentials. No third-party analytics, ad trackers, or AI inference API is used. All fonts/images are served from the app.

Known boundaries: manual moderation; no centralized IP/device abuse defense; no private-post feature; no guaranteed data recovery; no exhaustive penetration test or load certification. Public content remains public to signed-out visitors even when a member is blocked.

Please do not publish credentials, private photos, or personal data in GitHub issues. For non-sensitive reproducible bugs, use the repository issue tracker. The repository owner can configure GitHub private vulnerability reporting for sensitive security reports.
