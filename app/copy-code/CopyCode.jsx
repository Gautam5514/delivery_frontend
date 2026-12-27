"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";

// The code comes after the # in the address, so it is never sent to a server.
const subscribe = (onChange) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readCode = () => window.location.hash.match(/^#(\d{6})$/)?.[1] ?? "";

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** For browsers inside other apps that have no clipboard access. */
const copySelected = (element) => {
  window.getSelection().selectAllChildren(element);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
};

export default function CopyCode() {
  const code = useSyncExternalStore(subscribe, readCode, () => null); // null until the page runs
  const [result, setResult] = useState(null); // null | "copied" | "failed"

  // Many browsers allow this without a tap. Where they do not, the button does it.
  useEffect(() => {
    if (code) copyText(code).then((ok) => ok && setResult("copied"));
  }, [code]);

  const copy = async () => {
    const ok = (await copyText(code)) || copySelected(document.getElementById("copy-code"));
    setResult(ok ? "copied" : "failed");
  };

  const copied = result === "copied";
  const Icon = copied ? Check : Copy;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#ffb900] px-6 py-10 text-center text-[#12295c]">
      {code === "" ? (
        <>
          <h1 className="text-4xl font-extrabold tracking-tight">No code here</h1>
          <p className="mt-4 text-lg">Open the button in your email again, or ask for a new code.</p>
          <Link href="/login" className="mt-8 rounded-full bg-[#12295c] px-8 py-4 text-lg font-bold text-white">
            Go to sign in
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-4xl font-extrabold tracking-tight">{copied ? "Copied!" : "Here's your code"}</h1>
          <div className="mt-6 w-full max-w-[390px]">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small GIF, shared with the email */}
            <img src="/email/code-sign-in.gif" alt="" width={390} height={182} className="block h-auto w-full" />
            <p
              id="copy-code"
              className="mx-[6.154%] min-h-24 select-all rounded-b-[20px] bg-[#12295c] pb-7 pl-2 pt-3 text-5xl font-extrabold tabular-nums leading-[58px] tracking-[8px] text-white"
            >
              {code}
            </p>
          </div>
          <button
            type="button"
            onClick={copy}
            disabled={!code}
            className="mt-8 flex w-full max-w-[342px] items-center justify-center gap-2.5 rounded-full bg-white px-8 py-4 text-lg font-bold shadow-lg shadow-amber-700/20 transition-transform active:scale-[0.98]"
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {copied ? "Copy again" : "Copy code"}
          </button>
          <p role="status" className="mt-5 min-h-14 max-w-[342px] text-lg">
            {copied && "Now go back to FaceDeliver and paste it."}
            {result === "failed" && "Your browser did not allow it. Press and hold the code to copy it."}
          </p>
        </>
      )}
    </main>
  );
}
