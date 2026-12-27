"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    CheckCircle, Loader2, X,
    ArrowLeft, Copy, Globe2, Users,
    Download, Image as ImageIcon, CreditCard,
    Paintbrush, ShieldCheck, Trash2, AlertTriangle, Zap,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { apiCall } from "@/app/utils/api";
import Link from "next/link";
import CustomQRCode from "@/components/ui/CustomQRCode";
import DeliveryStats from "@/components/admin/DeliveryStats";
import ProcessingCard from "@/components/events/ProcessingCard";
import UploadZone, { MAX_PHOTOS } from "@/components/events/UploadZone";
import { useToast } from "@/components/ui/ToastProvider";

const getDisplayWebsite = (value) =>
    String(value || "").trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");

const StatCard = ({ icon: Icon, label, value, accent }) => (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 backdrop-blur-xl">
        <div className="flex items-center justify-between">
            <div>
                <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
                <p className="mt-2 text-3xl font-semibold text-zinc-900">{value}</p>
            </div>
            <div className={`rounded-xl p-3 ${accent}`}>
                <Icon className="h-5 w-5" />
            </div>
        </div>
    </div>
);

export default function EventDetailsPage() {
    const toast = useToast();
    const params = useParams();
    const router = useRouter();
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);

    // Upload state
    const [photos, setPhotos] = useState([]);
    const [previews, setPreviews] = useState([]);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadPhase, setUploadPhase] = useState("idle"); // "idle" | "compressing" | "uploading" | "done"
    const [uploadPhaseDetail, setUploadPhaseDetail] = useState("");
    const [status, setStatus] = useState({ type: "", message: "" });
    const abortControllerRef = useRef(null);

    // Stats
    // Raised to ask the Delivery Stats card for a background refresh.
    const [statsSignal, setStatsSignal] = useState(0);
    const refreshStats = useCallback(() => setStatsSignal((n) => n + 1), []);
    const [billing, setBilling] = useState({ subscription: null, usage: null });
    const [retryingMatch, setRetryingMatch] = useState(false);
    const [isQrBrandingOpen, setIsQrBrandingOpen] = useState(false);
    const [qrWebsiteLabel, setQrWebsiteLabel] = useState("");
    const [isQrLogoOpen,    setIsQrLogoOpen]    = useState(false);
    const [qrLogoSrc,       setQrLogoSrc]       = useState(null);
    const [qrLogoDragging,  setQrLogoDragging]  = useState(false);
    const logoInputRef = useRef(null);

    // `quiet` refreshes the page as it stands, without the loading screen.
    const fetchEventData = useCallback(async ({ quiet = false } = {}) => {
        try {
            if (!quiet) setLoading(true);
            const [data, billingData] = await Promise.all([
                apiCall(`/admin/events/${params.id}`),
                apiCall("/billing/status"),
            ]);
            if (data.success) {
                setEvent(data.event);
            } else {
                router.push("/admin/events");
            }
            setBilling({
                subscription: billingData.subscription,
                usage: billingData.usage,
            });
        } catch (err) {
            console.error(err);
            if (quiet) return;
            toast.error("Event details could not be loaded.");
            router.push("/admin/events");
        } finally {
            setLoading(false);
        }
    }, [params.id, router, toast]);

    useEffect(() => {
        fetchEventData();
    }, [fetchEventData]);

    // Silent background refresh — no loading spinner, no redirect on error.
    // Runs every 5 s while photos are still in the processing queue so the
    // progress card moves on and disappears automatically once
    // the job runner finishes, and stats/match count stay up-to-date.
    const refreshEventSilently = useCallback(async () => {
        try {
            const data = await apiCall(`/admin/events/${params.id}`);
            if (!data.success) return;
            setEvent(data.event);
            if (data.event.pendingProcessing === 0) {
                // Processing just finished — refresh stats so match count updates
                refreshStats();
            }
        } catch {
            // Swallow — this is a background poll, not a user-triggered action
        }
    }, [params.id, refreshStats]);

    useEffect(() => {
        if (!event?.pendingProcessing || event.pendingProcessing === 0) return;
        const id = setInterval(() => {
            if (document.visibilityState === "visible") refreshEventSilently();
        }, 5_000);
        return () => clearInterval(id);
    }, [event?.pendingProcessing, refreshEventSilently]);

    useEffect(() => {
        return () => previews.forEach(url => URL.revokeObjectURL(url));
    }, [previews]);

    // ── Image compression ─────────────────────────────────────────────────────
    // createImageBitmap works directly from a File object — no URL, no
    // cross-origin check, no tainted-canvas risk.
    const compressImage = async (file) => {
        let bitmap;
        try {
            bitmap = await createImageBitmap(file);
            const MAX_DIM = 2560; // people at the back of a group need the detail
            const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
            const w = Math.round(bitmap.width * scale);
            const h = Math.round(bitmap.height * scale);
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
            const result = await new Promise((resolve) =>
                canvas.toBlob(
                    (blob) => resolve(blob ? new File([blob], file.name, { type: "image/jpeg" }) : file),
                    "image/jpeg",
                    0.85
                )
            );
            canvas.width = canvas.height = 0; // iOS frees canvas memory late otherwise
            return result;
        } catch {
            return file;
        } finally {
            bitmap?.close();
        }
    };

    // ── File validation & selection ───────────────────────────────────────────
    const validateAndAddFiles = useCallback((fileList) => {
        const incoming = Array.from(fileList || []);
        if (!incoming.length) return;

        const imageFiles = incoming.filter(f => f.type.startsWith("image/"));
        const nonImages = incoming.length - imageFiles.length;
        if (nonImages > 0) {
            toast.warning(`${nonImages} non-image file${nonImages > 1 ? "s" : ""} skipped.`);
        }
        if (!imageFiles.length) return;

        // 20 MB client-side guard — the backend compresses before checking its 5 MB
        // limit, so only truly huge originals need to be rejected here.
        const MAX_RAW_SIZE = 20 * 1024 * 1024;
        const valid    = imageFiles.filter(f => f.size <= MAX_RAW_SIZE);
        const oversized = imageFiles.filter(f => f.size >  MAX_RAW_SIZE);
        if (oversized.length) {
            toast.warning(`${oversized.length} file${oversized.length > 1 ? "s" : ""} over 20 MB skipped.`);
        }
        if (!valid.length) return;

        setPhotos(prev => {
            const combined = [...prev, ...valid];
            if (combined.length > MAX_PHOTOS) {
                const dropped = combined.length - MAX_PHOTOS;
                toast.warning(`Selection capped at ${MAX_PHOTOS} photos. ${dropped} file${dropped > 1 ? "s" : ""} not added.`);
            }
            return combined.slice(0, MAX_PHOTOS);
        });
        setPreviews(prev => {
            const newUrls = valid.slice(0, MAX_PHOTOS - prev.length).map(f => URL.createObjectURL(f));
            return [...prev, ...newUrls];
        });
        setStatus({ type: "", message: "" });
    }, [toast]);

    const removePhoto = (idx) => {
        URL.revokeObjectURL(previews[idx]);
        setPhotos(prev => prev.filter((_, i) => i !== idx));
        setPreviews(prev => prev.filter((_, i) => i !== idx));
    };

    const clearSelection = () => {
        previews.forEach(url => URL.revokeObjectURL(url));
        setPhotos([]);
        setPreviews([]);
    };

    // ── Re-trigger matching manually ──────────────────────────────────────────
    // Useful when photos processed successfully but matching was never run,
    // or when a new guest registers after photos were already matched.
    const retryMatching = async () => {
        if (!event || retryingMatch) return;
        setRetryingMatch(true);
        try {
            const result = await apiCall("/admin/start-matching", {
                method: "POST",
                body: JSON.stringify({ eventId: event.code }),
            });
            toast.success(result.message);
            refreshStats();
            refreshEventSilently();
        } catch (err) {
            if (err.status === 409) toast.warning(err.message); // already running
            else toast.error(err.message || "Matching failed. Please try again.");
        } finally {
            setRetryingMatch(false);
        }
    };

    // ── Upload with XHR progress + abort support ──────────────────────────────
    // Routes through the Next.js proxy (/api/proxy) so the HttpOnly auth cookie
    // is sent automatically — no manual Authorization header needed.
    const uploadWithProgress = (formData, onProgress, signal) =>
        new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            if (signal) {
                if (signal.aborted) { reject(new Error("Upload cancelled")); return; }
                signal.addEventListener("abort", () => xhr.abort(), { once: true });
            }

            xhr.upload.addEventListener("progress", (e) => {
                if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
            });
            xhr.addEventListener("load", () => {
                try {
                    const data = JSON.parse(xhr.responseText);
                    if (xhr.status >= 200 && xhr.status < 300) resolve(data);
                    else reject(new Error(data?.error || `Upload failed (${xhr.status})`));
                } catch {
                    reject(new Error(`Upload failed (${xhr.status})`));
                }
            });
            xhr.addEventListener("error", () => reject(new Error("Network error — check your connection and try again")));
            xhr.addEventListener("abort", () => reject(new Error("Upload cancelled")));
            xhr.open("POST", "/api/proxy/admin/upload-photos");
            xhr.send(formData);
        });

    const cancelUpload = () => {
        abortControllerRef.current?.abort();
    };

    // ── Main upload handler ───────────────────────────────────────────────────
    // Two phases:
    //   1. Compress — resize each photo to 2560 px max (3 at a time, 0–30%)
    //   2. Upload   — send in batches so progress stays smooth (30–100%). If one
    //                 fails, photos already accepted leave the selection, so
    //                 pressing Upload again sends only the rest.
    const handleUpload = async () => {
        if (!photos.length || !event) return;

        const controller = new AbortController();
        abortControllerRef.current = controller;
        const { signal } = controller;

        setUploadProgress(0);
        let totalUploaded = 0;

        try {
            // ── Phase 1: Compress ──────────────────────────────────────────
            setUploadPhase("compressing");
            const COMPRESS_CONCURRENCY = 3; // each photo needs about 70 MB while it is resized
            const total = photos.length;
            const compressed = new Array(total);

            for (let i = 0; i < total; i += COMPRESS_CONCURRENCY) {
                if (signal.aborted) throw new Error("Upload cancelled");
                const slice = photos.slice(i, Math.min(i + COMPRESS_CONCURRENCY, total));
                const done  = await Promise.all(slice.map(compressImage));
                done.forEach((f, j) => { compressed[i + j] = f; });
                const doneSoFar = Math.min(i + COMPRESS_CONCURRENCY, total);
                setUploadPhaseDetail(`${doneSoFar} of ${total}`);
                setUploadProgress(Math.round((doneSoFar / total) * 30));
            }

            // ── Phase 2: Batch upload ──────────────────────────────────────
            setUploadPhase("uploading");
            const BATCH_SIZE = 12; // larger photos, so fewer per request
            const batches = [];
            for (let i = 0; i < compressed.length; i += BATCH_SIZE) {
                batches.push(compressed.slice(i, i + BATCH_SIZE));
            }

            for (let bi = 0; bi < batches.length; bi++) {
                if (signal.aborted) throw new Error("Upload cancelled");

                const batch      = batches[bi];
                const batchStart = 30 + Math.round((bi       / batches.length) * 70);
                const batchEnd   = 30 + Math.round(((bi + 1) / batches.length) * 70);
                setUploadPhaseDetail(totalUploaded ? `${totalUploaded} of ${total} sent` : `${total} photo${total === 1 ? "" : "s"}`);

                const formData = new FormData();
                batch.forEach(photo => formData.append("photos", photo));
                formData.append("eventId", event.code);

                await uploadWithProgress(
                    formData,
                    (xhrPct) => {
                        const pct = batchStart + Math.round(xhrPct * (batchEnd - batchStart) / 100);
                        setUploadProgress(pct);
                    },
                    signal,
                );

                totalUploaded += batch.length;
            }

            setUploadProgress(100);
            setUploadPhase("done");
            setUploadPhaseDetail("");
            await new Promise((resolve) => setTimeout(resolve, 1600)); // let the water reach the top
            const msg = `${totalUploaded} photo${totalUploaded === 1 ? "" : "s"} uploaded. We are finding faces now and will email guests when their photos are ready.`;
            setStatus({ type: "success", message: msg });
            toast.success(msg);

            clearSelection();
            refreshStats();
            fetchEventData({ quiet: true });
        } catch (err) {
            const sent = totalUploaded
                ? ` ${totalUploaded} of ${photos.length} photos were uploaded. Press Upload to send the rest.`
                : "";
            if (totalUploaded) {
                previews.slice(0, totalUploaded).forEach((url) => URL.revokeObjectURL(url));
                setPhotos((prev) => prev.slice(totalUploaded));
                setPreviews((prev) => prev.slice(totalUploaded));
                fetchEventData({ quiet: true });
            }
            if (err.message === "Upload cancelled") {
                toast.info(`Upload cancelled.${sent}`);
                setStatus({ type: "", message: "" });
            } else {
                const problem = `${err.message || "Upload failed."}${sent}`;
                setStatus({ type: "error", message: problem });
                toast.error(problem);
            }
        } finally {
            setUploadPhase("idle");
            setUploadProgress(0);
            setUploadPhaseDetail("");
            abortControllerRef.current = null;
        }
    };

    // ── Grid column helper ────────────────────────────────────────────────────
    const getGridCols = (n) => {
        if (n <= 2)  return "grid-cols-2";
        if (n <= 6)  return "grid-cols-3";
        if (n <= 12) return "grid-cols-4";
        if (n <= 25) return "grid-cols-5";
        if (n <= 60) return "grid-cols-6";
        return "grid-cols-8";
    };

    const registrationLink = useMemo(() => {
        if (!event) return "";
        if (typeof window === "undefined") return `/register?eventId=${encodeURIComponent(event.code)}`;
        return `${window.location.origin}/register?eventId=${encodeURIComponent(event.code)}`;
    }, [event]);

    const remainingUploads    = billing.usage?.remainingUploads || 0;
    const uploadLimit         = billing.subscription?.uploadLimit || 0;
    const uploadUsagePercent  = billing.subscription && billing.usage
        ? Math.round((billing.usage.usedUploads / Math.max(1, uploadLimit)) * 100)
        : 0;
    const quotaInsufficient   = billing.subscription && photos.length > 0 && photos.length > remainingUploads;

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(registrationLink);
            setStatus({ type: "success", message: "Link copied to clipboard!" });
            toast.success("Registration link copied.");
            setTimeout(() => setStatus({ type: "", message: "" }), 3000);
        } catch {
            toast.error("Could not copy registration link.");
        }
    };

    const readLogoFile = (file) => {
        if (!file || !file.type.startsWith("image/")) {
            toast.error("Please select a valid image file (PNG, JPG, SVG).");
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast.error("Logo must be under 2 MB.");
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => setQrLogoSrc(e.target.result);
        reader.readAsDataURL(file);
    };

    const handleLogoFileChange = (e) => {
        readLogoFile(e.target.files?.[0]);
        e.target.value = "";
    };

    const removeLogo = () => {
        setQrLogoSrc(null);
        if (logoInputRef.current) logoInputRef.current.value = "";
    };

    const handleLogoDrop = (e) => {
        e.preventDefault();
        setQrLogoDragging(false);
        readLogoFile(e.dataTransfer.files?.[0]);
    };

    const downloadQrCode = async () => {
        if (!event) return;

        const qrElement = document.getElementById("event-detail-qr");
        if (!qrElement) return;

        const displayWebsite = getDisplayWebsite(qrWebsiteLabel);
        const serializer = new XMLSerializer();
        const svgBlob = new Blob([serializer.serializeToString(qrElement)], {
            type: "image/svg+xml;charset=utf-8",
        });
        const svgUrl = URL.createObjectURL(svgBlob);
        const image = new Image();

        image.onload = () => {
            const canvas = document.createElement("canvas");
            const width  = 1240;
            const height = displayWebsite ? 1560 : 1460;
            const qrSize = 860;
            const context = canvas.getContext("2d");
            canvas.width  = width;
            canvas.height = height;

            context.fillStyle = "#f4f4f5";
            context.fillRect(0, 0, width, height);

            context.fillStyle = "#ffffff";
            context.beginPath();
            context.roundRect(70, 70, width - 140, height - 140, 56);
            context.fill();

            context.fillStyle = "#18181b";
            context.font = "800 64px Arial";
            context.textAlign = "center";
            context.fillText(event.name, width / 2, 190);

            context.fillStyle = "#71717a";
            context.font = "600 34px Arial";
            context.fillText("Scan to register for this event", width / 2, 250);

            context.fillStyle = "#ffffff";
            context.beginPath();
            context.roundRect((width - 940) / 2, 320, 940, 940, 44);
            context.fill();
            context.drawImage(image, (width - qrSize) / 2, 360, qrSize, qrSize);

            context.fillStyle = "#18181b";
            context.font = "800 42px Arial";
            context.fillText(event.code, width / 2, 1330);

            if (displayWebsite) {
                context.fillStyle = "#3f3f46";
                context.font = "800 44px Arial";
                context.fillText(displayWebsite, width / 2, 1410);
            }

            const link = document.createElement("a");
            link.href = canvas.toDataURL("image/png");
            link.download = `${event.code.toLowerCase()}-qr.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(svgUrl);
            setStatus({ type: "success", message: "Custom QR code downloaded." });
            toast.success("Custom QR code downloaded.");
            setTimeout(() => setStatus({ type: "", message: "" }), 3000);
        };

        image.onerror = () => {
            URL.revokeObjectURL(svgUrl);
            setStatus({ type: "error", message: "QR code download failed." });
            toast.error("QR code download failed.");
            setTimeout(() => setStatus({ type: "", message: "" }), 3000);
        };

        image.src = svgUrl;
    };

    if (loading) {
        return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-zinc-700" /></div>;
    }

    if (!event) return null;

    return (
        <div className="space-y-8">
            <div className="flex items-center gap-4">
                <Link href="/admin/events" className="rounded-full bg-zinc-100 p-2 transition hover:bg-zinc-200 flex-shrink-0">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
                <div className="min-w-0">
                    <h1 className="text-3xl font-semibold tracking-tight truncate">{event.name}</h1>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500">
                        <span className="font-mono text-zinc-700">{event.code}</span>
                        <span className="hidden sm:inline">•</span>
                        <span>Created {new Date(event.createdAt).toLocaleDateString()}</span>
                    </p>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Left Col: Upload & Stats */}
                <div className="space-y-6 lg:col-span-8">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <StatCard icon={Users}       label="Total Guests"  value={event.guests?.length || 0}  accent="bg-zinc-100 text-zinc-700" />
                        <StatCard icon={ImageIcon}   label="Total Photos"  value={event.photoCount  || 0}     accent="bg-zinc-100 text-zinc-700" />
                        <StatCard icon={CheckCircle} label="Total Matches" value={event.matchCount  || 0}     accent="bg-zinc-100 text-zinc-700" />
                    </div>

                    <ProcessingCard
                        waiting={event.pendingProcessing || 0}
                        total={(event.photoCount || 0) - (event.failedPhotos || 0)}
                    />

                    {event.failedPhotos > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            <div className="flex items-start gap-2 flex-1">
                                <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                <span>
                                    <strong>{event.failedPhotos} photo{event.failedPhotos === 1 ? "" : "s"} failed to process</strong> — face detection timed out before they could be analysed. Re-upload them and they will be replaced automatically.
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="rounded-xl border border-zinc-200 bg-white p-5 backdrop-blur-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-semibold">Upload Event Photos</h2>
                            <div className="flex items-center gap-2">
                                {/* Manual re-trigger — useful when a new guest registers after photos
                                    were already matched, or to recover from a partial failure */}
                                {event.photoCount > 0 && !event.pendingProcessing && (
                                    <button
                                        type="button"
                                        onClick={retryMatching}
                                        disabled={retryingMatch}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60"
                                        title="Re-run face matching for all processed photos"
                                    >
                                        {retryingMatch
                                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            : <Zap className="h-3.5 w-3.5" />
                                        }
                                        {retryingMatch ? "Matching…" : "Retry Matching"}
                                    </button>
                                )}
                                <span className="hidden sm:inline text-xs text-zinc-500">Auto face-match with guests</span>
                            </div>
                        </div>

                        {/* Billing / quota strip */}
                        <div className={`mb-4 rounded-2xl border p-4 text-sm ${
                            billing.subscription
                                ? "border-zinc-200 bg-zinc-50 text-zinc-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}>
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3">
                                    <div className={`rounded-xl p-2 ${billing.subscription ? "bg-white text-zinc-700" : "bg-amber-100 text-amber-700"}`}>
                                        {billing.subscription ? <ShieldCheck className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                                    </div>
                                    <div>
                                        <p className="font-medium">
                                            {billing.subscription
                                                ? `${billing.subscription.plan?.name} plan active`
                                                : "No active billing plan"}
                                        </p>
                                        <p className="mt-1">
                                            {billing.subscription
                                                ? `${billing.usage?.usedUploads || 0} of ${uploadLimit} uploads used. ${remainingUploads} remaining this cycle.`
                                                : "Uploads are blocked until this admin account activates a billing plan."}
                                        </p>
                                    </div>
                                </div>
                                <Link href="/admin/billing" className="whitespace-nowrap rounded border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100">
                                    Manage Billing
                                </Link>
                            </div>
                            {billing.subscription && (
                                <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10">
                                    <div
                                        className="h-full rounded-full bg-zinc-900 transition-all"
                                        style={{ width: `${Math.min(100, Math.max(0, uploadUsagePercent))}%` }}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Quota warning */}
                        {quotaInsufficient && (
                            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                                You selected {photos.length} photos but only {remainingUploads} upload{remainingUploads === 1 ? "" : "s"} remain this cycle. Remove some photos or{" "}
                                <Link href="/admin/billing" className="underline font-semibold">upgrade your plan</Link>.
                            </div>
                        )}

                        <UploadZone
                            previews={previews}
                            progress={uploadProgress}
                            phase={uploadPhase}
                            detail={uploadPhaseDetail}
                            canUpload={Boolean(billing.subscription) && !quotaInsufficient}
                            onFiles={validateAndAddFiles}
                            onRemove={removePhoto}
                            onClear={clearSelection}
                            onUpload={handleUpload}
                            onCancel={cancelUpload}
                        />

                        {status.message && (
                            <AnimatePresence mode="wait">
                                <motion.div
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 8 }}
                                    className={`mt-4 rounded-2xl border p-4 text-sm ${
                                        status.type === "success"
                                            ? "border-zinc-300 bg-zinc-50 text-zinc-700"
                                            : status.type === "error"
                                            ? "border-red-300 bg-red-50 text-red-700"
                                            : "border-zinc-300 bg-zinc-50 text-zinc-700"
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        {status.type === "success"
                                            ? <CheckCircle className="h-4 w-4" />
                                            : <Loader2 className={`h-4 w-4 ${status.type === "info" ? "animate-spin" : ""}`} />
                                        }
                                        <span>{status.message}</span>
                                    </div>
                                </motion.div>
                            </AnimatePresence>
                        )}
                    </div>

                    <div className="rounded-xl border border-zinc-200 bg-white p-5 backdrop-blur-xl">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-lg font-semibold">Registered Guests</h2>
                                <p className="mt-1 text-sm text-zinc-500">
                                    View, search, and filter all guests on a dedicated page.
                                </p>
                            </div>
                            <Link
                                href={`/admin/events/${event._id}/guests`}
                                className="inline-flex items-center justify-center gap-2 rounded border border-zinc-900 bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
                            >
                                <Users className="h-4 w-4" />
                                Open Guest List
                            </Link>
                        </div>

                        <div className="mt-5 grid gap-3 sm:grid-cols-3">
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                                <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">Total</p>
                                <p className="mt-2 text-2xl font-semibold text-zinc-950">{event.guests?.length || 0}</p>
                            </div>
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                                <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">With Selfie</p>
                                <p className="mt-2 text-2xl font-semibold text-zinc-950">
                                    {event.guests?.filter((guest) => guest.selfieUrl).length || 0}
                                </p>
                            </div>
                            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                                <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">Without Selfie</p>
                                <p className="mt-2 text-2xl font-semibold text-zinc-950">
                                    {event.guests?.filter((guest) => !guest.selfieUrl).length || 0}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Col: QR & Download Stats */}
                <div className="space-y-6 lg:col-span-4">

                    {/* ── QR Card ─────────────────────────────────────────── */}
                    <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">

                        <div className="border-b border-zinc-100 px-5 py-4">
                            <div>
                                <h2 className="whitespace-nowrap text-base font-bold text-zinc-900">Guest Registration QR</h2>
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => { setIsQrLogoOpen(false); setIsQrBrandingOpen((v) => !v); }}
                                        type="button"
                                        className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition ${
                                            isQrBrandingOpen
                                                ? "border-zinc-900 bg-zinc-900 text-white"
                                                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                                        }`}
                                    >
                                        <Globe2 className="h-4 w-4" />
                                        Website
                                    </button>
                                    <button
                                        onClick={() => { setIsQrBrandingOpen(false); setIsQrLogoOpen((v) => !v); }}
                                        type="button"
                                        className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition ${
                                            isQrLogoOpen
                                                ? "border-zinc-900 bg-zinc-900 text-white"
                                                : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
                                        }`}
                                    >
                                        <Paintbrush className="h-4 w-4" />
                                        Logo
                                        {qrLogoSrc && (
                                            <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="bg-zinc-950 px-6 py-7">
                            <div className="mx-auto w-full max-w-[280px] overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/40">
                                <div className="border-b border-zinc-100 px-4 py-3 text-center">
                                    <p className="truncate text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">
                                        {event.name}
                                    </p>
                                </div>
                                <div className="flex items-center justify-center px-6 py-5">
                                    <CustomQRCode
                                        id="event-detail-qr"
                                        value={registrationLink}
                                        size={220}
                                        fgColor="#18181b"
                                        bgColor="#ffffff"
                                        logoSrc={qrLogoSrc}
                                    />
                                </div>
                                <div className="border-t border-zinc-100 px-4 py-3 text-center">
                                    {getDisplayWebsite(qrWebsiteLabel) ? (
                                        <>
                                            <p className="text-[11px] font-semibold tracking-widest text-zinc-900 uppercase">
                                                {getDisplayWebsite(qrWebsiteLabel)}
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-zinc-400">Scan to get your photos</p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="font-mono text-xs font-bold tracking-widest text-zinc-900">{event.code}</p>
                                            <p className="mt-0.5 text-[10px] text-zinc-400">Scan to get your photos</p>
                                        </>
                                    )}
                                </div>
                            </div>

                            {(qrLogoSrc || getDisplayWebsite(qrWebsiteLabel)) && (
                                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                    {qrLogoSrc && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/70">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={qrLogoSrc} alt="" className="h-3.5 w-3.5 rounded-[3px] object-contain" />
                                            Logo applied
                                            <button onClick={removeLogo} className="ml-0.5 text-white/40 hover:text-red-400 transition">
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    )}
                                    {getDisplayWebsite(qrWebsiteLabel) && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/70">
                                            <Globe2 className="h-3 w-3" />
                                            {getDisplayWebsite(qrWebsiteLabel)}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="px-5">
                            <AnimatePresence>
                                {isQrBrandingOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        exit={{ opacity: 0, height: 0 }}
                                        transition={{ duration: 0.2 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="border-b border-zinc-100 py-4">
                                            <label className="mb-2 block text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                                                Website label
                                            </label>
                                            <input
                                                type="text"
                                                placeholder="e.g. myphotography.com"
                                                value={qrWebsiteLabel}
                                                onChange={(e) => setQrWebsiteLabel(e.target.value)}
                                                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:ring-4 focus:ring-zinc-100"
                                            />
                                            <p className="mt-1.5 text-[11px] text-zinc-400">
                                                Replaces the event code below the QR in the downloaded card.
                                            </p>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <AnimatePresence>
                                {isQrLogoOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        exit={{ opacity: 0, height: 0 }}
                                        transition={{ duration: 0.2 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="border-b border-zinc-100 py-4">
                                            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                                                Brand logo
                                            </p>

                                            {qrLogoSrc ? (
                                                <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img src={qrLogoSrc} alt="Brand logo" className="h-full w-full object-contain p-1.5" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-sm font-semibold text-zinc-800">Logo active</p>
                                                        <p className="text-[11px] text-zinc-400">Centred on QR preview &amp; download</p>
                                                        <div className="mt-2 flex gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => logoInputRef.current?.click()}
                                                                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100"
                                                            >
                                                                Replace
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={removeLogo}
                                                                className="flex items-center gap-1 rounded-lg border border-red-100 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-500 transition hover:bg-red-100"
                                                            >
                                                                <Trash2 className="h-3 w-3" />
                                                                Remove
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div
                                                    onDragOver={(e) => { e.preventDefault(); setQrLogoDragging(true); }}
                                                    onDragLeave={() => setQrLogoDragging(false)}
                                                    onDrop={handleLogoDrop}
                                                    onClick={() => logoInputRef.current?.click()}
                                                    className={`flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed py-6 text-center transition ${
                                                        qrLogoDragging
                                                            ? "border-zinc-900 bg-zinc-50"
                                                            : "border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50"
                                                    }`}
                                                >
                                                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100">
                                                        <Paintbrush className="h-4 w-4 text-zinc-500" />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs font-semibold text-zinc-700">Drop logo or click to browse</p>
                                                        <p className="mt-0.5 text-[10px] text-zinc-400">PNG · JPG · SVG · max 2 MB</p>
                                                    </div>
                                                </div>
                                            )}

                                            <p className="mt-2 text-[10px] leading-4 text-zinc-400">
                                                Stored in your browser only — never uploaded to our servers.
                                            </p>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFileChange} />

                        <div className="grid grid-cols-2 divide-x divide-zinc-100 border-t border-zinc-100">
                            <button
                                onClick={copyLink}
                                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
                            >
                                <Copy className="h-4 w-4" />
                                Copy Link
                            </button>
                            <button
                                onClick={downloadQrCode}
                                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
                            >
                                <Download className="h-4 w-4" />
                                Download QR
                            </button>
                        </div>
                    </div>

                    <DeliveryStats key={event.code} eventCode={event.code} refreshSignal={statsSignal} />
                </div>

            </div>
        </div>
    );
}
