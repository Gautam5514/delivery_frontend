"use client";
/* eslint-disable @next/next/no-img-element -- the pictures are already small WebP files in the right sizes */

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./CameraSection.module.css";

const FILES = "/images/footer-camera";
const photo = (id) => `${FILES}/photo-${id}.webp`;

// Two rolls of photos. x, y, size: the centre and width of the face; top: where the
// crop starts. All are parts of the whole photo.
const ROLLS = [
  [
    { id: "14", to: "her", x: 0.46, y: 0.33, size: 0.23, top: 0.08 },
    { id: "01", to: "her", x: 0.47, y: 0.335, size: 0.27, top: 0.06 },
    { id: "10", to: "him", x: 0.83, y: 0.42, size: 0.24, top: 0.2 },
    { id: "17", to: "her", x: 0.37, y: 0.25, size: 0.2, top: 0.06 },
    { id: "08", to: "her", x: 0.575, y: 0.29, size: 0.22, top: 0.08 },
    { id: "03", to: "her", x: 0.76, y: 0.34, size: 0.19, top: 0.14 },
  ],
  [
    { id: "16", to: "her", x: 0.4, y: 0.27, size: 0.19, top: 0.04 },
    { id: "07", to: "her", x: 0.28, y: 0.42, size: 0.32, top: 0.18 },
    { id: "05", to: "him", x: 0.53, y: 0.215, size: 0.2, top: 0.04 },
    { id: "04", to: "her", x: 0.33, y: 0.41, size: 0.2, top: 0.16 },
    { id: "10", to: "her", x: 0.41, y: 0.49, size: 0.22, top: 0.2 },
    { id: "19", to: "him", x: 0.44, y: 0.27, size: 0.24, top: 0.06 },
  ],
];
const PHOTO_RATIO = 680 / 480; // height / width
const CROP_RATIO = 1.12;

// Where each print comes to rest, in centimetres of the camera: x from the middle,
// y from the table, width, layer. Small screens show the first five.
const SPOTS = [
  { tilt: -2.5, wide: [-9.35, 3.7, 4.1, 2], small: [-5.05, 9, 4.3, 2] },
  { tilt: 3, wide: [9.4, 3.9, 4.1, 2], small: [5.1, 9, 4.3, 2] },
  { tilt: 2, wide: [-10.6, -1.75, 3.8, 7], small: [-5.15, -5.4, 4.6, 7] },
  { tilt: -2.5, wide: [10.5, -1.85, 3.8, 7], small: [0, -5.85, 4.6, 7] },
  { tilt: -3, wide: [-13, 3.6, 3.3, 3], small: [5.15, -5.4, 4.6, 7] },
  { tilt: 3.5, wide: [13, 3.8, 3.3, 3], small: [0, 0, 1, 1] },
];
const SMALL_SCREEN = "(max-width: 899px)"; // as in the stylesheet
const CAMERA_CM = 19.2; // width of the camera picture
// Less than the real width on phones: 960 pixels are sharp enough there.
const CAMERA_SIZES = "(max-width: 899px) 80vw, 64vw";

/* ── The iris: nine blades, each the strip between two neighbouring edges ── */
const BLADES = 9;
const TURN = Math.PI * 2;
const OPEN = 0.56;
const SHUT = 0.03;
// Rounded, so that the server and every browser write the same numbers.
const round = (n) => Math.round(n * 1000) / 1000;

const bladesAt = (opening) => {
  const spin = (1 - opening) * 0.9;
  const corner = (i) => {
    const angle = (i / BLADES) * TURN + spin;
    const radius = opening / Math.cos(Math.PI / BLADES);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  };
  const edgeEnd = (i) => {
    const [ax, ay] = corner(i), [bx, by] = corner(i + 1);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    return [bx + ((bx - ax) / length) * 2, by + ((by - ay) / length) * 2];
  };
  return Array.from({ length: BLADES }, (_, i) => {
    const angle = ((i + 0.9) / BLADES) * TURN + spin;
    const light = round(25 + 17 * Math.cos(angle + 2.3) + (i % 2) * 2);
    const points = [corner(i), edgeEnd(i), [Math.cos(angle) * 4, Math.sin(angle) * 4], edgeEnd(i - 1)];
    return {
      d: `M${points.map((point) => point.map(round).join(" ")).join("L")}Z`,
      fill: `hsl(245 9% ${light}%)`,
      stroke: `hsl(245 14% ${round(light + 17)}%)`,
    };
  });
};
const RESTING_BLADES = bladesAt(OPEN);

/* ── Reduced motion ── */
const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (onChange) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const useReducedMotion = () =>
  useSyncExternalStore(watchMotion, () => window.matchMedia(REDUCED).matches, () => false);

/** One photo: flies out of the lens blank, develops, and is sent to the person found in it. */
function Print({ shot, index, still }) {
  const print = useRef(null), blank = useRef(null), box = useRef(null), tag = useRef(null);
  const { tilt, wide, small } = SPOTS[index];
  const { id, to, x, y, size, top } = shot;
  const seen = CROP_RATIO / PHOTO_RATIO; // the part of the photo's height that shows
  const zoom = 1 / (size * 1.25); // of the round portrait

  useLayoutEffect(() => {
    if (still) return;
    const isSmall = window.matchMedia(SMALL_SCREEN).matches;
    const [restX, restY, , layer] = isSmall ? small : wide;
    const node = print.current;
    const cm = parseFloat(getComputedStyle(node).width) / (isSmall ? small : wide)[2];
    const delay = index * 75;
    const found = delay + 1000;

    node.animate([
      { transform: `translate(${-restX * cm}px,${(restY - 2.4) * cm}px) rotate(${-tilt * 6}deg) scale(.06)`, opacity: 0, easing: "cubic-bezier(.15,.7,.3,1)" },
      { opacity: 1, offset: 0.06 },
      { transform: `translate(${restX * (isSmall ? 0.1 : 0.16) * cm}px,${-1.5 * cm}px) rotate(${tilt * 3}deg) scale(1.1)`, opacity: 1, offset: 0.55, easing: "cubic-bezier(.45,0,.3,1)" },
      { transform: `rotate(${tilt}deg)` },
    ], { duration: 1050, delay, fill: "backwards" });
    // Out of the lens in front of the camera, then behind it.
    if (layer < 5) node.animate([{ zIndex: 7 }, { zIndex: 7 }], { duration: 560, delay, fill: "backwards" });
    blank.current.animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 620, delay, fill: "backwards" });
    box.current.animate([
      { opacity: 0, transform: "translate(-50%,-50%) scale(1.9)" },
      { opacity: 1, transform: "translate(-50%,-50%)" },
    ], { duration: 340, delay: found, fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" });
    tag.current.animate([
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ], { duration: 340, delay: found + 220, fill: "backwards", easing: "ease-out" });
  }, [index, small, still, tilt, wide]);

  return (
    <div
      ref={print}
      className={`${styles.print} ${styles.at}`}
      style={{
        "--r": `${tilt}deg`,
        "--wx": wide[0], "--wy": wide[1], "--ww": wide[2], "--wz": wide[3],
        "--mx": small[0], "--my": small[1], "--mw": small[2], "--mz": small[3],
      }}
    >
      <div className={styles.card}>
        <div className={styles.pic}>
          <img src={photo(id)} alt="" style={{ top: `${(-top / seen) * 100}%` }} />
          <span ref={box} className={styles.box} style={{ left: `${x * 100}%`, top: `${((y - top) / seen) * 100}%`, width: `${size * 100}%` }}><i /></span>
          <span ref={blank} className={styles.blank} />
        </div>
        <div ref={tag} className={styles.tag}>
          <b style={{
            backgroundImage: `url(${photo(id)})`,
            backgroundSize: `${zoom * 100}% auto`,
            backgroundPosition: `${((x * zoom - 0.5) / (zoom - 1)) * 100}% ${((y * zoom * PHOTO_RATIO - 0.5) / (zoom * PHOTO_RATIO - 1)) * 100}%`,
          }} />
          <span>Sent to {to}</span>
        </div>
      </div>
    </div>
  );
}

/** The end of the home page: a camera whose shutter really works. */
export default function CameraSection() {
  const still = useReducedMotion();
  const [shots, setShots] = useState(0);
  // Without motion the photos are simply there.
  const roll = shots || (still ? 1 : 0);

  const scene = useRef(null), prints = useRef(null), blades = useRef(null);
  const iris = useRef(null), glass = useRef(null), cap = useRef(null);
  const flashBack = useRef(null), flashFront = useRef(null), burst = useRef(null);
  const busy = useRef(false), timers = useRef([]), frame = useRef(0);

  useEffect(() => {
    const waiting = timers.current;
    return () => {
      waiting.forEach(clearTimeout);
      cancelAnimationFrame(frame.current);
      busy.current = false;
    };
  }, []);

  // Fetch the next photos when the camera is near, so the shot does not wait for them.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      ROLLS[roll % ROLLS.length].forEach(({ id }) => { new Image().src = photo(id); });
    }, { rootMargin: "300px" });
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, [roll]);

  const blink = () => {
    const start = performance.now();
    const draw = (now) => {
      const ms = Math.max(0, now - start);
      const open = ms < 90 ? 1 - ms / 90 : ms < 190 ? 0 : Math.min(1, (ms - 190) / 260);
      const shapes = bladesAt(SHUT + (OPEN - SHUT) * (1 - (1 - open) ** 2));
      [...blades.current.children].forEach((path, i) => {
        for (const [name, value] of Object.entries(shapes[i])) path.setAttribute(name, value);
      });
      if (ms < 450) frame.current = requestAnimationFrame(draw);
    };
    frame.current = requestAnimationFrame(draw);
  };

  const shoot = () => {
    if (busy.current) return;
    if (still) {
      setShots(roll + 1);
      return;
    }
    busy.current = true;
    const flash = (ref, opacity) => ref.current.animate(
      [{ opacity: 0 }, { opacity, offset: 0.06 }, { opacity, offset: 0.16 }, { opacity: 0 }],
      { duration: 800, delay: 85, easing: "ease-out" }
    );
    // The pressed button is painted underneath the raised one.
    cap.current.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 230 });
    blink();
    flash(flashBack, 0.95);
    flash(flashFront, 0.42);
    flash(burst, 1);
    prints.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170 });
    timers.current.push(
      setTimeout(() => setShots(roll + 1), 165),
      setTimeout(() => { busy.current = false; }, 1650)
    );
  };

  // The glass turns a little towards the mouse.
  const lookAt = (event) => {
    if (still || event.pointerType !== "mouse") return;
    const { x, y, width, height } = iris.current.parentElement.getBoundingClientRect();
    const cm = width / CAMERA_CM;
    const part = (distance) => Math.max(-1, Math.min(1, distance / 500));
    const dx = part(event.clientX - x - width * 0.503) * cm;
    const dy = part(event.clientY - y - height * 0.603) * cm;
    iris.current.style.transform = `translate(${dx * 0.13}px,${dy * 0.1}px)`;
    glass.current.style.transform = `translate(${-dx * 0.07}px,${-dy * 0.06}px)`;
  };

  return (
    <section
      ref={scene}
      className={`${styles.scene} ${roll ? styles.shot : ""}`}
      aria-label="A camera. Press its shutter to take photos."
      onPointerMove={lookAt}
    >
      <h2>
        You take the photos.
        <span data-text="We find the people in them.">We find the people in them.</span>
      </h2>
      <div ref={flashBack} className={`${styles.flash} ${styles.back}`} />
      <div ref={prints} aria-hidden="true">
        {roll > 0 && ROLLS[(roll - 1) % ROLLS.length].map((shot, i) => (
          <Print key={`${roll}-${i}`} shot={shot} index={i} still={still} />
        ))}
      </div>

      <div className={styles.cam} aria-hidden="true">
        <picture>
          <source type="image/avif" srcSet={`${FILES}/camera-960.avif 960w, ${FILES}/camera-1728.avif 1728w`} sizes={CAMERA_SIZES} />
          <img
            className={styles.body}
            src={`${FILES}/camera-960.webp`}
            srcSet={`${FILES}/camera-960.webp 960w, ${FILES}/camera-1728.webp 1728w`}
            sizes={CAMERA_SIZES}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </picture>
        <img ref={cap} className={styles.cap} src={`${FILES}/button.webp`} alt="" loading="lazy" />
        <svg ref={iris} className={styles.iris} viewBox="-1.03 -1.03 2.06 2.06">
          <defs>
            <radialGradient id="camera-deep" cx=".42" cy=".36">
              <stop offset="0" stopColor="#1d1733" /><stop offset=".6" stopColor="#08070f" /><stop offset="1" stopColor="#020204" />
            </radialGradient>
            <radialGradient id="camera-shade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1">
              <stop offset=".45" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".6" />
            </radialGradient>
            <clipPath id="camera-pupil"><circle r="1" /></clipPath>
          </defs>
          <g clipPath="url(#camera-pupil)">
            <circle r="1" fill="url(#camera-deep)" />
            <g ref={blades} strokeWidth=".011">{RESTING_BLADES.map((blade, i) => <path key={i} {...blade} />)}</g>
            <circle r="1" fill="url(#camera-shade)" />
          </g>
        </svg>
        <img ref={glass} className={styles.glass} src={`${FILES}/glass.webp`} alt="" loading="lazy" />
        <div ref={burst} className={styles.burst} />
      </div>

      <div className={styles.hit} onClick={shoot} />
      <div ref={flashFront} className={`${styles.flash} ${styles.front}`} />
      <button className={styles.shutter} type="button" aria-label="Press the shutter" onClick={shoot}>
        <span className={styles.hint}>{roll ? "Shoot again" : "Press the shutter"}</span>
      </button>
      <p className="sr-only" role="status">{shots > 0 && "Photos taken and sent to the people in them."}</p>
    </section>
  );
}
