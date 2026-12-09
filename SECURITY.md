# Security model

Production identity comes from Firebase ID tokens sent as `Authorization: Bearer <token>`. The Worker verifies RS256 signatures against Google's fixed public key endpoint and checks issuer, project audience, subject, expiry, issue time, authentication time, and supported provider. Client-selected user IDs and ordinary Sites identity headers cannot establish a session. Email/password accounts must verify their email before participating; moderation additionally requires a verified email matching `ADMIN_EMAIL`.

An optional migration can connect an existing Sites-authenticated profile to a new, freshly authenticated Firebase account. It requires the platform's trusted old identity, an unmapped legacy profile, and explicit confirmation in the app; matching email addresses alone never merge accounts. A different host must strip incoming `oai-authenticated-user-*` headers before allowing this migration. New profiles are mapped transactionally so they cannot be claimed through legacy migration.

Local development uses Firebase's Auth Emulator. Unsigned tokens are accepted only when all four conditions hold: development compilation, loopback request hostname, the fixed `demo-defilter` project, and an explicitly configured loopback emulator. Production builds remove this path. Integration tests use ephemeral signing keys, mocked public JWKS, and isolated storage; no production credentials are involved.

All mutations enforce same-origin requests. The database uses prepared statements, and user captions/replies are rendered as text by React. Ownership is checked for deletion and edits. Private account endpoints reject anonymous callers. Blocking is enforced in the server's post/profile/comment/media reads and social writes. Reports require an account; moderation requires an environment-configured verified email.

Photos are bounded by size and JPEG structure/dimension checks, stored outside the source tree, and served with explicit JPEG MIME type and `nosniff`. Capture tokens are short-lived and single-use. These controls protect the supported flow; they do not prove a photograph is authentic or unedited. Deliberate clients and virtual cameras remain possible.

Secrets, `.dev.vars`, local runtime state, archives, and generated build output are ignored by Git. CI requires no runtime credentials. No third-party analytics, ad trackers, or AI inference API is used. All fonts/images are served from the app.

Known boundaries: manual moderation; no centralized IP/device abuse defense; no private-post feature; no guaranteed data recovery; no exhaustive penetration test or load certification. Public content remains public to signed-out visitors even when a member is blocked.

Please do not publish credentials, private photos, or personal data in GitHub issues. For non-sensitive reproducible bugs, use the repository issue tracker. The repository owner can configure GitHub private vulnerability reporting for sensitive security reports.

Account deletion requires authentication within five minutes and confirmation of the handle. Content is deleted first, and the Firebase identity is then removed. A minimal tombstone immediately rejects old tokens; provider cleanup can be retried if interrupted. Other provider-side session revocations are not checked on every request; a previously issued ID token may remain valid until its expiry (normally up to an hour). App suspensions are enforced from the database on each protected operation.
