# Authentication setup

Defilter uses Firebase Authentication on the Spark plan. The live deployment enables **Google** and **email/password**. Facebook is disabled at the owner's request. Visitors do not connect to ChatGPT.

## Owner setup

1. Create a Firebase project in the owner's Google account. Keep the Spark plan; Analytics and Gemini are not needed.
2. Register a Web app and copy its public Firebase SDK configuration.
3. In Authentication → Sign-in method, enable Email/Password and Google. For Google, set the public application name to Defilter and choose the owner's support email.
4. In Authentication → Settings → Authorized domains, add the exact production hostname. For this deployment it is `defilter.jamesbonds520.chatgpt.site`.
5. Set the password policy to enforce 12–128 characters. The app allows password managers, paste, and passphrases; it does not impose composition rules.
6. Configure the following hosting environment values, then deploy. Keep `ADMIN_EMAIL` as a secret. Never put service-account private keys, OAuth client secrets, or credentials in Git.

| Variable               | Value                          |
| ---------------------- | ------------------------------ |
| `FIREBASE_PROJECT_ID`  | Firebase project ID            |
| `FIREBASE_API_KEY`     | Firebase Web SDK API key       |
| `FIREBASE_AUTH_DOMAIN` | `<project-id>.firebaseapp.com` |
| `FIREBASE_APP_ID`      | Registered Web app ID          |
| `AUTH_PROVIDERS`       | `password,google.com`          |
| `ADMIN_EMAIL`          | Owner's verified sign-in email |

Firebase Web SDK configuration is intentionally public and returned by `/api/auth/config`. It identifies the project; it is not an admin credential. No service-account key or custom password database is used. Do not set `FIREBASE_AUTH_EMULATOR_HOST` in production.

Google uses the Firebase handler at `https://<project-id>.firebaseapp.com/__/auth/handler`. The SDK performs popup sign-in and ID-token refresh. If popups are blocked, the UI explains how to allow them. In-app browsers and privacy settings can affect provider sign-in; test the intended browsers before broad rollout.

## Accounts and recovery

Email signup sends a verification link. Users must verify before choosing a public profile and sharing. Forgot password sends a provider-hosted reset link. The reset screen uses a generic success message to avoid exposing whether an email is registered. Firebase's hosted action handler returns users to Defilter. The SDK requests English-language account emails and screens.

Settings displays the private account email, connected social providers, and a password reset action. Existing accounts can connect Google in Settings. If a provider reports an account conflict, sign in with the original method and then link the additional method. Accounts are never merged merely because emails match.

Deleting an account requires a fresh password or Google confirmation. It removes application content and the Firebase user, without deleting the underlying Google account. If provider deletion fails after content removal, the app offers a retry. Public privacy and deletion instructions are available at `/privacy` and `/data-deletion`.

## Local tests

Copy `.dev.vars.example` to ignored `.dev.vars`, then run `npm run dev:auth` and `npm run dev` in separate terminals. The emulator prints verification and reset links. Use synthetic credentials only. The `demo-defilter` project and loopback checks prevent emulator use in a production build.

`npm test` validates production token verification with ephemeral RSA keys and mocked Google public keys, plus the complete Worker/D1/R2 flow. These tests never touch the live Firebase project or production storage.

## Optional Facebook support later

The SDK integration is present but not enabled in the live configuration. To enable it later, the owner needs a Meta developer app with Facebook Login, the Firebase OAuth handler registered as an allowed redirect, and the app ID/secret configured privately in Firebase. Configure the public privacy/deletion URLs and meet Meta's current requirements for public access. Only then append `facebook.com` to `AUTH_PROVIDERS` and test with an account outside the developer roles. Do not display a working Facebook option before provider setup is complete.

## Capacity and operations

No billing upgrade was enabled. Firebase's no-cost quotas apply, including account email limits; inspect Authentication usage before launch campaigns. Hosting and photo storage use the existing Sites allocation. Approve any paid plan or capacity increase with the owner first.

References: [Firebase web authentication](https://firebase.google.com/docs/auth/web/start), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [password accounts](https://firebase.google.com/docs/auth/web/password-auth), [ID-token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Auth Emulator](https://firebase.google.com/docs/emulator-suite/connect_auth), [limits](https://firebase.google.com/docs/auth/limits).
