"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Mail, Lock, Send, UserPlus, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { apiCall, setAuthSession } from "../utils/api";
import {
  AuthShell, CodeActions, CodeField, ErrorNote, Field, GoogleLogo, PasswordStrength, SubmitButton, carryEmail, getCarriedEmail,
} from "@/components/auth/AuthUI";
import { getGoogleIdToken } from "@/lib/googleSignIn";
import { useToast } from "@/components/ui/ToastProvider";

const FIELD_VARIANTS = {
  hidden: { opacity: 0, height: 0 },
  visible: { opacity: 1, height: "auto" },
};

// ── Main page ──────────────────────────────────────────────────────────────────
export default function AuthPage({ initialEmail, initialRole }) {
  const toast  = useToast();
  const router = useRouter();

  const [role,    setRole]    = useState(initialRole); // "user" (guest) | "admin" (host)
  const [mode,    setMode]    = useState("login");  // "login" | "signup"
  const [form,    setForm]    = useState({ name: "", email: initialEmail || getCarriedEmail(), password: "", code: "" });
  const [codeMessage, setCodeMessage] = useState(""); // set once a code has been requested
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const isGuest = role === "user";
  const set     = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  // Guests prove their email on every sign-in, hosts once when signing up.
  const isSignup     = !isGuest && mode === "signup";
  const needsCode    = isGuest || isSignup;
  const awaitingCode = needsCode && Boolean(codeMessage);

  const resetCode = () => {
    setCodeMessage("");
    setError("");
    setForm((p) => ({ ...p, code: "" }));
  };

  const switchRole = (r) => {
    resetCode();
    setRole(r);
    setMode("login");
  };

  const switchMode = (m) => {
    resetCode();
    setMode(m);
  };

  const openSession = async ({ token, user }) => {
    await setAuthSession(token, user);
    toast.success(user?.role === "admin" ? "You're signed in." : "Access granted.");
    router.push(user?.role === "admin" ? "/admin" : "/gallery");
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    setError("");
    try {
      const idToken = await getGoogleIdToken();
      if (!idToken) return;
      const data = await apiCall("/auth/google", {
        method: "POST",
        body: JSON.stringify({ idToken, role }),
      });
      await openSession(data);
    } catch (err) {
      setError(err.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  /** Resolves to false when no code could be requested. */
  const sendCode = async () => {
    setLoading(true);
    setError("");
    try {
      const { message } = await apiCall(isGuest ? "/auth/guest-login/code" : "/auth/signup/code", {
        method: "POST",
        body: JSON.stringify({ email: form.email }),
      });
      setForm((p) => ({ ...p, code: "" }));
      setCodeMessage(message);
      return true;
    } catch (err) {
      setError(err.message || "Could not send a code");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (needsCode && !awaitingCode) {
      await sendCode();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const endpoint = isGuest ? "/auth/guest-login"
        : isSignup             ? "/auth/signup"
        : "/auth/login";

      const payload = isGuest
        ? { email: form.email, code: form.code }
        : {
            email: form.email,
            password: form.password,
            ...(isSignup ? { name: form.name, code: form.code } : {}),
          };

      const data = await apiCall(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      await openSession(data);
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const headingText = awaitingCode ? "Check your email"
    : isGuest  ? "Find your photos"
    : isSignup ? "Create your account"
    : "Share your photos";

  const subtitleText = awaitingCode ? codeMessage
    : isGuest  ? "Use the email you registered with at the event."
    : isSignup ? "For anyone with photos to share: a trip, a party, a college fest or a wedding."
    : "Log in to create events, upload photos and share the link.";

  const [SubmitIcon, submitLabel] = needsCode && !awaitingCode ? [Send, "Email me a code"]
    : isGuest  ? [LogIn, "View my gallery"]
    : isSignup ? [UserPlus, "Create account"]
    : [LogIn, "Log in"];

  return (
    <AuthShell>
      {/* ── Role pill switcher ─────────────────────────────────────── */}
      <div className="relative mb-6 flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
        {/* Sliding highlight */}
        <motion.div
          className="absolute inset-y-1 w-[calc(50%-4px)] rounded-[10px] border border-white/[0.1] bg-white/[0.08]"
          animate={{ x: role === "user" ? 0 : "calc(100% + 2px)" }}
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
        {[
          { value: "user",  label: "Get my photos" },
          { value: "admin", label: "Share photos" },
        ].map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => switchRole(value)}
            className={`relative z-10 flex-1 rounded-[10px] py-2 text-sm font-semibold transition-colors duration-150 ${
              role === value ? "text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Heading ───────────────────────────────────────────────── */}
      <div className="mb-5">
        <AnimatePresence mode="wait">
          <motion.h1
            key={headingText}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.18 }}
            className="text-2xl font-semibold tracking-tight"
          >
            {headingText}
          </motion.h1>
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.p
            key={subtitleText}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="mt-1.5 text-sm text-zinc-500"
          >
            {subtitleText}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* ── Host mode tab underlines ──────────────────────────────── */}
      <AnimatePresence>
        {!isGuest && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mb-4 overflow-hidden"
          >
            <div className="flex border-b border-white/[0.08]">
              {[
                { value: "login",  label: "Log in" },
                { value: "signup", label: "Sign up" },
              ].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => switchMode(value)}
                  className={`relative mr-6 pb-3 text-sm font-medium transition-colors ${
                    mode === value
                      ? "text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {label}
                  {mode === value && (
                    <motion.div
                      layoutId="mode-underline"
                      className="absolute bottom-0 left-0 right-0 h-px bg-white"
                    />
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Form ──────────────────────────────────────────────────── */}
      <form onSubmit={submit} className="space-y-4">

        {/* Name — host sign-up, before the code is sent */}
        <AnimatePresence>
          {isSignup && !awaitingCode && (
            <motion.div
              key="name-field"
              variants={FIELD_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="hidden"
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <Field
                id="name"
                label="Full name"
                icon={<User className="h-4 w-4" />}
                type="text"
                placeholder="Your name"
                value={form.name}
                onChange={set("name")}
                required
                maxLength={100}
                autoComplete="name"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Email — always */}
        <Field
          id="email"
          label="Email address"
          icon={<Mail className="h-4 w-4" />}
          type="email"
          placeholder="name@example.com"
          value={form.email}
          onChange={set("email")}
          required
          readOnly={awaitingCode}
          autoComplete="email"
        />

        {/* Emailed code, once requested */}
        {awaitingCode && (
          <CodeField value={form.code} onChange={(code) => setForm((p) => ({ ...p, code }))} />
        )}

        {/* Password — hosts only */}
        <AnimatePresence>
          {!isGuest && !awaitingCode && (
            <motion.div
              key="password-field"
              variants={FIELD_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="hidden"
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <Field
                id="password"
                label="Password"
                icon={<Lock className="h-4 w-4" />}
                type="password"
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                value={form.password}
                onChange={set("password")}
                required
                minLength={8}
                maxLength={200}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
              {mode === "signup" ? (
                <PasswordStrength value={form.password} />
              ) : (
                <div className="mt-2 text-right">
                  <Link
                    href="/forgot-password"
                    onClick={() => carryEmail(form.email)}
                    className="text-sm text-zinc-400 transition-colors hover:text-white"
                  >
                    Forgot password?
                  </Link>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <ErrorNote message={error} />
        <SubmitButton loading={loading} icon={SubmitIcon}>{submitLabel}</SubmitButton>
        {awaitingCode && (
          <CodeActions onResend={sendCode} onChangeEmail={resetCode} disabled={loading} />
        )}
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-zinc-500">
        <span className="h-px flex-1 bg-white/[0.08]" />
        or
        <span className="h-px flex-1 bg-white/[0.08]" />
      </div>
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/[0.12] bg-white/[0.04] px-5 py-3 text-sm font-semibold text-white transition-all duration-150 hover:bg-white/[0.08] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <GoogleLogo />
        {isSignup ? "Sign up with Google" : "Continue with Google"}
      </button>

      {/* Footer hint */}
      <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
        {isGuest
          ? "No password needed. Use the Google account or email you registered with."
          : isSignup
          ? "Anyone can create an account. We email a code to check that the address is yours."
          : "New here? Choose Sign up above, or continue with Google."}
      </p>
    </AuthShell>
  );
}
