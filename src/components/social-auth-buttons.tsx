import { useState } from "react";
import { Charging } from "@/components/charging";
import { signIn, signInWithProvider, type DirectSocialProvider } from "@/lib/auth/client";

/** Same classes as the original Continue with Google button. */
const SOCIAL_BUTTON_CLASS = "glow-hover min-h-11 rounded-md border border-border text-sm font-semibold";

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

const LABEL: Record<DirectSocialProvider, string> = {
  google: "Google",
  apple: "Apple",
  facebook: "Facebook",
};

/**
 * Continue with Google, X, and Facebook.
 * Facebook uses the Google button classes, plus a provider mark.
 */
export function SocialAuthButtons({
  callbackURL,
  busy,
  onBusy,
  onError,
}: {
  callbackURL: string;
  busy: string;
  onBusy: (busy: string) => void;
  onError: (message: string) => void;
}) {
  const [facebookWarned, setFacebookWarned] = useState(false);

  function startDirect(provider: DirectSocialProvider) {
    onError("");
    onBusy(provider);
    void signInWithProvider(provider, { callbackURL }).catch(() => {
      onBusy("");
      onError(`${LABEL[provider]} sign-in did not finish. Try again.`);
    });
  }

  function startFacebook() {
    if (!facebookWarned) {
      setFacebookWarned(true);
      return;
    }
    startDirect("facebook");
  }

  function startX() {
    onError("");
    onBusy("grok-x");
    void signIn("grok-x", { callbackURL }).catch(() => {
      onBusy("");
      onError("Sign-in did not finish. Allow pop-ups and try again.");
    });
  }

  const pending = busy === "google" || busy === "facebook" || busy.startsWith("grok-");

  return (
    <>
      <button type="button" className={SOCIAL_BUTTON_CLASS} onClick={() => startDirect("google")}>
        Continue with Google
      </button>
      <button type="button" className={SOCIAL_BUTTON_CLASS} onClick={startX}>
        Continue with X
      </button>
      <button type="button" className={SOCIAL_BUTTON_CLASS} onClick={startFacebook}>
        <span className="inline-flex items-center justify-center gap-2">
          <FacebookIcon />
          {facebookWarned ? "Continue to Facebook" : "Continue with Facebook"}
        </span>
      </button>
      {facebookWarned ? (
        <p className="text-sm text-muted" role="status">
          Facebook’s extra security check can be slow the first time you sign in on a new device. If you would rather not wait, use Google, X, or email instead.
        </p>
      ) : null}
      {pending ? <Charging label="Signing in…" /> : null}
    </>
  );
}
