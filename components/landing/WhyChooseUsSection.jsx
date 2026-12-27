"use client";

import Image from "next/image";
import { useState } from "react";
import { FolderTree, ScanFace, Sparkles, Globe } from "lucide-react";
import { motion } from "framer-motion";

const features = [
  {
    id: 1,
    title: "Facial Recognition",
    description:
      "FaceDeliver uses facial recognition to find photos of just you! It curates individual collections of people present.",
    icon: ScanFace,
  },
  {
    id: 2,
    title: "Quality Retention",
    description:
      "No quality loss while sharing and downloading photos. Keep your memories in full resolution.",
    icon: Sparkles,
  },
  {
    id: 3,
    title: "No App Needed",
    description:
      "Guests share and download wedding and event photos right in their browser — nothing to install from the App Store or Google Play. Just scan a QR code and go.",
    icon: Globe,
  },
  {
    id: 4,
    title: "One Shot Upload",
    description:
      "Upload multiple folders at once, hassle free! Sub-folders inside parent folder created automatically.",
    icon: FolderTree,
  },
];

export default function WhyChooseUsSection() {
  const [hoveredIndex, setHoveredIndex] = useState(0);

  return (
    <section className="w-full bg-white py-10 px-4 sm:py-12 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="w-full max-w-[1200px]">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-8 lg:gap-16 items-start">

          {/* ── Left: illustration + heading ── */}
          <div className="flex flex-col gap-5 sm:gap-6">
            <GraphicIllustration />

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="mt-0 text-left sm:mt-2"
            >
              <span className="text-sm font-bold uppercase tracking-widest text-slate-500 block mb-2">
                Why Choose Us?
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 leading-tight sm:text-3xl sm:leading-tight md:text-4xl mb-4">
                FaceDeliver segregates thousands of photographs from an event so you{" "}
                <span className="relative inline-block z-0">
                  don&apos;t have to!
                  <span className="absolute -bottom-1 left-0 h-2 w-full bg-zinc-300 -z-10 rounded-sm" />
                </span>
              </h2>
            </motion.div>
          </div>

          {/* ── Right: feature cards grid ── */}
          <div className="border border-zinc-300 rounded-sm bg-white grid grid-cols-1 sm:grid-cols-2">
            {features.map((feature, index) => (
              <FeatureCard
                key={feature.id}
                feature={feature}
                index={index}
                isActive={hoveredIndex === index}
                onHover={() => setHoveredIndex(index)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function FeatureCard({ feature, index, isActive, onHover }) {
  let borderClass = "border-zinc-300";
  if (index === 0) borderClass += " sm:border-r sm:border-b border-b";
  if (index === 1) borderClass += " sm:border-b border-b sm:border-r-0";
  if (index === 2) borderClass += " sm:border-r border-b sm:border-b-0";

  const Icon = feature.icon;

  return (
    <div
      onMouseEnter={onHover}
      className={`relative p-5 sm:p-8 transition-all duration-300 flex flex-col justify-center min-h-[160px] sm:min-h-[200px] ${borderClass} ${
        isActive
          ? "bg-white shadow-[0_20px_40px_rgba(0,0,0,0.1)] z-10 scale-[1.02] sm:scale-[1.03]"
          : "bg-transparent hover:bg-slate-50"
      }`}
    >
      <div className="mb-3 sm:mb-4">
        <Icon size={28} className="text-slate-700 sm:h-9 sm:w-9" strokeWidth={1.5} />
      </div>
      <h3 className="text-base font-bold text-slate-800 mb-1.5 sm:text-xl sm:mb-2">
        {feature.title}
      </h3>
      <p className="text-sm leading-relaxed text-slate-500">{feature.description}</p>
    </div>
  );
}

const fadeIn = (delay) => ({
  initial: { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport: { once: true },
  transition: { delay, duration: 0.5 },
});

// Drawn on a fixed 450 x 430 stage and scaled as a whole, so the selfie, the
// round space it sits in and the arrows stay lined up on every screen.
function GraphicIllustration() {
  return (
    <div className="relative mx-auto h-[310px] w-[324px] sm:h-[430px] sm:w-[450px] lg:mx-0 lg:h-[366px] lg:w-[383px] xl:h-[430px] xl:w-[450px]">
      <div className="absolute left-0 top-0 h-[430px] w-[450px] origin-top-left scale-[0.72] sm:scale-100 lg:scale-[0.85] xl:scale-100">
        {/* Backdrop */}
        <motion.svg
          initial={{ scale: 0.9, rotate: -5 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="absolute left-[95px] top-[60px] h-[290px] w-[290px] text-zinc-300"
        >
          <path d="M50 5 L95 90 L5 90 Z" fill="currentColor" />
        </motion.svg>
        <div className="absolute left-0 top-0 h-[350px] w-[240px] origin-bottom-left -rotate-3 rounded-b-3xl rounded-t-full bg-zinc-300 shadow-md" />

        {/* Phone */}
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="absolute left-[30px] top-[24px] w-[200px]"
        >
          <div className="-rotate-3 overflow-hidden rounded-[26px] border-[5px] border-slate-900 bg-slate-900 shadow-2xl">
            <div className="relative aspect-[1/2] w-full overflow-hidden">
              {/* Only the event feed of the picture, without the monitor around it */}
              <div className="absolute left-[-79.7%] top-[-21.9%] h-[160%] w-[320%]">
                <Image
                  src="/images/feat_ai_match.webp"
                  alt="Event photos with the faces of guests recognised"
                  fill
                  sizes="640px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Result */}
        <motion.div
          initial={{ x: 20, opacity: 0 }}
          whileInView={{ x: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="absolute left-[196px] top-[10px] w-[250px] rounded-xl border border-slate-100 bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center gap-2.5">
            <Image
              src="/images/card_wedding.webp"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
            <div>
              <h4 className="text-[15px] font-bold leading-tight text-zinc-800 sm:text-sm">JWS Meet</h4>
              <p className="text-[13px] text-slate-500 sm:text-xs">271 Photos</p>
            </div>
          </div>
          <p className="whitespace-nowrap text-[13px] font-semibold leading-tight text-slate-700">
            We&apos;ve found 3 new photos of you!
          </p>
        </motion.div>

        {/* Selfie, in the middle of its round space */}
        <div className="absolute left-[166px] top-[206px] flex h-[136px] w-[136px] items-center justify-center rounded-full bg-zinc-300">
          <motion.div
            initial={{ scale: 0 }}
            whileInView={{ scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5, type: "spring" }}
            className="relative h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-slate-200 shadow-lg"
          >
            <Image src="/images/feat_selfie.webp" alt="Selfie of a guest" fill sizes="112px" className="object-cover" />
          </motion.div>
        </div>

        {/* From the selfie to the same guest in a photo, and to the photos found */}
        <svg viewBox="0 0 450 430" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
          <motion.g {...fadeIn(0.8)} stroke="white" strokeWidth="3" className="drop-shadow-md">
            <path d="M207 208 C 206 180, 186 162, 156 158" />
            <path d="M166 151 L156 158 L164 168" />
          </motion.g>
          <motion.g {...fadeIn(1)} className="stroke-zinc-700" strokeWidth="2.5">
            <path d="M308 276 C 384 270, 408 190, 374 116" strokeDasharray="1 7" />
            <path d="M373 128 L373 114 L385 121" />
          </motion.g>
        </svg>
      </div>
    </div>
  );
}
