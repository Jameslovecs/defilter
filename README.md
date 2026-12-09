# Defilter

**Photos without filters.**

A camera-only social app. Take a photo, add a caption, follow people, and leave comments. No photo uploads, beauty tools, public like counts, or follower leaderboards.

**Live app:** https://defilter.jamesbonds520.chatgpt.site

**Source:** https://github.com/Jameslovecs/defilter

## What you can do

- Browse public moments without an account, newest first.
- Sign in with Google, or create an email/password account with email verification and password recovery.
- Capture a photo using your front or rear camera, review it, retake it, add a caption, and publish it.
- Discover moments by topic, caption, or member name and handle.
- Follow people after sharing your first photo; switch to a following feed.
- Reply to moments after sharing; remove your replies or replies on your own moments.
- Save moments privately and receive in-app follow/reply notifications.
- Share a deep link to a moment or copy an invitation link.
- Edit your profile, block/unblock members, report moments or replies.
- Export your data as JSON with photo links, delete individual moments, or permanently delete your account and uploaded photos.
- Review reports and remove content or suspend authors in the owner moderation panel.

All app text is in English. The layout adapts to desktop and mobile, uses semantic dialogs with focus management, and respects reduced-motion preferences. The interface uses system fonts, a single-column photo feed, and photo grids for profiles, saved posts, and Explore. Example images are served locally.

## What “camera-only” means

The app uses `getUserMedia` and copies a camera frame to a canvas at its delivered dimensions. It applies no image filters, retouching, face reshaping, or resizing. The browser encodes the frame as JPEG at quality 0.94. The server checks JPEG structure and dimensions, upload size, ownership, and a single-use capture session that expires after 10 minutes. There is no file picker or upload route in the UI.

This is **not forensic proof of authenticity**. Device processing, virtual cameras, screen rephotography, and a deliberately modified client cannot be ruled out by a web application. “Camera moment” describes the supported capture flow. Reports can flag deceptive content. JPEG encoding is not sensor RAW or a byte-identical camera original.

The sample photos in the empty feed are clearly marked **examples, not member posts**. No fake accounts, replies, follower counts, or community activity are seeded in production.

## Local development

Requirements: Node.js **22.13+**, npm, and a modern browser. All development databases and photos remain local. No paid service or API key is required.

```sh
git clone https://github.com/Jameslovecs/defilter.git
cd defilter
npm ci
cp .dev.vars.example .dev.vars
npm run build
npm run db:migrate
npm run dev:auth  # keep this terminal running
# In a second terminal:
npm run dev
```

Open the local URL printed by the server (normally `http://127.0.0.1:5173`). The Firebase Auth Emulator runs at `127.0.0.1:9099`; use a test email/password. Verification and password-reset links appear in the emulator terminal. Google sign-in uses an emulator-only mock provider screen. No real account credentials are needed locally. Unsigned emulator tokens are accepted only in a development build on loopback with the explicit `demo-defilter` configuration; production verifies signed Firebase ID tokens.

For a camera test without webcam access, open `http://127.0.0.1:5173/?qaCamera=1`. A local-only synthetic camera supplies a visibly labeled test frame. The fixture is guarded by `import.meta.env.DEV` and a loopback hostname check and is removed from production builds. Never post simulated images to production.

```sh
npm run typecheck   # TypeScript checks
npm test            # Isolated Worker/D1/R2 integration tests
npm run build       # Production Worker and client
npm run check       # All three
```

The integration suite creates an ephemeral Miniflare database and bucket; it never touches live data. It tests separate users, public reads, authentication/CSRF, onboarding, capture token replay, actual JPEG storage, ownership, follows, replies, notifications, private bookmarks, search, blocks, reporting, moderation, exports, and deletion.

For local moderation testing, add `ADMIN_EMAIL=your-local-test-email` to the ignored `.dev.vars` file and verify that test email in the emulator. Never commit real secrets or local user data.

## Architecture

- React 19 + TypeScript, Vinext/Vite, Cloudflare Worker runtime.
- `app/page.tsx`: responsive client experience and user flows.
- `lib/server.ts`: server-authorized API; parameterized SQL for all user input.
- `lib/auth-client.ts` and `lib/auth-server.ts`: Firebase SDK and server-side JWT verification.
- `app/account-ui.tsx`: signup, sign-in, verification, recovery, and linked providers.
- `lib/jpeg.ts`: lightweight JPEG header/dimension validation.
- `lib/shared.ts`: shared models, topics, daily prompts, labeled examples.
- `drizzle/`: append-only, schema-only D1 migrations.
- D1 `DB`: profiles, posts, replies, connections, reports, temporary capture/rate-limit records.
- R2 `BUCKET`: JPEG photos; served through a visibility-aware API rather than an open bucket.
- Firebase Authentication: Google and email/password accounts, verification, and password recovery.
- Sites: public HTTPS hosting; visitors do not need a ChatGPT account.

The API requires same-origin requests for writes and authorizes every mutation on the server. Private saves and notifications are scoped to the current account. A block removes mutual follows and filters signed-in discovery and interaction. Public data is still public to signed-out visitors.

## Hosting and ownership

The current deployment is a **public ChatGPT Site** under the owner's connected account. No paid product, API, custom domain, or billing upgrade was enabled. Hosting/storage are subject to the account's included service limits; this does not promise unlimited free capacity.

`.openai/hosting.json` declares the Site project ID and the `DB` / `BUCKET` bindings. It contains no credentials. Sites provisions storage and applies the SQL migrations before Worker deployment. The secret `ADMIN_EMAIL` is configured in the hosting environment, never in source. The owner can sign in with a verified email matching that value to see Moderation. Firebase public SDK configuration is supplied by runtime environment variables; no service-account key is required. The current Firebase project uses the no-cost Spark plan.

See [authentication setup](docs/AUTHENTICATION.md), [deployment and operations](docs/OPERATIONS.md), [API reference](docs/API.md), [verification](docs/VERIFICATION.md), and [security model](SECURITY.md).

## Release boundaries

- Google and verified email/password accounts can participate. Public browsing needs no sign-in. Facebook is intentionally disabled for this release.
- No direct/private messages, push notifications, or private posts in this release.
- Reports are manually reviewed by the owner; there is no staffed moderation service or guaranteed response time.
- No AI image-authenticity classifier is used or claimed.
- Account exports include photo links, not a ZIP of image binaries. Download photos before deleting your account.
- Camera support requires HTTPS (or localhost) and permission in a compatible browser. iOS/Android hardware-specific capture still needs real-device validation; local browser QA uses a synthetic camera.
- Hosting, auth availability, provider logs, backups, and capacity limits follow the platform's policies.

## Credits and license

Application source is MIT licensed. Font licenses are included in `public/fonts/`. Illustrative photos are credited in [ASSETS.md](docs/ASSETS.md); their source licenses apply independently. The vendored Sites Vite plugin retains its upstream MIT notice.
