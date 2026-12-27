import Link from "next/link";
import { ScanFace } from "lucide-react";
import { PLAY_STORE_URL, PlayLogo } from "@/components/ui/GooglePlayButton";
import ScrollMorphHero from "@/components/ui/scroll-morph-hero";

// 240×340 crops of the photos in /images, about 10 KB each.
const images = Array.from(
  { length: 20 },
  (_, i) => `/images/hero-cards/${String(i + 1).padStart(2, "0")}.webp`
);

const BUTTON =
  "pointer-events-auto inline-flex items-center justify-center whitespace-nowrap rounded-full border px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] transition hover:-translate-y-0.5";

export default function HeroSection() {
  return (
    <ScrollMorphHero
      images={images}
      cardBack={<ScanFace className="h-5 w-5 md:h-6 md:w-6" />}
      hint={
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Scroll to explore
        </p>
      }
      details={
        <p className="text-balance text-sm leading-6 text-zinc-600 sm:text-base">
          One link after any trip, party or wedding. AI face recognition gives
          everyone the photos they are in.
        </p>
      }
    >
      <h1 className="text-[clamp(22px,6.6vw,26px)] font-semibold leading-[1.15] tracking-tight md:text-[clamp(28px,5.2svh,46px)]">
        <span className="block">Every Guest.</span>
        <span className="block">Every Photo.</span>
        <span className="block text-zinc-500">
          Delivered <br className="md:hidden" />
          in Seconds.
        </span>
      </h1>
      <div className="mt-5 flex flex-col items-center justify-center gap-2.5 md:mx-auto md:mt-6 md:max-w-[340px] md:flex-row md:flex-wrap">
        <Link href="/register" className={`${BUTTON} border-zinc-900 bg-zinc-900 text-white hover:bg-black`}>
          Get my photos
        </Link>
        <Link href="/admin" className={`${BUTTON} border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100`}>
          Create event
        </Link>
        <a
          href={PLAY_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`${BUTTON} gap-2 border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100`}
        >
          <PlayLogo className="h-4 w-4" /> Get the app
        </a>
      </div>
    </ScrollMorphHero>
  );
}
