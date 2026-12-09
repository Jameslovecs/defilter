# Release verification — December 9, 2026

## Authentication update

- TypeScript passed (`npm run typecheck`).
- **142 API/storage checks passed**, using isolated Miniflare D1/R2 and ephemeral RSA signing keys.
- Full dependency audit, including development tools: **0 reported vulnerabilities** at verification time (`npm audit`). This is not a guarantee that no vulnerabilities exist.
- Firebase project created under the owner's Google account on the no-cost Spark plan; Google and Email/Password providers enabled. Analytics, Gemini, and billing upgrades were not enabled.
- Google Auth Platform shows **External / In production**. The production hostname is on Firebase's authorized-domain list.
- Firebase enforces passwords of 12–128 characters.
- Facebook is disabled at the owner's request and is not listed in the live provider configuration.

The automated suite checks signature/issuer/audience/expiry validation, rejection of unsigned emulator tokens in a production build, unsupported providers, email-verification gating, verified moderator email, fresh authentication before deletion, deletion cleanup/retry, old-token rejection after deletion, and legacy-profile migration without email-based merging. It also covers same-origin mutation checks, ownership, photo persistence, single-use capture tokens, malformed JPEGs, follows, replies, notifications, private saves, blocks, reporting, moderation, exports, cascade cleanup, and concurrent rate limiting.

## Local browser and emulator checks

Used synthetic credentials and photos only; no real user's password or photo was involved.

1. Created an email/password account through the new signup screen.
2. Confirmed an unverified account remains on the verification step.
3. Followed the emulator's verification link and completed a public profile.
4. Captured and published a labeled synthetic camera frame to the local database and bucket using the new Firebase identity.
5. Opened account settings and signed out, returning to the public feed.
6. Requested a password reset through the UI and observed the generic check-your-inbox confirmation.
7. Completed the emulator reset through its REST endpoint, signed in with the new password, and confirmed the verified identity, profile, and posted-photo state persisted.
8. Inspected the account dialogs/settings in the browser. No browser errors were captured during the tested signup/capture/recovery flow.

The preceding interface release also tested the photo feed and composer at 390px, 1024px, and 1440px, including saving, comments, and profile grids. The app retains that simple layout.

## Publication checks

The Sites packaging workflow builds the production Worker/client from the same source commit that it archives. Development emulator acceptance and the synthetic camera are compilation-gated; emitted bundles are checked for local fixture markers before publication. Environment values are configured separately from Git. The deployment preserves the existing public audience, database, and photo bucket.

The public GitHub repository contains setup instructions and an emulator-only environment template. `.env`, `.dev.vars`, local database state, credentials, generated archives, and test output are excluded from source.

## Verification limits

Local account email actions used Firebase's emulator, not real mailbox delivery. Live Google setup and external-user sign-in depend on Google's service and browser popup support. Real iOS/Android hardware capture, all assistive technologies, high-traffic behavior, and network-loss recovery have not been exhaustively tested. There has been no independent penetration test or staffed moderation review. No test profile or synthetic photo is uploaded to the public community.
