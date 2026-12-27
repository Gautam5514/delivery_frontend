// Cheap picture checks for the selfie camera. They only measure light, movement
// and sharpness inside the guide oval; nothing here recognises a face.

// The guide oval, in the units of the viewfinder's 400 x 500 drawing.
export const GUIDE = { width: 400, height: 500, cx: 200, cy: 200, rx: 120, ry: 155 };

/** The part of the video shown inside the oval. Both the video and the guide fill the frame like object-fit: cover. */
export const ovalInVideo = (videoWidth, videoHeight, frameWidth, frameHeight) => {
  const video = Math.max(frameWidth / videoWidth, frameHeight / videoHeight);
  const guide = Math.max(frameWidth / GUIDE.width, frameHeight / GUIDE.height);
  const ratio = guide / video;
  // The largest box that fits inside the oval, so hair and background stay out.
  const halfWidth = Math.min(videoWidth / 2, GUIDE.rx * Math.SQRT1_2 * ratio);
  const halfHeight = Math.min(videoHeight / 2, GUIDE.ry * Math.SQRT1_2 * ratio);
  const inside = (centre, half, size) => Math.min(size - 2 * half, Math.max(0, centre - half));
  return {
    x: inside(videoWidth / 2 + (GUIDE.cx - GUIDE.width / 2) * ratio, halfWidth, videoWidth),
    y: inside(videoHeight / 2 + (GUIDE.cy - GUIDE.height / 2) * ratio, halfHeight, videoHeight),
    width: 2 * halfWidth,
    height: 2 * halfHeight,
  };
};

export const toGray = (rgba) => {
  const gray = new Float32Array(rgba.length / 4);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }
  return gray;
};

/** Variance of the Laplacian: higher is sharper. Only comparable between frames of the same scene. */
export const sharpness = (gray, width, height) => {
  let sum = 0;
  let squares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const edge = gray[i - 1] + gray[i + 1] + gray[i - width] + gray[i + width] - 4 * gray[i];
      sum += edge;
      squares += edge * edge;
      count++;
    }
  }
  return count ? squares / count - (sum / count) ** 2 : 0;
};

const mean = (gray) => gray.reduce((total, value) => total + value, 0) / gray.length;

/** Average change between two small frames, ignoring the camera adjusting its exposure. */
export const movement = (previous, gray) => {
  if (!previous || previous.length !== gray.length) return 0;
  const shift = mean(gray) - mean(previous);
  let total = 0;
  for (let i = 0; i < gray.length; i++) total += Math.abs(gray[i] - previous[i] - shift);
  return total / gray.length;
};

const DARK = 75;           // even the brightest tenth of the face is below this
const BLOWN = 250;         // no detail left in the pixel
const BLOWN_SHARE = 0.25;
const MOVING = 14;

/** "dark" | "bright" | "moving" | "" */
export const judgeFrame = (gray, previous) => {
  // Judged by the highlights, not the average, so a dark skin tone in good
  // light is never mistaken for a dark room.
  const highlight = Float32Array.from(gray).sort()[Math.floor(gray.length * 0.9)];
  if (highlight < DARK) return "dark";
  let blown = 0;
  for (const value of gray) if (value >= BLOWN) blown++;
  if (blown / gray.length > BLOWN_SHARE) return "bright";
  return movement(previous, gray) > MOVING ? "moving" : "";
};

/** Changes its answer only after `needed` equal readings in a row, so hints do not flicker. */
export const createSteady = (needed) => {
  let shown = "";
  let candidate = "";
  let seen = 0;
  return (reading) => {
    seen = reading === candidate ? seen + 1 : 1;
    candidate = reading;
    if (seen >= needed) shown = candidate;
    return shown;
  };
};
