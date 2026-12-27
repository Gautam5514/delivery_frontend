"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/* Photo cards that scatter in, line up, close into a ring around the headline
 * and, as the page scrolls, unroll into an arch along the bottom.
 *
 * The section is taller than the screen and its content is sticky, so the
 * animation follows the normal page scroll and never traps it. One animation
 * frame loop writes transforms straight to the cards: React renders once, and
 * the loop stops when nothing moves or the hero is off screen. The headline is
 * plain server-rendered HTML, visible before any script runs. */

const ARCH_SPREAD = 130; // degrees covered by all the cards
const MORPH_END = 0.45; // share of the scroll spent unrolling the ring
const SWEEP_END = 0.95; // then the arch turns until here

const clamp = (value, min = 0, max = 1) => Math.min(Math.max(value, min), max);
const lerp = (from, to, t) => from + (to - from) * t;
const rad = (degrees) => (degrees * Math.PI) / 180;

function measure(stage, card, content, details) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const cardWidth = card.offsetWidth;
  const mobile = width < 768;
  // Cards at the sides lie flat, so half their height counts in both directions.
  const cardHalf = card.offsetHeight / 2;
  const ringY = Math.min(height / 2 - cardHalf - 10, 380);
  // Round when there is room; on a short screen, wide enough to clear the text.
  const clearOfText = content.offsetWidth / 2 + cardHalf + 8;
  const archRadius = Math.min(width, height * 1.5) * (mobile ? 1.4 : 1.1);
  const visibleHalf = (Math.asin(clamp(width / 2 / archRadius)) * 180) / Math.PI;
  const archScale = mobile ? 1.4 : 1.8;
  const lift = height * (mobile ? 0.2 : 0.17);
  // The lowest line of text once the headline has moved up.
  const textBottom = content.offsetHeight / 2 - lift + 20 + details.offsetHeight;
  return {
    width,
    height,
    cardWidth,
    ringY,
    ringX: Math.min(width / 2 - cardHalf - 6, Math.max(ringY, clearOfText)),
    archRadius,
    archTop: Math.max(height * (mobile ? 0.35 : 0.25), textBottom + cardHalf * archScale + 12),
    archScale,
    lift,
    // Turning further than this would leave a gap at one end of the arch.
    archTurn: Math.max(0, ARCH_SPREAD / 2 - visibleHalf),
  };
}

/** Where card `i` of `count` belongs. Written into `out` to avoid garbage. */
function place(out, i, count, phase, size, morph, sweep, parallax) {
  if (phase === "line") {
    out.x = (i - (count - 1) / 2) * size.cardWidth * 1.17;
    out.y = size.height * 0.34; // below the headline
    out.rotate = 0;
    out.scale = 1;
    return;
  }
  // The ring opens at the top: cards run from there down the left side, along
  // the bottom and up the right, the same order as the arch. So they fold
  // outwards and never cross the headline.
  const ring = -180 + ((i + 0.5) / count) * 360;
  const arch = -ARCH_SPREAD / 2 + (i / (count - 1)) * ARCH_SPREAD - size.archTurn * sweep;
  // Along the ring, but never upside down.
  const tilt = Math.abs(ring) <= 90 ? -ring : Math.sign(ring) * 180 - ring;
  const archX = Math.sin(rad(arch)) * size.archRadius + parallax;
  const archY = size.archTop + size.archRadius * (1 - Math.cos(rad(arch)));
  out.x = lerp(Math.sin(rad(ring)) * size.ringX, archX, morph);
  out.y = lerp(Math.cos(rad(ring)) * size.ringY, archY, morph);
  out.rotate = lerp(tilt, arch, morph);
  out.scale = lerp(1, size.archScale, morph);
}

export default function ScrollMorphHero({ images, hint, details, cardBack, className, children }) {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const contentRef = useRef(null);
  const hintRef = useRef(null);
  const detailsRef = useRef(null);
  const cardsRef = useRef([]);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    // Copied: React empties the refs on leaving the page, just before the
    // cleanup below runs, and a last frame may still land in between.
    const cards = [...cardsRef.current];
    const content = contentRef.current;
    const hintElement = hintRef.current;
    const detailsElement = detailsRef.current;
    const count = cards.length;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let size = measure(stage, cards[0], content, detailsElement);
    let phase = "wait";
    let frame = 0;
    let last = 0;
    let onScreen = true;
    let pointer = 0;
    let progress = 0;
    const target = { x: 0, y: 0, rotate: 0, scale: 1 };
    const text = { morph: 0 };
    const state = cards.map(() => ({
      x: (Math.random() - 0.5) * size.width * 1.2,
      y: (Math.random() - 0.5) * size.height * 1.2,
      rotate: (Math.random() - 0.5) * 180,
      scale: 0.6,
      opacity: 0,
    }));

    const readProgress = () => {
      const distance = section.offsetHeight - stage.offsetHeight;
      const scrolled = stage.getBoundingClientRect().top - section.getBoundingClientRect().top;
      progress = distance > 0 ? clamp(scrolled / distance) : 0;
    };

    const tick = (now) => {
      frame = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
      last = now;
      const morph = clamp(progress / MORPH_END);
      const sweep = clamp((progress - MORPH_END) / (SWEEP_END - MORPH_END));
      const speed = morph > 0 ? 9 : 5;
      let moving = false;

      const ease = (object, key, to, rate, precision) => {
        const gap = to - object[key];
        if (still || Math.abs(gap) < precision) {
          object[key] = to;
        } else {
          object[key] += gap * (1 - Math.exp(-dt * rate));
          moving = true;
        }
      };

      for (let i = 0; i < count; i++) {
        const card = state[i];
        place(target, i, count, phase, size, morph, sweep, pointer * 60);
        const rate = speed * (0.85 + ((i * 7) % 10) * 0.03); // not all in step
        ease(card, "x", target.x, rate, 0.1);
        ease(card, "y", target.y, rate, 0.1);
        ease(card, "rotate", target.rotate, rate, 0.05);
        ease(card, "scale", target.scale, rate, 0.002);
        ease(card, "opacity", 1, 6, 0.01);
        const { style } = cards[i];
        style.transform = `translate3d(${card.x.toFixed(1)}px,${card.y.toFixed(1)}px,0) rotate(${card.rotate.toFixed(2)}deg) scale(${card.scale.toFixed(3)})`;
        style.opacity = card.opacity.toFixed(2);
      }

      ease(text, "morph", morph, 9, 0.002);
      content.style.transform = `translate3d(0,${(-size.lift * text.morph).toFixed(1)}px,0)`;
      hintElement.style.opacity = clamp(1 - text.morph * 3).toFixed(2);
      detailsElement.style.opacity = clamp((text.morph - 0.7) / 0.3).toFixed(2);

      if (moving) run();
      else last = 0;
    };

    const run = () => {
      if (!frame && onScreen && phase !== "wait") frame = requestAnimationFrame(tick);
    };
    const go = (next) => {
      phase = next;
      run();
    };

    const onScroll = () => {
      if (!onScreen) return;
      readProgress();
      if (phase === "line" && progress > 0) phase = "ring";
      run();
    };
    const onPointerMove = (event) => {
      if (event.pointerType !== "mouse" || progress === 0) return;
      pointer = (event.clientX / size.width) * 2 - 1;
      run();
    };

    const resize = new ResizeObserver(() => {
      size = measure(stage, cards[0], content, detailsElement);
      readProgress();
      run();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      last = 0;
      if (onScreen) onScroll();
    });
    resize.observe(stage);
    resize.observe(content); // the headline changes width when its font loads
    visibility.observe(section);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (!still) stage.addEventListener("pointermove", onPointerMove, { passive: true });

    // Start once the photos are ready, but never keep a slow connection waiting.
    let cancelled = false;
    let timer = 0;
    const photosReady = Promise.allSettled(cards.map((card) => card.querySelector("img").decode()));
    Promise.race([photosReady, new Promise((resolve) => setTimeout(resolve, 700))]).then(() => {
      if (cancelled) return;
      readProgress();
      if (still || progress > 0) return go("ring");
      go("line");
      timer = setTimeout(() => go("ring"), 1100);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("scroll", onScroll);
      stage.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className={cn("relative h-[230svh] bg-[#fafafa] text-zinc-900 motion-reduce:h-auto", className)}
    >
      {/* 7rem is the site header, which the stage sits below. */}
      <div
        ref={stageRef}
        className="sticky top-28 flex h-[calc(100svh-7rem)] min-h-[500px] items-center justify-center overflow-hidden"
      >
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          {images.map((src, i) => (
            <div
              key={src}
              ref={(element) => {
                cardsRef.current[i] = element;
              }}
              className="group absolute h-[62px] w-[44px] opacity-0 will-change-transform [perspective:600px] md:h-[85px] md:w-[60px]"
            >
              <div className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
                {/* Already sized for these cards; next/image would only add work. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt=""
                  width={240}
                  height={340}
                  decoding="async"
                  fetchPriority="low"
                  draggable={false}
                  className="absolute inset-0 h-full w-full rounded-lg bg-zinc-200 object-cover shadow-md [backface-visibility:hidden] md:rounded-xl"
                />
                <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-zinc-900 text-white [backface-visibility:hidden] [transform:rotateY(180deg)] md:rounded-xl">
                  {cardBack}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div ref={contentRef} className="pointer-events-none relative z-10 px-4 text-center">
          {children}
          <div className="absolute left-1/2 top-full w-[min(88vw,32rem)] -translate-x-1/2 pt-5">
            <div ref={detailsRef} className="opacity-0 motion-reduce:hidden">{details}</div>
            <div ref={hintRef} className="absolute inset-x-0 top-5 motion-reduce:hidden [@media(max-height:720px)]:hidden">{hint}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
