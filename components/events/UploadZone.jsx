"use client";

import { useRef, useState } from "react";
import { Plus, Sparkles, Upload, X } from "lucide-react";
import Water from "@/components/ui/Water";

export const MAX_PHOTOS = 300;

const PHASES = {
  compressing: "Preparing your photos",
  uploading: "Uploading your photos",
  done: "All photos uploaded",
};

/** Where photos are dropped, looked through and uploaded. Water fills it only while an upload runs. */
export default function UploadZone({ previews, progress, phase, detail, canUpload, onFiles, onRemove, onClear, onUpload, onCancel }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const uploading = phase !== "idle";
  const count = previews.length;
  const choosing = !uploading && count > 0;
  const browse = () => inputRef.current?.click();

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={(e) => {
        // Only when the pointer really leaves, not when it moves onto a child.
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!uploading) onFiles(e.dataTransfer.files);
      }}
      className={`relative isolate overflow-hidden rounded-2xl border-2 transition-colors ${
        uploading
          ? "border-zinc-200 bg-zinc-50"
          : dragging
            ? "border-dashed border-zinc-700 bg-zinc-100"
            : "border-dashed border-zinc-300 bg-zinc-50 hover:border-zinc-400"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = ""; // so the same file can be chosen again
        }}
      />

      {uploading && (
        <div className="relative h-[320px]">
          <Water level={Math.max(0.06, progress / 100)} from={0} bubbles={phase !== "done"}>
            <div className="flex h-full flex-col items-center justify-center px-6 pb-14 text-center">
              <p className="text-7xl font-bold leading-none tracking-tight tabular-nums">
                {Math.round(progress)}
                <span className="ml-1 text-4xl font-semibold">%</span>
              </p>
              <p className="mt-4 text-base font-semibold">{PHASES[phase]}</p>
              <p className="mt-1 min-h-5 text-sm font-medium tabular-nums">{detail}</p>
            </div>
          </Water>
          <div
            role="progressbar"
            aria-label={PHASES[phase]}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            className="pointer-events-none absolute inset-0"
          />
          {phase !== "done" && (
            <button
              type="button"
              onClick={onCancel}
              className="absolute bottom-6 left-1/2 inline-flex h-10 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 active:scale-[0.97]"
            >
              <X className="h-4 w-4" /> Cancel upload
            </button>
          )}
        </div>
      )}

      {!uploading && !choosing && (
        <button
          type="button"
          onClick={browse}
          className="flex h-[320px] w-full flex-col items-center justify-center rounded-2xl p-4 text-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900"
        >
          <span className={`mb-4 rounded-2xl p-4 transition ${dragging ? "bg-zinc-200" : "bg-zinc-100"}`}>
            <Upload className="h-8 w-8 text-zinc-700" />
          </span>
          <span className="text-lg font-semibold text-zinc-900">
            {dragging ? "Drop photos to add them" : "Drop event photos here"}
          </span>
          <span className="mt-1 text-sm text-zinc-600">or click to browse files</span>
          <span className="mt-2 text-xs text-zinc-500">JPEG, PNG or HEIC, up to 20 MB each, {MAX_PHOTOS} at a time</span>
        </button>
      )}

      {choosing && (
        <div className="p-3 sm:p-4">
          <div className="max-h-[340px] overflow-y-auto rounded-2xl">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-8">
              {previews.map((src, index) => (
                <div key={src} className="group relative aspect-square overflow-hidden rounded-xl bg-zinc-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${index + 1}`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onRemove(index)}
                    aria-label={`Remove photo ${index + 1}`}
                    className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/80 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {count < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={browse}
                  aria-label="Add more photos"
                  className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 bg-white/70 text-zinc-600 transition hover:border-zinc-500 hover:bg-white"
                >
                  <Plus className="h-5 w-5" />
                  <span className="text-xs font-medium">Add</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-zinc-600">
              <span className="font-semibold text-zinc-950">{count} photo{count === 1 ? "" : "s"}</span> selected
              <button type="button" onClick={onClear} className="ml-3 py-2 font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline">
                Clear all
              </button>
            </p>
            <button
              type="button"
              onClick={onUpload}
              disabled={!canUpload}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 text-sm font-semibold text-white transition hover:bg-black active:scale-[0.98] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Upload and match
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
