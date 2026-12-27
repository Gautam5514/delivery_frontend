"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Camera, Check, ImageUp, Images, Mail, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";
import { MotionConfig, motion } from "framer-motion";
import { Brand, GoogleLogo, carryEmail } from "@/components/auth/AuthUI";
import GooglePlayButton from "@/components/ui/GooglePlayButton";
import { apiCall, setAuthSession } from "../utils/api";
import PhotoWall from "./PhotoWall";
import PrivacySheet from "./PrivacySheet";
import Viewfinder from "./Viewfinder";
import { prepareUpload } from "./selfie";

// Loaded after the page has appeared, but before the tap that needs it.
const loadGoogle = () => import("@/lib/googleSignIn");

const PRIMARY = "flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-zinc-900 px-5 text-[15px] font-semibold text-white transition hover:bg-black active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY = "flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl border border-zinc-300 bg-white px-4 text-[15px] font-semibold text-zinc-900 transition hover:border-zinc-400 hover:bg-zinc-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

const BAD_SELFIE = "We could not find a clear face in that selfie. Please take another one in good light, facing the camera.";

// The selfie is checked in the background. Wait briefly so a bad one can be
// retaken on the spot; when the server is busy, carry on and let it email the
// guest if there is a problem. Answers what to tell the guest, or "" when all is well.
async function selfieProblem(registrationId, hasLeft) {
  for (let attempt = 0; attempt < 10; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (hasLeft()) return "";
    let status, message;
    try {
      ({ status, message } = await apiCall(`/guests/registrations/${registrationId}`));
    } catch {
      return ""; // already registered; a failed check must not look like an error
    }
    if (status === "ready") return "";
    if (status === "no_face" || status === "failed") return message || BAD_SELFIE; // older servers send no message
  }
  return "";
}

function Alert({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {message}
    </p>
  );
}

function TextField({ id, label, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</label>
      <input
        id={id} required {...inputProps}
        className="h-13 w-full rounded-2xl border border-zinc-300 bg-white px-4 text-base text-zinc-900 outline-none transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/8 autofill:[-webkit-text-fill-color:#18181b]!"
      />
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <>
      <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.03em]">{title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">{children}</p>
    </>
  );
}

export default function RegisterFlow({ eventCode }) {
  const router = useRouter();
  const fileRef = useRef(null);
  const afterConsent = useRef(null);
  const leftRef = useRef(false);

  const [eventName, setEventName] = useState("");
  const [eventMissing, setEventMissing] = useState(!eventCode);
  const [guest, setGuest] = useState(null); // { name, email, getIdToken? }
  const [form, setForm] = useState({ name: "", email: "" });
  const [typing, setTyping] = useState(false);
  const [photo, setPhoto] = useState(null); // { blob, url, mirrored }
  const [cameraOpen, setCameraOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [busy, setBusy] = useState("");     // "" | "google" | "photo" | "submit" | "gallery"
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);   // the server's answer

  useEffect(() => {
    if (!eventCode) return;
    let left = false;
    apiCall(`/guests/events/${encodeURIComponent(eventCode)}`).then(
      ({ event }) => { if (!left) setEventName(event.name); },
      // Only a definite "no such event" stops the guest; a slow network must not.
      (err) => { if (!left) { if (err.status === 404) setEventMissing(true); else setEventName(eventCode); } }
    );
    loadGoogle().then((google) => google.prepareGoogleSignIn()).catch(() => {});
    return () => { left = true; };
  }, [eventCode]);

  useEffect(() => {
    leftRef.current = false;
    return () => { leftRef.current = true; };
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const continueWithGoogle = async () => {
    setBusy("google");
    setError("");
    try {
      const google = await loadGoogle().catch(() => {
        throw new Error("Could not reach Google. Check your connection and try again.");
      });
      const account = await google.getGoogleAccount();
      if (account) setGuest(account);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const continueWithEmail = (e) => {
    e.preventDefault();
    const typed = { name: form.name.trim(), email: form.email.trim() };
    if (!typed.name) return setError("Please enter your name.");
    setError("");
    setGuest(typed);
  };

  const changeGuest = () => {
    setError("");
    setCameraOpen(false);
    setGuest(null);
    setPhoto(null); // the next person agrees and is photographed for themselves
    setConsent(false);
  };

  /** Nothing touches the guest's face until they have agreed to the notice. */
  const withConsent = (action) => {
    setError("");
    if (consent) return action();
    afterConsent.current = action;
    setNoticeOpen(true);
  };

  const acceptNotice = () => {
    setConsent(true);
    setNoticeOpen(false);
    afterConsent.current?.();
    afterConsent.current = null;
  };

  const keepPhoto = (blob, mirrored) => {
    setCameraOpen(false);
    setError("");
    setPhoto({ blob, url: URL.createObjectURL(blob), mirrored });
  };

  const openCamera = () => withConsent(() => { setPhoto(null); setCameraOpen(true); });
  const chooseFile = () => withConsent(() => fileRef.current.click());

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    setBusy("photo");
    try {
      keepPhoto(await prepareUpload(file), false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const submit = async () => {
    setBusy("submit");
    setError("");
    try {
      const data = new FormData();
      data.append("name", guest.name);
      data.append("email", guest.email);
      data.append("eventId", eventCode);
      data.append("consentGiven", String(consent));
      if (guest.getIdToken) data.append("idToken", await guest.getIdToken());
      data.append("selfie", photo.blob, "selfie.jpg");
      const answer = await apiCall("/guests/register", { method: "POST", body: data });
      const problem = await selfieProblem(answer.registrationId, () => leftRef.current);
      if (leftRef.current) return;
      if (problem) {
        setPhoto(null);
        setError(problem);
        return;
      }
      setDone(answer);
    } catch (err) {
      if (err.status === 403) setGuest(null); // sign in with Google again; the selfie is kept
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const openGallery = async () => {
    if (!done.token) {
      carryEmail(done.guest.email);
      return router.push("/login");
    }
    setBusy("gallery");
    setError("");
    try {
      await setAuthSession(done.token, done.user);
      router.push("/gallery");
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  };

  const startOver = () => {
    setDone(null);
    setGuest(null);
    setForm({ name: "", email: "" });
    setTyping(false);
    setPhoto(null);
    setConsent(false);
    setError("");
  };

  const step = done ? 2 : guest ? 1 : 0;
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const whoStep = (
    <>
      <p className="text-[15px] font-medium text-zinc-500">Your photos from</p>
      <h1 className="mt-1 line-clamp-3 min-h-[1.08em] break-words text-[38px] font-semibold leading-[1.08] tracking-[-0.035em] lg:text-[52px]">
        {eventName}
      </h1>
      <p className="mt-3 text-pretty text-[15px] leading-relaxed text-zinc-600 lg:mt-5 lg:text-base">
        Take one selfie and we will find every photo you are in.
      </p>
      <div className="mt-6 space-y-3 lg:mt-9">
        <Alert message={error} />
        <button type="button" onClick={continueWithGoogle} disabled={Boolean(busy)} className={PRIMARY}>
          {busy === "google"
            ? <RefreshCw className="h-5 w-5 animate-spin" />
            : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white"><GoogleLogo /></span>}
          Continue with Google
        </button>
        {typing ? (
          <form onSubmit={continueWithEmail} className="space-y-4 pt-3">
            <TextField
              id="guest-name" label="Your name" type="text" autoComplete="name" autoFocus maxLength={100}
              value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <TextField
              id="guest-email" label="Email" type="email" autoComplete="email"
              value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <p className="text-[13px] leading-relaxed text-zinc-500">
              Check the spelling. We email a code to this address when you open your photos.
            </p>
            <button type="submit" disabled={Boolean(busy)} className={SECONDARY}>
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => { setError(""); setTyping(true); }} disabled={Boolean(busy)} className={SECONDARY}>
            <Mail className="h-5 w-5" /> Continue with email
          </button>
        )}
      </div>
      <p className="mt-5 text-center text-[13px] text-zinc-500">Use the same account later to see your photos.</p>
    </>
  );

  const selfieStep = guest && (
    <>
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em] lg:text-[34px]">Now, one selfie</h1>
      <div className="mt-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-semibold uppercase text-zinc-900">
          {guest.name[0]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{guest.name}</p>
          <p className="truncate text-[13px] text-zinc-500">{guest.email}</p>
        </div>
        <button
          type="button" onClick={changeGuest} disabled={Boolean(busy)}
          className="h-11 px-2 text-sm font-semibold text-zinc-900 underline-offset-4 hover:underline disabled:opacity-40"
        >
          Change
        </button>
      </div>

      <div className="mt-4">
        <Viewfinder
          photo={photo} cameraOpen={cameraOpen} checking={busy === "submit"}
          onCapture={(blob) => keepPhoto(blob, true)}
          onCameraFail={(message) => { setCameraOpen(false); setError(message); }}
          onCameraClose={() => setCameraOpen(false)}
        />
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" aria-label="Upload a photo" />

      <div className="mt-4 space-y-3">
        <Alert message={error} />
        {photo ? (
          <>
            <button type="button" onClick={submit} disabled={Boolean(busy)} className={PRIMARY}>
              {busy === "submit"
                ? <><RefreshCw className="h-5 w-5 animate-spin" /> Checking your selfie…</>
                : <>Get my photos <ArrowRight className="h-5 w-5" /></>}
            </button>
            <div className="flex gap-3">
              <button type="button" onClick={openCamera} disabled={Boolean(busy)} className={SECONDARY}>
                <RotateCcw className="h-4 w-4" /> Retake
              </button>
              <button type="button" onClick={chooseFile} disabled={Boolean(busy)} className={SECONDARY}>
                <ImageUp className="h-4 w-4" /> Upload
              </button>
            </div>
          </>
        ) : !cameraOpen && (
          <>
            <button type="button" onClick={openCamera} disabled={Boolean(busy)} className={PRIMARY}>
              <Camera className="h-5 w-5" /> Take a selfie
            </button>
            <button type="button" onClick={chooseFile} disabled={Boolean(busy)} className={SECONDARY}>
              <ImageUp className="h-4 w-4" /> {busy === "photo" ? "Opening photo…" : "Upload a photo"}
            </button>
          </>
        )}
        <button
          type="button" onClick={() => { afterConsent.current = null; setNoticeOpen(true); }}
          className="flex min-h-11 w-full items-center justify-center gap-2 text-center text-[13px] text-zinc-500 transition-colors hover:text-zinc-900"
        >
          <ShieldCheck className={`h-4 w-4 shrink-0 ${consent ? "text-emerald-600" : ""}`} />
          <span>{consent ? "You agreed to the privacy notice." : "Used only to find your photos, then deleted."} <u className="underline-offset-2">Read</u></span>
        </button>
      </div>
    </>
  );

  const successStep = done && (
    <>
      <div className="relative -mt-24 h-32 w-32 lg:mt-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.url} alt="" className={`h-full w-full rounded-[36px] border-[5px] border-white bg-zinc-200 object-cover shadow-xl shadow-zinc-900/15 ${photo.mirrored ? "scale-x-[-1]" : ""}`} />
        <motion.span
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.15 }}
          className="absolute -bottom-2 -right-2 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-amber-400 text-zinc-900"
        >
          <Check className="h-5 w-5" strokeWidth={3} />
        </motion.span>
      </div>
      <h1 className="mt-6 break-words text-[36px] font-semibold leading-[1.08] tracking-[-0.035em] lg:text-[46px]">
        You&apos;re in, {done.guest.name.split(" ")[0]}
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
        We will email you when your photos are ready. To see them any time, sign in with{" "}
        <span className="break-words font-semibold text-zinc-900">{done.guest.email}</span>
      </p>
      <div className="mt-7 space-y-3">
        <Alert message={error} />
        <button type="button" onClick={openGallery} disabled={Boolean(busy)} className={PRIMARY}>
          {busy ? <RefreshCw className="h-5 w-5 animate-spin" /> : <Images className="h-5 w-5" />} Open my gallery
        </button>
        <button type="button" onClick={startOver} disabled={Boolean(busy)} className={SECONDARY}>
          Register another guest
        </button>
        <GooglePlayButton light className="w-full" />
      </div>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* On phones the photos fill whatever the panel leaves free, so the buttons
          sit under the thumb. The selfie step needs the whole screen. */}
      <div className="flex min-h-dvh flex-col bg-white text-zinc-900 lg:grid lg:h-dvh lg:grid-cols-[1.1fr_1fr]">
        <div className={`relative min-h-[210px] flex-1 lg:m-3 lg:mr-0 lg:block ${step === 1 ? "hidden" : ""}`}>
          <PhotoWall className="absolute inset-0 lg:rounded-[36px]" />
          <Brand className="absolute left-4 top-4 rounded-2xl bg-white/90 py-1 pl-1 pr-4 shadow-sm backdrop-blur lg:left-6 lg:top-6" />
        </div>

        <main className={`relative flex flex-col bg-white px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:overflow-y-auto lg:px-10 lg:py-8 ${step === 1 ? "pt-6" : "-mt-8 rounded-t-[32px] pt-8 lg:mt-0 lg:rounded-none"}`}>
          <motion.div
            key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: "easeOut" }}
            className="mx-auto w-full max-w-[420px] lg:my-auto"
          >
            {eventMissing ? (
              <Notice title={eventCode ? "We could not find this event" : "Scan the event QR code"}>
                {eventCode
                  ? "The link may be old or incomplete. Please scan the QR code at the event again, or ask the host for a new link."
                  : "Open your phone camera and point it at the QR code shared by your host. It brings you back here."}
              </Notice>
            ) : [whoStep, selfieStep, successStep][step]}
          </motion.div>
        </main>
      </div>
      <PrivacySheet open={noticeOpen} accepted={consent} onAccept={acceptNotice} onClose={() => setNoticeOpen(false)} />
    </MotionConfig>
  );
}
