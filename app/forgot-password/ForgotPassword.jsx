"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Lock, Mail, Send } from "lucide-react";
import {
  AuthShell, CodeActions, CodeField, ErrorNote, Field, PasswordStrength, SubmitButton, getCarriedEmail,
} from "@/components/auth/AuthUI";
import { useToast } from "@/components/ui/ToastProvider";
import { apiCall, setAuthSession } from "../utils/api";

export default function ForgotPassword() {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState(getCarriedEmail);
  const [codeMessage, setCodeMessage] = useState(""); // set once a code has been requested
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /** Runs one request; resolves to false when it failed. */
  const run = async (action) => {
    setLoading(true);
    setError("");
    try {
      await action();
      return true;
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const { message } = await apiCall("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setCode("");
      setCodeMessage(message);
    });

  const resetPassword = () =>
    run(async () => {
      const { token, user } = await apiCall("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, password }),
      });
      await setAuthSession(token, user);
      toast.success("Your password has been reset.");
      router.push("/admin");
    });

  return (
    <AuthShell>
      <Link
        href="/login?as=host"
        className="mb-8 inline-flex items-center gap-2 text-sm text-zinc-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to sign in
      </Link>

      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.05]">
        <KeyRound className="h-5 w-5" />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">
        {codeMessage ? "Choose a new password" : "Forgot your password?"}
      </h1>
      <p className="mb-6 mt-1.5 text-sm leading-relaxed text-zinc-400" aria-live="polite">
        {codeMessage || "Enter the email you signed up with and we will send you a 6-digit code."}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (codeMessage) resetPassword();
          else sendCode();
        }}
        className="space-y-4"
      >
        <Field
          id="reset-email"
          label="Email address"
          icon={<Mail className="h-4 w-4" />}
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={Boolean(codeMessage)}
          required
          autoComplete="username"
        />
        {codeMessage && (
          <>
            <CodeField value={code} onChange={setCode} />
            <div>
              <Field
                id="new-password"
                label="New password"
                icon={<Lock className="h-4 w-4" />}
                type="password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
              />
              <PasswordStrength value={password} />
            </div>
          </>
        )}
        <ErrorNote message={error} />
        <SubmitButton loading={loading} icon={codeMessage ? Lock : Send}>
          {codeMessage ? "Reset password" : "Email me a code"}
        </SubmitButton>
        {codeMessage && (
          <CodeActions
            onResend={sendCode}
            onChangeEmail={() => { setCodeMessage(""); setCode(""); setError(""); }}
            disabled={loading}
          />
        )}
      </form>

      <p className="mt-6 text-center text-xs leading-relaxed text-zinc-500">
        Event guests do not need a password. Sign in with Google or an emailed code.
      </p>
    </AuthShell>
  );
}
