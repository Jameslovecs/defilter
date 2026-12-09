import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onIdTokenChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  EmailAuthProvider,
  linkWithPopup,
  reload,
  type Auth,
  type User,
} from "firebase/auth";

export type AuthConfig = {
  configured: boolean;
  providers: string[];
  firebase: {
    apiKey: string;
    projectId: string;
    authDomain: string;
    appId: string;
  } | null;
  emulator?: string;
};
let configPromise: Promise<AuthConfig> | undefined;
let authPromise: Promise<Auth | null> | undefined;
export function getAuthConfig() {
  return (configPromise ||= fetch("/api/auth/config")
    .then(async (r) => {
      if (!r.ok)
        throw new Error(
          "Sign-in is temporarily unavailable. Please try again.",
        );
      return r.json() as Promise<AuthConfig>;
    })
    .catch((e) => {
      configPromise = undefined;
      throw e;
    }));
}
export function accountAuth() {
  return (authPromise ||= (async () => {
    const config = await getAuthConfig();
    if (!config.configured || !config.firebase) return null;
    const app =
      getApps().find((a) => a.name === "defilter") ||
      initializeApp(config.firebase, "defilter");
    const auth = getAuth(app);
    auth.languageCode = "en";
    if (
      import.meta.env.DEV &&
      config.emulator &&
      ["127.0.0.1", "localhost"].includes(location.hostname)
    )
      connectAuthEmulator(auth, config.emulator);
    await auth.authStateReady();
    return auth;
  })().catch((e) => {
    authPromise = undefined;
    throw e;
  }));
}
async function requiredAuth() {
  const auth = await accountAuth();
  if (!auth)
    throw new Error("Sign-in is being set up. Please try again later.");
  return auth;
}
export async function authToken(force = false) {
  const auth = await accountAuth();
  return auth?.currentUser ? auth.currentUser.getIdToken(force) : "";
}
export async function watchAccount(callback: (user: User | null) => void) {
  const auth = await accountAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onIdTokenChanged(auth, callback);
}
const providerFor = (kind: "google.com" | "facebook.com") => {
  if (kind === "google.com") {
    const p = new GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    return p;
  }
  const p = new FacebookAuthProvider();
  p.addScope("email");
  return p;
};
export async function socialSignIn(kind: "google.com" | "facebook.com") {
  return signInWithPopup(await requiredAuth(), providerFor(kind));
}
export async function emailSignIn(email: string, password: string) {
  return signInWithEmailAndPassword(
    await requiredAuth(),
    email.trim(),
    password,
  );
}
export async function emailSignUp(email: string, password: string) {
  const result = await createUserWithEmailAndPassword(
    await requiredAuth(),
    email.trim(),
    password,
  );
  // The account exists even if the mail service fails. The verification screen can resend.
  try {
    await sendEmailVerification(result.user, { url: location.origin + "/" });
  } catch {
    /* resend UI */
  }
  return result;
}
export async function resetPassword(email: string) {
  return sendPasswordResetEmail(await requiredAuth(), email.trim(), {
    url: location.origin + "/",
  });
}
export async function resendVerification() {
  const user = (await requiredAuth()).currentUser;
  if (!user) throw new Error("Please sign in again.");
  return sendEmailVerification(user, { url: location.origin + "/" });
}
export async function checkVerification() {
  const user = (await requiredAuth()).currentUser;
  if (!user) throw new Error("Please sign in again.");
  await reload(user);
  await user.getIdToken(true);
  return user.emailVerified;
}
export async function accountSignOut() {
  const auth = await accountAuth();
  if (auth) await signOut(auth);
}
export async function accountProviders() {
  return (
    (await accountAuth())?.currentUser?.providerData.map((p) => p.providerId) ||
    []
  );
}
export async function reauthenticate(password: string) {
  const user = (await requiredAuth()).currentUser;
  if (!user) throw new Error("Please sign in again.");
  const providers = user.providerData.map((p) => p.providerId);
  if (providers.includes("password")) {
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email!, password),
    );
  } else {
    const kind = providers.includes("google.com")
      ? "google.com"
      : "facebook.com";
    await reauthenticateWithPopup(user, providerFor(kind));
  }
  await user.getIdToken(true);
}
export async function connectProvider(kind: "google.com" | "facebook.com") {
  const user = (await requiredAuth()).currentUser;
  if (!user) throw new Error("Please sign in again.");
  await linkWithPopup(user, providerFor(kind));
  await user.getIdToken(true);
}
export function authMessage(e: unknown) {
  const code = (e as { code?: string })?.code;
  const messages: Record<string, string> = {
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/wrong-password": "The email or password is incorrect.",
    "auth/user-not-found": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use":
      "Unable to create this account. Try signing in or resetting your password.",
    "auth/weak-password":
      "Choose a stronger password with at least 12 characters.",
    "auth/password-does-not-meet-requirements":
      "Choose a password with at least 12 characters.",
    "auth/popup-closed-by-user":
      "Sign-in was cancelled. Try again when you’re ready.",
    "auth/cancelled-popup-request": "Another sign-in window is already open.",
    "auth/popup-blocked": "Allow pop-ups for Defilter, then try again.",
    "auth/unauthorized-domain":
      "This site is not enabled for sign-in yet. Please try again later.",
    "auth/operation-not-allowed": "This sign-in option is not enabled yet.",
    "auth/account-exists-with-different-credential":
      "Sign in with your existing account, then connect this provider in Settings.",
    "auth/credential-already-in-use":
      "That provider is already connected to a different Defilter account.",
    "auth/provider-already-linked": "This sign-in method is already connected.",
    "auth/network-request-failed":
      "Couldn’t connect. Check your connection and try again.",
    "auth/too-many-requests":
      "Too many attempts. Please wait a few minutes and try again.",
    "auth/user-disabled":
      "This account has been disabled. Contact the site owner.",
    "auth/requires-recent-login": "Please sign in again to continue.",
    "auth/web-storage-unsupported":
      "Allow site storage in your browser to stay signed in.",
  };
  return (
    (code && messages[code]) ||
    (code
      ? "Sign-in couldn’t finish. Please try again."
      : (e as Error).message || "Please try again.")
  );
}
