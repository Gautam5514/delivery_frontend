// Real event photos from the home page. `face` is [centre x, centre y, width]
// in percent of the photo: the frame visits those faces one after another.
// They sit in the rows that stay in view on a phone.
const COLUMNS = [
  [{ n: 10 }, { n: 14, face: [49, 35, 26] }, { n: 1 }, { n: 6 }],
  [{ n: 12 }, { n: 7, face: [28, 38, 26] }, { n: 17, face: [40, 26, 21] }, { n: 3 }],
  [{ n: 4 }, { n: 20, face: [22, 32, 27] }, { n: 16 }, { n: 19 }],
  [{ n: 8 }, { n: 2 }, { n: 11 }, { n: 5 }],
];
const VISITS = [7, 20, 14, 17];
const STAY = 2; // seconds on each face; four visits make the 8s cycle in globals.css

const file = (n) => `${String(n).padStart(2, "0")}.webp`;

function FaceFrame({ face: [x, y, width], turn }) {
  const corner = "absolute h-1/3 w-1/3 border-amber-400";
  return (
    <span
      className="face-found absolute aspect-square -translate-x-1/2 -translate-y-1/2 opacity-0"
      style={{ left: `${x}%`, top: `${y}%`, width: `${width * 1.7}%`, animationDelay: `${0.9 + turn * STAY}s` }}
    >
      <span className={`${corner} left-0 top-0 rounded-tl-xl border-l-[3px] border-t-[3px]`} />
      <span className={`${corner} right-0 top-0 rounded-tr-xl border-r-[3px] border-t-[3px]`} />
      <span className={`${corner} bottom-0 left-0 rounded-bl-xl border-b-[3px] border-l-[3px]`} />
      <span className={`${corner} bottom-0 right-0 rounded-br-xl border-b-[3px] border-r-[3px]`} />
      <span className="absolute -bottom-3 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-amber-400 shadow-md">
        <svg viewBox="0 0 12 10" className="h-2.5 w-3" fill="none" stroke="#18181b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="1 5 4.5 8.5 11 1" />
        </svg>
      </span>
    </span>
  );
}

/** Decoration only: a tilted wall of event photos with faces being found in it. CSS does all the motion. */
export default function PhotoWall({ className = "" }) {
  return (
    <div aria-hidden="true" className={`overflow-hidden bg-zinc-200 ${className}`}>
      <div className="absolute -inset-x-6 -top-10 flex -rotate-[5deg] gap-2 lg:-inset-x-10 lg:-top-16 lg:gap-3">
        {COLUMNS.map((column, c) => (
          <div
            key={c}
            className={`flex-1 flex-col gap-2 lg:gap-3 ${c === 3 ? "hidden lg:flex" : "flex"} ${c % 2 ? "-mt-16 lg:-mt-24" : ""}`}
          >
            {column.map(({ n, face }, r) => (
              <div
                key={n}
                className="wall-in relative aspect-[12/17] overflow-hidden rounded-2xl bg-zinc-300 lg:rounded-3xl"
                style={{ animationDelay: `${(c + r) * 70}ms` }}
              >
                {/* Already sized for this wall; next/image would only add work. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/images/hero-cards/${file(n)}`}
                  srcSet={`/images/hero-cards/${file(n)} 240w, /images/hero-cards/large/${file(n)} 480w`}
                  // Phones get the 10 KB file: event Wi-Fi is slow.
                  sizes="(min-width: 1024px) 16vw, 20vw"
                  alt="" width={240} height={340} decoding="async" draggable={false}
                  className="h-full w-full object-cover"
                />
                {face && <FaceFrame face={face} turn={VISITS.indexOf(n)} />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
