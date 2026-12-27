"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { motion } from "framer-motion";
import { createSteady, judgeFrame } from "./frameQuality";
import { cameraError, captureSharpest, createOvalReader, openCamera } from "./selfie";

const HINTS = {
  dark: "It is a little dark. Turn towards a light.",
  bright: "Too much light. Step out of the glare.",
  moving: "Hold still for a moment.",
};
const CHECK_EVERY_MS = 250;
const START_LIMIT_MS = 10000;
const CAMERA_STOPPED = "The camera stopped. Please open it again, or upload a photo instead.";

/** Darkens everything outside a face-shaped oval. */
function FaceGuide({ live }) {
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {live && <path fillRule="evenodd" fill="rgba(5,7,10,0.55)" d="M-400-400H800V900H-400ZM200 45a120 155 0 1 0 0 310a120 155 0 1 0 0-310Z" />}
      <ellipse
        cx="200" cy={live ? 200 : 250} rx="120" ry="155" fill="none" strokeWidth="2.5" strokeLinecap="round"
        stroke={live ? "rgba(255,255,255,0.9)" : "#f59e0b"} strokeDasharray={live ? undefined : "2 11"}
      />
    </svg>
  );
}

/** Advice only: it never holds back the shutter. */
function useLightHint(videoRef, ready) {
  const [hint, setHint] = useState("");
  useEffect(() => {
    if (!ready) return;
    const reader = createOvalReader(48);
    const steady = createSteady(3);
    let previous = null;
    const timer = setInterval(() => {
      if (document.hidden || !videoRef.current) return;
      const gray = reader.read(videoRef.current)?.gray;
      if (!gray) return;
      setHint(steady(judgeFrame(gray, previous)));
      previous = gray;
    }, CHECK_EVERY_MS);
    return () => { clearInterval(timer); reader.release(); };
  }, [videoRef, ready]);
  return hint;
}

function LiveCamera({ onCapture, onFail, onClose }) {
  const videoRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const takingRef = useRef(false); // state alone is too late for a quick double tap
  const closedRef = useRef(false);
  const startTimer = useRef(null);
  const hint = useLightHint(videoRef, ready);
  const failRef = useRef(onFail);
  useEffect(() => { failRef.current = onFail; });

  useEffect(() => {
    let stream;
    let closed = false;
    closedRef.current = false;
    const video = videoRef.current;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    // autoPlay starts it too; a refused play() is not a camera failure.
    const play = () => { video.play()?.catch(() => {}); };
    // iOS pauses the video while the guest is in another app.
    const resume = () => { if (!document.hidden && stream) play(); };
    document.addEventListener("visibilitychange", resume);
    openCamera().then(
      (opened) => {
        stream = opened;
        if (closed) return stop();
        // Another app or a phone call can take the camera away.
        stream.getVideoTracks()[0]?.addEventListener("ended", () => { if (!closed) failRef.current(CAMERA_STOPPED); });
        // Some in-app browsers open the camera but never send a picture.
        startTimer.current = setTimeout(() => failRef.current(cameraError()), START_LIMIT_MS);
        video.srcObject = stream;
        play();
      },
      (error) => { if (!closed) failRef.current(cameraError(error)); }
    );
    return () => {
      closed = true;
      closedRef.current = true;
      clearTimeout(startTimer.current);
      document.removeEventListener("visibilitychange", resume);
      stop();
      video.srcObject = null;
    };
  }, []);

  const showPicture = () => {
    clearTimeout(startTimer.current);
    setReady(true);
  };

  const capture = async () => {
    if (takingRef.current) return;
    takingRef.current = true;
    setTaking(true);
    try {
      const blob = await captureSharpest(videoRef.current);
      if (!closedRef.current) onCapture(blob);
    } catch (error) {
      if (!closedRef.current) onFail(error.message);
    }
  };

  return (
    <>
      {/* muted is required for autoplay on iOS Safari */}
      <video
        ref={videoRef} autoPlay playsInline muted onLoadedData={showPicture}
        className={`h-full w-full scale-x-[-1] object-cover transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
      />
      <FaceGuide live />
      {!ready && <RefreshCw className="absolute left-1/2 top-[40%] -ml-3 -mt-3 h-6 w-6 animate-spin text-white/70" />}
      <p aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-[100px] flex justify-center px-6">
        {hint && (
          <span className="rounded-full bg-black/60 px-4 py-2 text-center text-[13px] font-medium leading-snug text-white">{HINTS[hint]}</span>
        )}
      </p>
      <button
        type="button" onClick={onClose} aria-label="Close camera"
        className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
      >
        <X className="h-5 w-5" />
      </button>
      <button
        type="button" onClick={capture} disabled={!ready} aria-label="Take photo"
        className="absolute bottom-4 left-1/2 h-[68px] w-[68px] -translate-x-1/2 rounded-full border-[3px] border-white p-1 transition-transform active:scale-90 disabled:opacity-40"
      >
        <span className={`block h-full w-full rounded-full bg-white transition-transform ${taking ? "scale-75" : ""}`} />
      </button>
    </>
  );
}

/** One frame for every state: waiting, live camera, chosen photo, being checked. */
export default function Viewfinder({ photo, cameraOpen, checking, onCapture, onCameraFail, onCameraClose }) {
  return (
    <div className={`relative mx-auto aspect-[4/5] max-h-[52dvh] min-h-[260px] max-w-full overflow-hidden rounded-[28px] ${photo || cameraOpen ? "bg-zinc-900" : "bg-zinc-100"}`}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.url} alt="Your selfie" className={`h-full w-full object-cover ${photo.mirrored ? "scale-x-[-1]" : ""}`} />
      ) : cameraOpen ? (
        <LiveCamera onCapture={onCapture} onFail={onCameraFail} onClose={onCameraClose} />
      ) : (
        <>
          <FaceGuide />
          <p className="absolute inset-x-6 top-1/2 mx-auto max-w-[170px] -translate-y-1/2 text-center text-sm leading-relaxed text-zinc-600">
            Face the camera in good light, without sunglasses
          </p>
        </>
      )}
      {checking && (
        <div className="absolute inset-0 overflow-hidden bg-black/30">
          <motion.div
            className="absolute inset-x-0 h-24 border-b-2 border-amber-400 bg-gradient-to-b from-transparent to-amber-400/30"
            initial={{ top: "-20%" }} animate={{ top: "85%" }}
            transition={{ duration: 1.6, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
          />
        </div>
      )}
    </div>
  );
}
