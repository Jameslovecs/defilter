import { createRemoteJWKSet, decodeJwt, jwtVerify } from "jose";

export type AuthBindings = {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_API_KEY?: string;
  FIREBASE_AUTH_DOMAIN?: string;
  FIREBASE_APP_ID?: string;
  AUTH_PROVIDERS?: string;
  FIREBASE_AUTH_EMULATOR_HOST?: string;
};
export type Identity = {
  id: string;
  email: string;
  emailVerified: boolean;
  provider: string;
  authTime: number;
};
export class AuthError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
const allowedProviders = ["password", "google.com", "facebook.com"];

// Emulator tokens are accepted only by a development build on loopback,
// with an explicit demo project and loopback emulator binding. Never in production.
export function emulatorHost(req: Request, env: AuthBindings) {
  if (
    import.meta.env.DEV &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(req.url).hostname) &&
    env.FIREBASE_PROJECT_ID === "demo-defilter" &&
    /^127\.0\.0\.1:\d+$/.test(env.FIREBASE_AUTH_EMULATOR_HOST || "")
  ) {
    return env.FIREBASE_AUTH_EMULATOR_HOST!;
  }
  return "";
}
export function authConfig(req: Request, env: AuthBindings) {
  const configured = !!(
    env.FIREBASE_PROJECT_ID &&
    env.FIREBASE_API_KEY &&
    env.FIREBASE_AUTH_DOMAIN &&
    env.FIREBASE_APP_ID
  );
  return {
    configured,
    providers: configured
      ? (env.AUTH_PROVIDERS || "password")
          .split(",")
          .map((s) => s.trim())
          .filter((s) => allowedProviders.includes(s))
      : [],
    firebase: configured
      ? {
          apiKey: env.FIREBASE_API_KEY,
          projectId: env.FIREBASE_PROJECT_ID,
          authDomain: env.FIREBASE_AUTH_DOMAIN,
          appId: env.FIREBASE_APP_ID,
        }
      : null,
    ...(emulatorHost(req, env)
      ? { emulator: `http://${emulatorHost(req, env)}` }
      : {}),
  };
}
export function bearerToken(req: Request) {
  const value = req.headers.get("authorization");
  if (!value) return "";
  if (!/^Bearer [A-Za-z0-9_.-]+$/.test(value) || value.length > 10000)
    throw new AuthError(401, "Your sign-in has expired. Please sign in again.");
  return value.slice(7);
}
export async function getIdentity(
  req: Request,
  env: AuthBindings,
): Promise<Identity | null> {
  const token = bearerToken(req);
  if (!token) return null;
  if (!env.FIREBASE_PROJECT_ID)
    throw new AuthError(503, "Account sign-in is not configured yet.");
  try {
    const issuer = `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`;
    const payload = emulatorHost(req, env)
      ? decodeJwt(token)
      : (
          await jwtVerify(token, keys, {
            issuer,
            audience: env.FIREBASE_PROJECT_ID,
            algorithms: ["RS256"],
            clockTolerance: 5,
            requiredClaims: ["exp", "iat", "sub", "auth_time"],
          })
        ).payload;
    const time = Date.now() / 1000;
    const firebase = payload.firebase as
      { sign_in_provider?: string } | undefined;
    if (
      payload.iss !== issuer ||
      payload.aud !== env.FIREBASE_PROJECT_ID ||
      typeof payload.sub !== "string" ||
      !payload.sub ||
      payload.sub.length > 128 ||
      typeof payload.exp !== "number" ||
      payload.exp <= time ||
      typeof payload.iat !== "number" ||
      payload.iat > time + 5 ||
      typeof payload.auth_time !== "number" ||
      payload.auth_time > time + 5 ||
      !allowedProviders.includes(firebase?.sign_in_provider || "")
    )
      throw new Error("Invalid claims");
    return {
      id: payload.sub,
      email:
        typeof payload.email === "string" ? payload.email.toLowerCase() : "",
      emailVerified: payload.email_verified === true,
      provider: firebase!.sign_in_provider!,
      authTime: payload.auth_time,
    };
  } catch {
    throw new AuthError(401, "Your sign-in has expired. Please sign in again.");
  }
}
export function canParticipate(identity: Identity | null) {
  return (
    !!identity && (identity.provider !== "password" || identity.emailVerified)
  );
}
export async function deleteFirebaseIdentity(req: Request, env: AuthBindings) {
  const endpoint = emulatorHost(req, env)
    ? `http://${emulatorHost(req, env)}/identitytoolkit.googleapis.com/v1/accounts:delete`
    : "https://identitytoolkit.googleapis.com/v1/accounts:delete";
  const response = await fetch(
    `${endpoint}?key=${encodeURIComponent(env.FIREBASE_API_KEY || "")}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: bearerToken(req) }),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) {
    const result = (await response.json()) as { error?: { message?: string } };
    // A previous attempt may have succeeded while its response was lost.
    if (result.error?.message === "USER_NOT_FOUND") return;
    throw new AuthError(409, "Sign in again to finish deleting your account.");
  }
}
