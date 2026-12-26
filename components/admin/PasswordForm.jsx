"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Loader2, Lock } from "lucide-react";
import { apiCall, setAuthSession } from "@/app/utils/api";
import { PasswordStrength, carryEmail } from "@/components/auth/AuthUI";
import { useToast } from "@/components/ui/ToastProvider";

const BUTTON =
  "inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60";

function PasswordInput({ id, label, shown, onToggle, ...inputProps }) {
  const Toggle = shown ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
        {label}
      </label>
      <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white py-1.5 pl-4 pr-1.5 shadow-sm focus-within:border-zinc-400 focus-within:ring-4 focus-within:ring-zinc-100">
        <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
        <input
          {...inputProps}
          id={id}
          type={shown ? "text" : "password"}
          required
          className="w-full bg-transparent text-sm font-semibold text-zinc-950 outline-none placeholder:font-normal placeholder:text-zinc-400"
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={shown ? "Hide passwords" : "Show passwords"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:text-zinc-900"
        >
          <Toggle className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Change password; or, for accounts made with Google, a way to set the first one. */
export default function PasswordForm({ user }) {
  const router = useRouter();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState(false);

  const openReset = () => {
    carryEmail(user?.email);
    router.push("/forgot-password");
  };

  if (user?.hasPassword === false) {
    return (
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6 text-zinc-600">
          You sign in with Google. Set a password to also sign in with your email.
        </p>
        <button type="button" onClick={openReset} className={`shrink-0 ${BUTTON}`}>
          <KeyRound className="h-4 w-4" />
          Set a password
        </button>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiCall("/auth/me/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      await setAuthSession(data.token, data.user);
      setCurrent("");
      setNext("");
      setShown(false);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message || "Could not change your password");
    } finally {
      setSaving(false);
    }
  };

  const toggle = () => setShown(!shown);
  return (
    <form onSubmit={submit} className="p-6">
      {/* Tells password managers which account this is */}
      <input type="email" value={user?.email || ""} autoComplete="username" readOnly hidden />
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordInput
          id="current-password"
          label="Current password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          autoComplete="current-password"
          shown={shown}
          onToggle={toggle}
        />
        <div>
          <PasswordInput
            id="new-password"
            label="New password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="At least 8 characters"
            minLength={8}
            maxLength={200}
            autoComplete="new-password"
            shown={shown}
            onToggle={toggle}
          />
          <PasswordStrength value={next} />
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={openReset} className="text-sm font-semibold text-zinc-500 transition hover:text-zinc-950">
          Forgot your current password?
        </button>
        <button type="submit" disabled={saving} className={BUTTON}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Change password
        </button>
      </div>
    </form>
  );
}
