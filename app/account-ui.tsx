"use client";
import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, Loader2, Mail } from "lucide-react";
import {
  getAuthConfig,
  emailSignIn,
  emailSignUp,
  socialSignIn,
  resetPassword,
  resendVerification,
  checkVerification,
  accountSignOut,
  authMessage,
  accountProviders,
  connectProvider,
  type AuthConfig,
} from "../lib/auth-client";

function ProviderIcon({ kind }: { kind: "google.com" | "facebook.com" }) {
  return kind === "google.com" ? (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.61-2.41l-3.24-2.51c-.9.6-2.05.96-3.37.96-2.6 0-4.81-1.76-5.6-4.12H3.05v2.59A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.4 13.92A6 6 0 0 1 6.09 12c0-.66.11-1.3.31-1.92V7.49H3.05A10 10 0 0 0 2 12c0 1.61.38 3.14 1.05 4.51l3.35-2.59Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.96c1.47 0 2.79.5 3.83 1.51l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.35 2.59C7.19 7.72 9.4 5.96 12 5.96Z"
      />
    </svg>
  ) : (
    <span aria-hidden="true" className="facebook-mark">
      f
    </span>
  );
}
export function AccountForm({
  onSuccess,
  onInfo,
}: {
  onSuccess: () => Promise<void>;
  onInfo: (kind: "rules" | "privacy") => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false),
    [config, setConfig] = useState<AuthConfig | null>(null);
  useEffect(() => {
    getAuthConfig()
      .then(setConfig)
      .catch((e) => setError(authMessage(e)));
  }, []);
  const changeMode = (next: typeof mode) => {
    setMode(next);
    setError("");
    setSent(false);
    setPassword("");
  };
  const act = async (kind: string, action: () => Promise<unknown>) => {
    setBusy(kind);
    setError("");
    try {
      await action();
      await onSuccess();
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="account-form">
      <div className="account-heading">
        <span className="brand">defilter</span>
        <h3>
          {mode === "signup"
            ? "Create an account"
            : mode === "reset"
              ? "Reset your password"
              : "Welcome back"}
        </h3>
        <p>
          {mode === "signup"
            ? "Join and share your first photo."
            : mode === "reset"
              ? "We’ll email you a link to choose a new password."
              : "Sign in to share photos and connect."}
        </p>
      </div>
      {!config && !error && (
        <p className="account-status">
          <Loader2 size={18} className="spin" />
          Loading sign-in…
        </p>
      )}
      {config && !config.configured && (
        <p className="form-error" role="status">
          Sign-in is being set up. Please try again later.
        </p>
      )}
      {mode !== "reset" && config?.configured && (
        <div className="social-signin">
          {(["google.com", "facebook.com"] as const).map((kind) =>
            config.providers.includes(kind) ? (
              <button
                key={kind}
                className="provider-button"
                disabled={!!busy}
                onClick={() => act(kind, () => socialSignIn(kind))}
              >
                {busy === kind ? (
                  <Loader2 size={20} className="spin" />
                ) : (
                  <ProviderIcon kind={kind} />
                )}
                Continue with {kind === "google.com" ? "Google" : "Facebook"}
              </button>
            ) : null,
          )}
        </div>
      )}
      {mode !== "reset" &&
        config?.providers.some((p) => p !== "password") &&
        config.providers.includes("password") && (
          <div className="auth-divider">
            <span />
            or
            <span />
          </div>
        )}
      {config?.providers.includes("password") && (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            if (mode === "reset") {
              setBusy("reset");
              try {
                await resetPassword(email);
                setSent(true);
              } catch (e) {
                const code = (e as { code?: string }).code;
                if (code === "auth/user-not-found") setSent(true);
                else setError(authMessage(e));
              } finally {
                setBusy("");
              }
              return;
            }
            if (mode === "signup" && password.length < 12) {
              setError("Use at least 12 characters for your password.");
              return;
            }
            await act(mode, () =>
              mode === "signup"
                ? emailSignUp(email, password)
                : emailSignIn(email, password),
            );
          }}
        >
          {sent ? (
            <div className="account-success" role="status">
              <Mail size={28} />
              <h4>Check your inbox</h4>
              <p>
                If an account matches that email, you’ll receive a reset link.
                Check your spam folder too.
              </p>
            </div>
          ) : (
            <>
              <label>
                Email
                <input
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              {mode !== "reset" && (
                <label>
                  Password
                  <div className="password-field">
                    <input
                      type={show ? "text" : "password"}
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                      required
                      minLength={mode === "signup" ? 12 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === "signup"
                          ? "At least 12 characters"
                          : "Your password"
                      }
                    />
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={show ? "Hide password" : "Show password"}
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              )}
              {mode === "signin" && (
                <button
                  type="button"
                  className="text-button forgot-link"
                  onClick={() => changeMode("reset")}
                >
                  Forgot password?
                </button>
              )}
              <button className="button primary full" disabled={!!busy}>
                {busy && <Loader2 size={17} className="spin" />}
                {mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send reset link"
                    : "Sign in"}
              </button>
            </>
          )}
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {mode === "signup" && (
        <p className="fine-print">
          By creating an account, you agree to our{" "}
          <button onClick={() => onInfo("rules")}>community guidelines</button>{" "}
          and <button onClick={() => onInfo("privacy")}>privacy notice</button>.
          Defilter is for adults 18 and over.
        </p>
      )}
      {config?.providers.includes("password") && (
        <div className="account-switch">
          {mode === "signin" ? (
            <>
              New to Defilter?{" "}
              <button
                className="text-button"
                onClick={() => changeMode("signup")}
              >
                Create an account
              </button>
            </>
          ) : (
            <button
              className="text-button"
              onClick={() => changeMode("signin")}
            >
              Back to sign in
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export function VerifyEmail({
  email,
  onVerified,
  onSignOut,
}: {
  email: string;
  onVerified: () => Promise<void>;
  onSignOut: () => void;
}) {
  const [busy, setBusy] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  return (
    <div className="account-form verification">
      <Mail size={36} />
      <h3>Verify your email</h3>
      <p>
        Open the verification link sent to <strong>{email}</strong> before
        sharing photos.
      </p>
      <button
        className="button primary full"
        disabled={!!busy}
        onClick={async () => {
          setBusy("check");
          setError("");
          try {
            if (await checkVerification()) await onVerified();
            else
              setError(
                "Your email hasn’t been verified yet. Open the link in your email, then try again.",
              );
          } catch (e) {
            setError(authMessage(e));
          } finally {
            setBusy("");
          }
        }}
      >
        {busy === "check" && <Loader2 size={17} className="spin" />}I’ve
        verified my email
      </button>
      <button
        className="button secondary full"
        disabled={!!busy || cooldown > 0}
        onClick={async () => {
          setBusy("resend");
          setError("");
          try {
            await resendVerification();
            setCooldown(60);
            setMessage("Verification email sent. Check your spam folder too.");
          } catch (e) {
            setError(authMessage(e));
          } finally {
            setBusy("");
          }
        }}
      >
        {cooldown ? `Resend in ${cooldown}s` : "Resend email"}
      </button>
      {message && (
        <p className="account-status" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="text-button"
        onClick={async () => {
          await accountSignOut();
          onSignOut();
        }}
      >
        Use another account
      </button>
    </div>
  );
}
export function LoginSettings({
  email,
  onChanged,
  notify,
}: {
  email: string;
  onChanged: () => void;
  notify: (s: string) => void;
}) {
  const [config, setConfig] = useState<AuthConfig | null>(null),
    [linked, setLinked] = useState<string[]>([]),
    [busy, setBusy] = useState("");
  useEffect(() => {
    getAuthConfig()
      .then(setConfig)
      .catch((e) => notify(authMessage(e)));
    accountProviders()
      .then(setLinked)
      .catch((e) => notify(authMessage(e)));
  }, []);
  return (
    <div className="login-settings">
      <p>{email || "Your email is not shared by your provider."}</p>
      <div className="connected-providers">
        {(["google.com", "facebook.com"] as const)
          .filter((k) => config?.providers.includes(k))
          .map((kind) => (
            <button
              className="provider-button"
              key={kind}
              disabled={!!busy || linked.includes(kind)}
              onClick={async () => {
                setBusy(kind);
                try {
                  await connectProvider(kind);
                  setLinked(await accountProviders());
                  onChanged();
                  notify("Sign-in method connected.");
                } catch (e) {
                  notify(authMessage(e));
                } finally {
                  setBusy("");
                }
              }}
            >
              <ProviderIcon kind={kind} />
              {linked.includes(kind) ? (
                <>
                  {kind === "google.com" ? "Google" : "Facebook"}
                  <Check size={15} />
                  Connected
                </>
              ) : busy === kind ? (
                <Loader2 size={16} className="spin" />
              ) : (
                `Connect ${kind === "google.com" ? "Google" : "Facebook"}`
              )}
            </button>
          ))}
      </div>
      {email && config?.providers.includes("password") && (
        <button
          className="text-button"
          disabled={!!busy}
          onClick={async () => {
            setBusy("reset");
            try {
              await resetPassword(email);
              notify("Password reset email sent.");
            } catch (e) {
              notify(authMessage(e));
            } finally {
              setBusy("");
            }
          }}
        >
          Set or reset password
        </button>
      )}
    </div>
  );
}
