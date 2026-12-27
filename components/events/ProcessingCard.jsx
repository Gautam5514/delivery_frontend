"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import Water from "@/components/ui/Water";

const DONE_MS = 6000;

/** How far the search for faces is: a glass ball that fills with water. Leaves shortly after the last photo. */
export default function ProcessingCard({ waiting, total }) {
  const busy = waiting > 0;
  const [show, setShow] = useState(busy);
  if (busy && !show) setShow(true);

  useEffect(() => {
    if (busy || !show) return;
    const timer = setTimeout(() => setShow(false), DONE_MS);
    return () => clearTimeout(timer);
  }, [busy, show]);

  const ready = Math.max(0, total - waiting);
  const percent = total ? Math.floor((ready / total) * 100) : 0;

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
          className="flex items-center gap-5 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"
          role="status"
        >
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-white shadow-[0_10px_24px_-10px_rgba(0,0,0,0.35)]">
            <Water level={busy ? Math.max(0.12, percent / 100) : 1} bubbles={busy}>
              <span className="flex h-full items-center justify-center text-lg font-bold tabular-nums">
                {busy ? `${percent}%` : <Check className="h-8 w-8" strokeWidth={3} />}
              </span>
            </Water>
            {/* Glass: rim, inner shade and a highlight */}
            <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_2px_rgba(255,255,255,0.75),inset_0_-8px_14px_rgba(3,40,90,0.25),inset_0_0_0_3px_rgba(14,116,190,0.25)]" />
            <div className="pointer-events-none absolute left-3.5 top-2 h-3 w-7 -rotate-[24deg] rounded-full bg-white/70 blur-[2px]" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold text-zinc-900">
              {busy ? "Finding faces in your photos" : "All photos are ready"}
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              {busy
                ? `${ready.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} photos ready. Guests get an email when theirs are matched. You can close this page.`
                : "Guests are being matched and will get an email."}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
