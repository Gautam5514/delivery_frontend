"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { superadminApiCall } from "../../app/utils/api";

const REFRESH_MS = 5 * 60_000;
// Rounded down, so that 9.96 does not read as 10.
const inGB = (bytes) => (Math.floor(bytes / 1e8) / 10).toFixed(1);

/** How full the photo storage is; a red warning once it is close to costing money. */
export default function StorageNotice() {
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    const load = () => superadminApiCall("/superadmin/storage").then(setUsage).catch(() => {});
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (!usage) return null;
  const used = inGB(usage.usedBytes), free = usage.freeBytes / 1e9;
  if (!usage.warn) {
    return <p className="mb-6 text-sm text-zinc-500">Photo storage: {used} GB of {free} GB free storage used</p>;
  }
  const over = usage.usedBytes >= usage.freeBytes;
  return (
    <div role="alert" className="mb-6 flex items-start gap-3 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-900">
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" aria-hidden="true" />
      <div>
        <p className="font-semibold">{used} GB of photo storage is used</p>
        <p className="mt-1 text-sm leading-6">
          {over
            ? `The free ${free} GB are used up. Cloudflare now charges for the storage above that.`
            : `Only ${free} GB are free. Above that, Cloudflare charges for storage.`}
        </p>
      </div>
    </div>
  );
}
