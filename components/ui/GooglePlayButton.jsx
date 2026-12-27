export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=in.facedeliver.app";

export function PlayLogo({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path fill="#00D7FE" d="M3.6 1.8c-.4.3-.6.8-.6 1.4v17.6c0 .6.2 1.1.6 1.4L13.4 12z" />
      <path fill="#00F076" d="M16.7 8.7 5.6 1.8c-.8-.5-1.5-.4-2 0L13.4 12z" />
      <path fill="#FF3A44" d="M16.7 15.3 5.6 22.2c-.8.5-1.5.4-2 0L13.4 12z" />
      <path fill="#FFC900" d="m20.3 10.9-3.6-2.2-3.3 3.3 3.3 3.3 3.6-2.2c1-.6 1-1.6 0-2.2z" />
    </svg>
  );
}

/** Opens the Android app's page on Google Play. */
export default function GooglePlayButton({ light = false, className = "", onClick }) {
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-3 rounded-xl border px-5 py-2.5 transition ${
        light
          ? "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50"
          : "border-zinc-900 bg-zinc-900 text-white hover:bg-black"
      } ${className}`}
    >
      <PlayLogo className="h-6 w-6" />
      <span className="text-left leading-tight">
        <span className="block text-[11px] opacity-75">Get the app on</span>
        <span className="block text-base font-semibold">Google Play</span>
      </span>
    </a>
  );
}
