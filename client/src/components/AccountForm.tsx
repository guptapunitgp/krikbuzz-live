import { useState, type ReactNode, type FormEvent } from "react";
import { api, ApiError } from "../services/live";
import "../styles/account.css";

type Props = {
  complete: (token: string) => Promise<void>;
  google: ReactNode;
  guest: () => void;
};
export function AccountForm({ complete, google, guest }: Props) {
  const [signup, join] = useState(false),
    [visible, reveal] = useState(false),
    [busy, wait] = useState(false),
    [error, tell] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "")
      .trim()
      .toLowerCase();
    const password = String(data.get("password") || "");
    if (signup && !name) return tell("Enter your name.");
    if (!email.includes("@")) return tell("Enter your email address.");
    if (password.length < 8)
      return tell("Use at least 8 characters for your password.");
    if (new TextEncoder().encode(password).length > 72)
      return tell("Password exceeds 72 bytes. Use a shorter password.");
    wait(true);
    tell("");
    try {
      const result = await api(
        signup ? "auth/signup" : "auth/login",
        signup ? { name, email, password } : { email, password },
      );
      await complete(result.token);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      tell(
        (
          {
            400: "Check your email and password, then try again.",
            401: "Email or password is incorrect. If you joined with Google, use Google sign-in.",
            409: "This email is already registered. Select Sign in to use your existing account.",
            429: "Too many attempts. Wait one minute and try again.",
          } as Record<number, string>
        )[status] ||
          "Cannot reach the account service. Check your connection and try again.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <form className="account-form" onSubmit={submit} aria-busy={busy}>
      <div className="welcome">
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <div className="switch" role="group" aria-label="Account access">
          {[true, false].map((v) => (
            <button
              type="button"
              key={String(v)}
              disabled={busy}
              aria-pressed={signup === v}
              onClick={() => {
                if (v !== signup) {
                  join(v);
                  reveal(false);
                  tell("");
                }
              }}
            >
              {v ? "Sign up" : "Sign in"}
            </button>
          ))}
        </div>
      </div>
      {signup && (
        <label>
          Name
          <input
            required
            name="name"
            maxLength={40}
            autoComplete="name"
            placeholder="Your name"
          />
        </label>
      )}
      <label>
        Email
        <input
          required
          type="email"
          name="email"
          autoComplete="username"
          autoCapitalize="none"
          placeholder="you@example.com"
        />
      </label>
      <label>
        Password
        <input
          required
          type={visible ? "text" : "password"}
          name="password"
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder="At least 8 characters"
        />
      </label>
      <label className="reveal">
        <input
          type="checkbox"
          checked={visible}
          onChange={() => reveal(!visible)}
        />{" "}
        Show password
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="green">
        {busy ? "Please wait…" : signup ? "Create account" : "Login"}
      </button>
      {!busy && google}
      <button type="button" disabled={busy} onClick={guest}>
        View scores as guest →
      </button>
    </form>
  );
}
