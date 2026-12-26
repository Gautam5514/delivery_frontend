"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Mail, Lock, Send, UserPlus, Key, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { apiCall, setAuthSession } from "../utils/api";
import {
  AuthShell, CodeActions, CodeField, ErrorNote, Field, PasswordStrength, SubmitButton, carryEmail,
} from "@/components/auth/AuthUI";
import { getGoogleIdToken } from "@/lib/googleSignIn";
import { useToast } from "@/components/ui/ToastProvider";

const FIELD_VARIANTS = {
  hidden: { opacity: 0, height: 0, marginBottom: 0 },
  visible: { opacity: 1, height: "auto", marginBottom: 0 },
};

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function AuthPage({ initialEmail }) {
  const toast  = useToast();
  const router = useRouter();

  const [role,    setRole]    = useState("user");   // "user" | "admin"
  const [mode,    setMode]    = useState("login");  // "login" | "signup"
  const [form,    setForm]    = useState({ name: "", email: initialEmail, password: "", inviteCode: "", code: "" });
  const [codeMessage, setCodeMessage] = useState(""); // set once a guest code has been requested
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const isGuest = role === "user";
  const set     = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const awaitingCode = isGuest && Boolean(codeMessage);

  const resetCode = () => {
    setCodeMessage("");
    setError("");
    setForm((p) => ({ ...p, code: "" }));
  };

  const switchRole = (r) => {
    resetCode();
    setRole(r);
    setMode("login");
    setError("");
    setForm((p) => ({ ...p, inviteCode: "" }));
  };

  const switchMode = (m) => {
    setMode(m);
    setError("");
  };

  const openSession = async ({ token, user }) => {
    await setAuthSession(token, user);
    toast.success(user?.role === "admin" ? "Welcome back." : "Access granted.");
    router.push(user?.role === "admin" ? "/admin" : "/gallery");
  };

  const signInWithGoogle = async () => {
    const isSignup = !isGuest && mode === "signup";
    if (isSignup && !form.inviteCode.trim()) {
      setError("Enter your invite code first, then continue with Google.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const idToken = await getGoogleIdToken();
      if (!idToken) return;
      const data = await apiCall("/auth/google", {
        method: "POST",
        body: JSON.stringify({ idToken, role, ...(isSignup ? { inviteCode: form.inviteCode } : {}) }),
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
      const { message } = await apiCall("/auth/guest-login/code", {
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
    if (isGuest && !awaitingCode) {
      await sendCode();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const endpoint = isGuest ? "/auth/guest-login"
        : mode === "signup"    ? "/auth/signup"
        : "/auth/login";

      const payload = isGuest
        ? { email: form.email, code: form.code }
        : {
            email: form.email,
            password: form.password,
            ...(mode === "signup" ? { name: form.name, inviteCode: form.inviteCode } : {}),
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

  const headingText = isGuest
    ? awaitingCode ? "Check your email" : "Welcome back"
    : mode === "signup" ? "Create account" : "Admin portal";

  const subtitleText = isGuest
    ? codeMessage || "Use the email you registered with at the event."
    : mode === "signup"
    ? "Requires an admin invite code."
    : "Secure access for event operators.";

  const [SubmitIcon, submitLabel] = isGuest
    ? awaitingCode ? [LogIn, "View my gallery"] : [Send, "Email me a code"]
    : mode === "signup" ? [UserPlus, "Create account"] : [LogIn, "Log in"];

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
          { value: "user",  label: "Guest" },
          { value: "admin", label: "Admin" },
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

      {/* ── Admin mode tab underlines ──────────────────────────────── */}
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

        {/* Name — admin signup only */}
        <AnimatePresence>
          {!isGuest && mode === "signup" && (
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

        {/* Emailed code — guests, once requested */}
        {awaitingCode && (
          <CodeField value={form.code} onChange={(code) => setForm((p) => ({ ...p, code }))} />
        )}

        {/* Password — admin only */}
        <AnimatePresence>
          {!isGuest && (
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

        {/* Invite code — admin signup only */}
        <AnimatePresence>
          {!isGuest && mode === "signup" && (
            <motion.div
              key="invite-field"
              variants={FIELD_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="hidden"
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <Field
                id="invite-code"
                label="Invite code"
                icon={<Key className="h-4 w-4" />}
                type="password"
                placeholder="Enter your invite code"
                value={form.inviteCode}
                onChange={set("inviteCode")}
                required
                autoComplete="off"
              />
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
        {!isGuest && mode === "signup" ? "Sign up with Google" : "Continue with Google"}
      </button>

      {/* Footer hint */}
      <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
        {isGuest
          ? "No password needed. Use the Google account or email you registered with."
          : "Admin accounts require an invite code from your organization."}
      </p>
    </AuthShell>
  );
}
