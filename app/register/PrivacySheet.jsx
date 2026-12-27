"use client";

import { useEffect, useRef } from "react";
import { ShieldCheck, X } from "lucide-react";

const NOTICE = [
  ["What we collect", "A photo of your face and a mathematical face descriptor for photo matching only."],
  ["Why", "To find and deliver your event photos. No other purpose, ever."],
  ["Storage", "Your selfie is stored on Cloudflare servers, which may be outside India. Face descriptor in our database."],
  ["Retention", "All face data is permanently deleted 30 days after you register."],
  ["Your rights", "Delete all your data instantly from your photo gallery after registration, or email hellobj16@gmail.com for manual removal."],
];

/** The biometric notice. A native dialog, so focus and Escape are handled by the browser. */
export default function PrivacySheet({ open, accepted, onAccept, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby="privacy-title"
      className="mx-auto mb-0 mt-auto w-full max-w-md rounded-t-3xl bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-900/50 backdrop:backdrop-blur-sm sm:my-auto sm:rounded-3xl"
    >
      <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            </span>
            <h2 id="privacy-title" className="mt-4 text-xl font-semibold tracking-tight">Before we use your face</h2>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <dl className="mt-5 space-y-3.5 text-[13px] leading-relaxed">
          {NOTICE.map(([title, body]) => (
            <div key={title}>
              <dt className="font-semibold text-zinc-900">{title}</dt>
              <dd className="text-zinc-600">{body}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button" onClick={accepted ? onClose : onAccept}
          className="mt-6 h-13 w-full rounded-2xl bg-zinc-900 text-[15px] font-semibold text-white transition hover:bg-black active:scale-[0.98]"
        >
          {accepted ? "Done" : "I agree, continue"}
        </button>
      </div>
    </dialog>
  );
}
