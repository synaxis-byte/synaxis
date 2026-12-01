"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { CodeInput } from "./CodeInput";

/** Lazy-load the Supabase browser client so it never ships with public pages. */
const supabase = () => import("@/lib/supabase/browser").then((m) => m.createClient());

/** Must match Auth > Email > "Email OTP Length" in the Supabase dashboard (supabase/config.jsonc: otp_length). */
const OTP_LENGTH = Number(process.env.NEXT_PUBLIC_AUTH_OTP_LENGTH) || 6;
/** Supabase allows one OTP email per address every 60 s (Auth > Rate Limits). */
const RESEND_COOLDOWN = 60;
/** Auth > Email > "Email OTP Expiration" (config.jsonc: otp_expiry). */
const OTP_EXPIRY_MS = 3600_000;

const blankCode = () => Array<string>(OTP_LENGTH).fill("");

export function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const linkError = params.get("error") === "link";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(linkError ? "That sign-in link has expired or was already used. Try again." : null);
  const [code, setCode] = useState<string[]>(blankCode);
  const [verifying, setVerifying] = useState(false);
  const [codeMsg, setCodeMsg] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const lastTried = useRef<string | null>(null);

  // Ticks only while the resend cooldown is running.
  const cooldown = sentAt ? Math.max(0, RESEND_COOLDOWN - Math.floor((now - sentAt) / 1000)) : 0;
  useEffect(() => {
    if (!sentAt || cooldown === 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [sentAt, cooldown]);

  const redirectTo = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const google = async () => {
    setMsg(null);
    const { error } = await (await supabase()).auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo(), queryParams: { prompt: "select_account" } },
    });
    if (error) setMsg("Google sign-in isn't available right now. Use the email link below.");
  };

  const cleanEmail = () => email.trim().toLowerCase();

  /** Sends the email holding both the magic link and the code. */
  const send = () =>
    supabase().then((s) =>
      s.auth.signInWithOtp({
        email: cleanEmail(),
        options: { emailRedirectTo: redirectTo(), shouldCreateUser: true },
      }),
    );

  const startCooldown = () => {
    const t = Date.now();
    setSentAt(t);
    setNow(t);
  };

  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setMsg("Enter a valid email address.");
      return;
    }
    setState("sending");
    setMsg(null);
    const { error } = await send().catch(() => ({ error: { status: 0 } }));
    if (error) {
      setState("error");
      setMsg(error.status === 429 ? "Too many requests. Wait a minute and try again." : "We couldn't send the link. Check the address and try again.");
    } else {
      setState("sent");
      setCode(blankCode());
      setCodeMsg(null);
      setResendMsg(null);
      lastTried.current = null;
      startCooldown();
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setResendMsg(null);
    setCodeMsg(null);
    const { error } = await send().catch(() => ({ error: { status: 0 } }));
    if (error) {
      setResendMsg(error.status === 429 ? "Too many emails sent. Wait a minute, then try again." : "We couldn't send a new code. Try again in a moment.");
      if (error.status === 429) startCooldown();
      return;
    }
    setCode(blankCode());
    lastTried.current = null;
    setResendMsg("New code sent. Only the latest one works.");
    startCooldown();
  };

  const verify = useCallback(
    async (token: string) => {
      if (verifying || token.length !== OTP_LENGTH) return;
      lastTried.current = token;
      setVerifying(true);
      setCodeMsg(null);
      setResendMsg(null);
      const { error } = await supabase()
        .then((s) => s.auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: "email" }))
        .catch(() => ({ error: { status: 0, code: "network" } }));
      if (!error) {
        // Session cookies are already set by the SSR browser client; a full load lets the server see them.
        location.assign(next);
        return;
      }
      setVerifying(false);
      setShake((n) => n + 1);
      // Supabase returns "otp_expired" for both wrong and stale codes, so use the send time to tell them apart.
      if (error.status === 429) setCodeMsg("Too many attempts. Wait a few minutes, then try again.");
      else if (error.code === "otp_expired" && Date.now() - sentAt > OTP_EXPIRY_MS) setCodeMsg("Code expired, send a new one.");
      else if (error.code === "otp_expired" || error.status === 400 || error.status === 403) setCodeMsg("That code didn't work. Check the latest email.");
      else setCodeMsg("We couldn't check the code right now. Try again in a moment.");
    },
    [verifying, email, next, sentAt],
  );

  // Verify as soon as every box is filled (once per distinct code, so a wrong code isn't retried in a loop).
  const joined = code.join("");
  useEffect(() => {
    if (state === "sent" && joined.length === OTP_LENGTH && joined !== lastTried.current) void verify(joined);
  }, [state, joined, verify]);

  const differentEmail = () => {
    setState("idle");
    setCode(blankCode());
    setCodeMsg(null);
    setResendMsg(null);
    setMsg(null);
    lastTried.current = null;
  };

  return (
    <div className="mt-6 space-y-5">
      <button type="button" onClick={google} className="btn btn-secondary w-full">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
        </svg>
        Continue with Google
      </button>
      <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
        <span className="h-px flex-1 bg-[var(--line)]" /> or get a one-time link <span className="h-px flex-1 bg-[var(--line)]" />
      </div>
      {state === "sent" ? (
        <form
          data-login-step="code"
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void verify(joined);
          }}
        >
          <p className="text-sm" role="status">
            We sent a sign-in link and a code to <strong className="[overflow-wrap:anywhere]">{cleanEmail()}</strong>.
          </p>
          <p className="text-sm text-[var(--ink-muted)]">
            Open the link, or type the {OTP_LENGTH}-digit code from the email here. Check spam if it hasn&apos;t arrived within a minute.
          </p>
          <CodeInput
            length={OTP_LENGTH}
            value={code}
            onChange={(d) => {
              setCode(d);
              if (codeMsg) setCodeMsg(null);
            }}
            invalid={!!codeMsg}
            disabled={verifying}
            shake={shake}
            describedBy={codeMsg ? "code-msg" : undefined}
          />
          {codeMsg && (
            <p id="code-msg" role="alert" className="hud-error text-sm font-semibold text-[var(--danger)]">
              {codeMsg}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={verifying || joined.length !== OTP_LENGTH}>
            {verifying ? "Verifying…" : "Verify"}
          </button>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0}
              className="font-semibold underline underline-offset-4 disabled:no-underline disabled:text-[var(--ink-muted)] disabled:cursor-not-allowed"
            >
              {cooldown > 0 ? (
                <>
                  Resend code in <span className="tabular-nums">{cooldown}s</span>
                </>
              ) : (
                "Resend code"
              )}
            </button>
            <button type="button" onClick={differentEmail} className="font-semibold underline underline-offset-4">
              Use a different email
            </button>
          </div>
          {resendMsg && (
            <p className="text-sm text-[var(--ink-muted)]" role="status">
              {resendMsg}
            </p>
          )}
        </form>
      ) : (
        <form onSubmit={magic} className="space-y-3" noValidate>
          <label htmlFor="email" className="block text-sm font-semibold">Email</label>
          <div className="scan-wrap">
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className="field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!msg}
              aria-describedby={msg ? "login-msg" : undefined}
            />
          </div>
          <button className="btn btn-primary w-full" disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Email me a sign-in link"}
          </button>
        </form>
      )}
      {msg && state !== "sent" && (
        <p id="login-msg" role="alert" className="hud-error text-sm font-semibold text-[var(--danger)]">
          {msg}
        </p>
      )}
    </div>
  );
}
