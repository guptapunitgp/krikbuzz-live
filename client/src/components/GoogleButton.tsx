import { useState } from "react";
import { getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  inMemoryPersistence,
  setPersistence,
  signOut,
  deleteUser,
} from "firebase/auth";
import { api } from "../services/live";

export default function GoogleButton({
  config,
  complete,
  remove = false,
}: {
  config: FirebaseOptions;
  complete: (token: string) => Promise<void>;
  remove?: boolean;
}) {
  const [busy, set] = useState(false),
    [notice, tell] = useState("");
  async function start() {
    set(true);
    tell("");
    let removed = false;
    try {
      const app = getApps()[0] ?? initializeApp(config);
      const auth = getAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await setPersistence(auth, inMemoryPersistence);
      const result = await signInWithPopup(auth, provider);
      try {
        const credential = await result.user.getIdToken();
        if (remove) {
          await api("profile", { credential }, "DELETE");
          removed = true;
          delete localStorage.token;
          delete localStorage.low;
          delete localStorage.lang;
          await deleteUser(result.user);
        } else {
          const session = await api("auth/google", { credential });
          await complete(session.token);
        }
      } finally {
        await signOut(auth);
      }
    } catch (e: any) {
      const messages: Record<string, string> = {
        "auth/configuration-not-found":
          "Firebase Authentication is not configured for this project. Use email sign-in.",
        "auth/operation-not-allowed":
          "Google sign-in is disabled in Firebase. Use email sign-in.",
        "auth/invalid-api-key":
          "Firebase configuration is invalid. Use email sign-in.",
        "auth/popup-closed-by-user": "Google sign-in cancelled.",
        "auth/popup-blocked": "Allow pop-ups for this site and try again.",
        "auth/unauthorized-domain":
          "This domain is not authorized for Google sign-in.",
        "auth/network-request-failed":
          "Could not reach Google. Check your connection.",
      };
      if (removed)
        window.alert(
          "Krikbuzz data removed. Firebase identity removal failed. Contact support.",
        );
      else
        tell(
          e.code
            ? messages[e.code] ||
                "Google sign-in is unavailable. Try again later."
            : e.message,
        );
    } finally {
      set(false);
      if (removed) location.reload();
    }
  }
  return (
    <div style={{ marginBlock: 14 }}>
      <button
        type="button"
        style={{ width: "100%", background: "white", color: "#202124" }}
        disabled={busy}
        onClick={(e) => {
          if (remove && !e.currentTarget.form?.reportValidity()) return;
          void start();
        }}
      >
        {busy
          ? "Waiting for Google…"
          : remove
            ? "Verify with Google and delete permanently"
            : "Continue with Google"}
      </button>
      {notice && (
        <p role="alert">
          {notice}{" "}
          {location.origin === "http://127.0.0.1:4110" &&
            notice.includes("domain") && (
              <a href="http://localhost:4110/">
                Open Krikbuzz on localhost for Google sign-in
              </a>
            )}
        </p>
      )}
    </div>
  );
}
