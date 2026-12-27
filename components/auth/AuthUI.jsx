"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AlertCircle, Camera, Eye, EyeOff, RefreshCw, Shield, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

const FEATURES = [
  { icon: Camera, label: "Face-matched personal gallery" },
  { icon: Zap,    label: "Instant delivery — no app required" },
  { icon: Shield, label: "Biometric data auto-deleted in 30 days" },
];

// The address typed on one auth screen, so the next one can start with it.
// Kept in memory: an address does not belong in a URL.
let carriedEmail = "";
export const carryEmail = (email) => { carriedEmail = String(email || "").trim(); };
export const getCarriedEmail = () => carriedEmail;

export function Brand({ className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
        <Image src="/logo.webp" alt="" width={26} height={26} priority />
      </span>
      <span className="text-lg font-semibold tracking-tight">FaceDeliver</span>
    </div>
  );
}

export function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Two-panel frame shared by the sign-in and password reset pages. */
export function AuthShell({ children }) {
  return (
    <div className="relative h-dvh overflow-hidden bg-[#090b0f] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-56 -top-56 h-[500px] w-[500px] rounded-full bg-indigo-600/10 blur-[120px]" />
        <div className="absolute -bottom-56 -right-56 h-[500px] w-[500px] rounded-full bg-violet-600/8 blur-[120px]" />
      </div>

      <div className="relative flex h-full">
        <aside className="relative hidden h-full w-[44%] shrink-0 flex-col justify-between overflow-y-auto border-r border-white/[0.06] p-12 lg:flex">
          <Brand />
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              <span className="text-xs font-medium tracking-wide text-zinc-400">AI Photo Delivery</span>
            </div>
            <h2 className="text-[38px] font-semibold leading-[1.18] tracking-[-0.02em]">
              Every moment,<br />
              delivered to<br />
              the right person.
            </h2>
            <p className="mt-5 max-w-[300px] text-[15px] leading-relaxed text-zinc-400">
              Our face recognition engine scans event photos and routes each image to the exact guest who appears in it.
            </p>
            <div className="mt-10 space-y-3">
              {FEATURES.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04]">
                    <Icon className="h-3.5 w-3.5 text-zinc-400" />
                  </div>
                  <span className="text-sm text-zinc-400">{label}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-zinc-500">© 2026 FaceDeliver</p>
        </aside>

        <main className="flex flex-1 flex-col items-center overflow-y-auto px-6 py-8">
          {/* mt-auto pairs with mb-auto on the card to center the group without
              clipping the top when the keyboard shrinks the viewport */}
          <Brand className="mb-10 mt-auto lg:hidden" />
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="mb-auto w-full max-w-[400px] lg:my-auto"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

const LABEL = "mb-1.5 block text-[10px] font-semibold uppercase tracking-widest text-zinc-400";

/** Labelled input. Password fields get a button that shows what was typed. */
export function Field({ label, icon, type, id, ...inputProps }) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const Toggle = shown ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500">
          {icon}
        </span>
        <input
          {...inputProps}
          id={id}
          type={isPassword && shown ? "text" : type}
          className={`w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-3 pl-10 text-base text-white transition-all duration-150 placeholder:text-zinc-500 read-only:text-zinc-400 focus:border-white/25 focus:bg-white/[0.07] focus:outline-none focus:ring-1 focus:ring-white/15 sm:text-sm ${isPassword ? "pr-11" : "pr-4"}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? "Hide password" : "Show password"}
            className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:text-white"
          >
            <Toggle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Six boxes drawn over one real input, so paste and SMS/email autofill work. */
export function CodeField({ value, onChange }) {
  return (
    <div>
      <label htmlFor="auth-code" className={LABEL}>6-digit code</label>
      <div className="group relative grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`flex h-13 items-center justify-center rounded-xl border bg-white/[0.04] text-xl font-semibold tabular-nums transition-colors duration-150 ${
              i === Math.min(value.length, 5)
                ? "border-white/[0.1] group-focus-within:border-white/50 group-focus-within:bg-white/[0.08]"
                : value[i] ? "border-white/25" : "border-white/[0.1]"
            }`}
          >
            {value[i]}
          </span>
        ))}
        <input
          id="auth-code"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          title="The 6-digit code from the email"
          autoComplete="one-time-code"
          autoFocus
          required
          className="absolute inset-0 h-full w-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
        />
      </div>
    </div>
  );
}

export function PasswordStrength({ value }) {
  if (!value) return null;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((kind) => kind.test(value)).length;
  const score = value.length < 8 ? 1 : value.length >= 12 && kinds >= 3 ? 4 : kinds >= 2 ? 3 : 2;
  const [label, color] = [
    ["Too short — use at least 8 characters", "bg-red-500"],
    ["Fair — add numbers or symbols", "bg-amber-500"],
    ["Good password", "bg-emerald-500"],
    ["Strong password", "bg-emerald-500"],
  ][score - 1];
  return (
    <div className="mt-2">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`h-1 flex-1 rounded-full transition-colors ${n <= score ? color : "bg-zinc-500/25"}`} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-zinc-500" aria-live="polite">{label}</p>
    </div>
  );
}

export function ErrorNote({ message }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="flex items-start gap-2.5 rounded-xl border border-red-500/20 bg-red-500/[0.08] px-3.5 py-3 text-sm text-red-400"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SubmitButton({ loading, icon: Icon, children }) {
  const ShownIcon = loading ? RefreshCw : Icon;
  return (
    <button
      type="submit"
      disabled={loading}
      className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition-all duration-150 hover:bg-zinc-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <ShownIcon className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Please wait…" : children}
    </button>
  );
}

/** Shown under a code. The server sends at most one code a minute. */
export function CodeActions({ onResend, onChangeEmail, disabled }) {
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const style = "py-2 transition-colors hover:text-white disabled:text-zinc-500 disabled:hover:text-zinc-500";
  return (
    <div className="flex items-center justify-between text-sm text-zinc-300">
      <button type="button" onClick={onChangeEmail} disabled={disabled} className={style}>
        Change email
      </button>
      <button
        type="button"
        disabled={disabled || wait > 0}
        onClick={async () => { if (await onResend()) setWait(60); }}
        className={`tabular-nums ${style}`}
      >
        {wait ? `Resend in ${wait}s` : "Resend code"}
      </button>
    </div>
  );
}
