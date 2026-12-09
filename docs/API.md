# API

All responses are JSON except photo responses. Errors use `{ "error": "human-readable message" }` and an appropriate HTTP status. Authenticated requests need a Firebase ID token in `Authorization: Bearer <token>`. Writes also require an exact same-origin `Origin` header; the browser supplies this automatically. Never send `oai-authenticated-user-*` headers from client JavaScript. Unverified password users can browse but cannot create profiles or interact.

| Endpoint                     | Method       | Purpose                                                                           |
| ---------------------------- | ------------ | --------------------------------------------------------------------------------- |
| `/api/auth/config`           | GET          | Public SDK configuration and enabled providers; no admin credentials              |
| `/api/auth/migrate`          | POST         | Link a trusted legacy session to a freshly authenticated Firebase account         |
| `/api/auth/delete-identity`  | POST         | Retry provider cleanup after content deletion; recent login required              |
| `/api/health`                | GET          | Deployment/database liveness                                                      |
| `/api/me`                    | GET          | Current account, participation state, moderator flag, unread count                |
| `/api/profile`               | POST / PATCH | Create/edit own profile; explicit 18+ and community agreement on creation         |
| `/api/people?q=`             | GET          | Public member search                                                              |
| `/api/people/:handle`        | GET / POST   | Profile / set follow state `{follow:boolean}`                                     |
| `/api/posts`                 | GET          | Feed; `view`, `topic`, `q`, `handle`, `cursor` filters                            |
| `/api/posts/:id`             | GET / DELETE | Read public moment / delete own moment and photo                                  |
| `/api/capture`               | POST         | Start a single-use, ten-minute capture session                                    |
| `/api/posts`                 | POST         | Multipart camera JPEG, token, caption, topic, prompt, width, height               |
| `/api/photos/:id`            | GET          | Read visible JPEG, enforcing blocking/moderation                                  |
| `/api/comments/:post`        | GET / POST   | Latest 100 visible replies / add reply                                            |
| `/api/comments/:post/:reply` | DELETE       | Reply author or moment owner may delete                                           |
| `/api/save/:post`            | POST         | Set own private bookmark `{saved:boolean}`                                        |
| `/api/notifications`         | GET / POST   | Read own activity / mark own activity read                                        |
| `/api/blocks`                | GET / POST   | Read own block list / set `{handle,block:boolean}`                                |
| `/api/reports`               | POST         | Submit report with postId, optional commentId, reason, detail                     |
| `/api/account/export`        | GET          | Own JSON export and photo URLs                                                    |
| `/api/account`               | DELETE       | Delete own content and Firebase identity; handle + recent authentication required |
| `/api/admin`                 | GET / POST   | Moderator report queue / `{reportId,action}`                                      |

Following/replying requires a non-hidden moment belonging to the caller. Saving, reporting, blocking, and data controls only require a profile. Suspended accounts cannot publish or socialize, but can export/delete their data.

Deletion returns `200 {ok:true,identityDeleted:true}` when complete, or `202 {ok:true,identityDeleted:false}` when content is gone but provider cleanup needs a retry. `/api/me` reports `account.deletionPending` for the latter. Deleted identities cannot create new content using an old token.
