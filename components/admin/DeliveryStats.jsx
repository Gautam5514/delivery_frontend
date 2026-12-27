"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { apiCall } from "@/app/utils/api";
import { useToast } from "@/components/ui/ToastProvider";

const POLL_MS = 30_000;
const FIELDS = [
    "allTimeDownloads",
    "todayDownloads",
    "downloadedPhotos",
    "totalPhotos",
    "uniqueGuestsDownloaded",
    "downloadCoveragePercent",
];

const pickStats = (data) =>
    Object.fromEntries(FIELDS.map((field) => [field, data[field] ?? 0]));

const isSame = (a, b) => Boolean(a) && FIELDS.every((field) => a[field] === b[field]);

// Memoised, so a refresh re-renders only the rows whose number changed.
const StatRow = memo(function StatRow({ label, value }) {
    return (
        <div className="flex justify-between items-center text-sm border-b border-zinc-100 py-3">
            <span className="text-zinc-500">{label}</span>
            <span className="font-semibold tabular-nums text-zinc-900">{value}</span>
        </div>
    );
});

/**
 * Keeps its own data, so refreshing it never re-renders the event page.
 * The placeholder shows only until the first answer arrives. After that the
 * last known numbers stay on screen while new ones load in the background.
 * Raise `refreshSignal` to ask for a background refresh.
 */
function DeliveryStats({ eventCode, refreshSignal = 0 }) {
    const toast = useToast();
    const [stats, setStats] = useState(null);
    const [failed, setFailed] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const latestRequest = useRef(0);

    // Resolves to true when the stats were loaded, false when the call failed.
    const load = useCallback(() => {
        const request = ++latestRequest.current;
        // A slower, older answer must not overwrite a newer one.
        const isLatest = () => request === latestRequest.current;
        return apiCall(`/admin/download-stats?eventId=${encodeURIComponent(eventCode)}`).then(
            (data) => {
                if (isLatest()) {
                    const next = pickStats(data);
                    setStats((current) => (isSame(current, next) ? current : next));
                    setFailed(false);
                }
                return true;
            },
            (err) => {
                console.error("Download stats fetch failed:", err);
                if (isLatest()) setFailed(true);
                return false;
            }
        );
    }, [eventCode]);

    useEffect(() => {
        load();
    }, [load, refreshSignal]);

    useEffect(() => {
        const refreshIfVisible = () => {
            if (document.visibilityState === "visible") load();
        };
        const id = setInterval(refreshIfVisible, POLL_MS);
        document.addEventListener("visibilitychange", refreshIfVisible);
        return () => {
            clearInterval(id);
            document.removeEventListener("visibilitychange", refreshIfVisible);
        };
    }, [load]);

    const refreshManually = async () => {
        if (refreshing) return;
        setRefreshing(true);
        const ok = await load();
        setRefreshing(false);
        if (!ok) toast.warning("Delivery stats could not be refreshed.");
    };

    return (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 backdrop-blur-xl space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                    <Download className="h-5 w-5 text-zinc-700" />
                    Delivery Stats
                </h2>
                <button
                    type="button"
                    onClick={refreshManually}
                    aria-busy={refreshing}
                    title="Refresh stats"
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            {stats ? (
                <div className="space-y-0">
                    <StatRow label="Total Downloads" value={stats.allTimeDownloads} />
                    <StatRow label="Today" value={stats.todayDownloads} />
                    <StatRow label="Photos Delivered" value={`${stats.downloadedPhotos}/${stats.totalPhotos}`} />
                    <StatRow label="Unique Guests" value={stats.uniqueGuestsDownloaded} />
                    <div className="pt-3">
                        <div className="flex justify-between text-xs text-zinc-500 mb-1.5">
                            <span>Delivery Coverage</span>
                            <span className="font-semibold tabular-nums text-zinc-700">{stats.downloadCoveragePercent}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-zinc-800 transition-all duration-500"
                                style={{ width: `${stats.downloadCoveragePercent}%` }}
                            />
                        </div>
                    </div>
                </div>
            ) : failed ? (
                <p className="py-3 text-sm text-zinc-500">
                    Stats could not be loaded. Press Refresh to try again.
                </p>
            ) : (
                <div className="space-y-3 animate-pulse">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex justify-between items-center py-1">
                            <div className="h-3 w-28 rounded bg-zinc-100" />
                            <div className="h-3 w-10 rounded bg-zinc-100" />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default memo(DeliveryStats);
