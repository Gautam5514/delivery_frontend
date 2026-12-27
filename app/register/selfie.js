import { ovalInVideo, sharpness, toGray } from "./frameQuality";

const MAX_EDGE = 1600; // keeps the face detailed for matching, and still quick to send on venue Wi-Fi
const JPEG_QUALITY = 0.92;

const BURST_FRAMES = 5;
const BURST_GAP_MS = 70;
const BURST_LIMIT_MS = 700; // a slow phone settles for the frames it has

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const drawScaled = (canvas, source, width, height) => {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
};

// iOS Safari has a small budget for canvases and frees them late unless emptied.
const release = (canvas) => { canvas.width = canvas.height = 0; };

const toJpeg = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob(
    (blob) => (blob ? resolve(blob) : reject(new Error("Could not read that photo. Please try another one."))),
    "image/jpeg",
    JPEG_QUALITY
  );
});

/** Reads what is inside the guide oval as a small gray picture; null when there is nothing to read. */
export const createOvalReader = (width) => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return {
    read(video, source = video) {
      const sourceWidth = source.videoWidth || source.width;
      const sourceHeight = source.videoHeight || source.height;
      if (!sourceWidth || !video.clientWidth || !video.clientHeight) return null;
      const oval = ovalInVideo(sourceWidth, sourceHeight, video.clientWidth, video.clientHeight);
      const height = Math.round((width * oval.height) / oval.width);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      try {
        context.drawImage(source, oval.x, oval.y, oval.width, oval.height, 0, 0, width, height);
        return { gray: toGray(context.getImageData(0, 0, width, height).data), width, height };
      } catch {
        return null; // some privacy browsers block reading pixels
      }
    },
    release: () => release(canvas),
  };
};

/** Takes a short burst and keeps the sharpest frame. Only two full-size canvases exist at any time. */
export const captureSharpest = async (video) => {
  if (!video?.videoWidth) throw new Error("The camera is not ready yet. Please try again, or upload a photo.");
  const reader = createOvalReader(256);
  let best = document.createElement("canvas");
  let spare = document.createElement("canvas");
  let bestScore = -1;
  const started = performance.now();
  try {
    for (let frame = 0; frame < BURST_FRAMES; frame++) {
      if (frame) await wait(BURST_GAP_MS);
      // The camera may have been closed, or the burst be running late.
      if (frame && (!video.videoWidth || performance.now() - started > BURST_LIMIT_MS)) break;
      drawScaled(spare, video, video.videoWidth, video.videoHeight);
      const sample = reader.read(video, spare);
      const score = sample ? sharpness(sample.gray, sample.width, sample.height) : 0;
      if (score > bestScore) {
        bestScore = score;
        [best, spare] = [spare, best];
      }
    }
    return await toJpeg(best);
  } finally {
    [best, spare].forEach(release);
    reader.release();
  }
};

const loadImage = async (file) => {
  try {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    // Older iOS has no createImageBitmap, and some browsers only open HEIC in an <img>.
    const url = URL.createObjectURL(file);
    const image = new Image();
    const close = () => URL.revokeObjectURL(url);
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
    } catch {
      close();
      throw new Error("This photo cannot be opened here. Please choose a JPG or PNG.");
    }
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close };
  }
};

export const prepareUpload = async (file) => {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  try {
    drawScaled(canvas, image.source, image.width, image.height);
    return await toJpeg(canvas);
  } finally {
    image.close();
    release(canvas);
  }
};

const CAMERA_ERRORS = {
  NotAllowedError: "Camera access is off. Allow it in your browser settings, or upload a photo instead.",
  NotFoundError: "No camera was found. Please upload a photo instead.",
  NotReadableError: "Another app is using the camera. Close it and try again, or upload a photo.",
};
export const cameraError = (error) =>
  CAMERA_ERRORS[error?.name] || "The camera could not be opened here. Please upload a photo instead.";

// Best first. Some phones refuse a large picture instead of offering a smaller one.
const CAMERA_SIZES = [
  { width: { ideal: 1920 }, height: { ideal: 1080 } },
  { width: { ideal: 1280 }, height: { ideal: 720 } },
  null, // whatever the camera has
];

export const openCamera = async () => {
  // Missing on plain HTTP and in some in-app browsers.
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
  let failure;
  for (const size of CAMERA_SIZES) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: size ? { facingMode: { ideal: "user" }, frameRate: { ideal: 30 }, ...size } : { facingMode: { ideal: "user" } },
        audio: false,
      });
    } catch (error) {
      // A smaller picture cannot help here, and asking again would only nag the guest.
      if (["NotAllowedError", "SecurityError", "NotFoundError"].includes(error?.name)) throw error;
      failure = error;
    }
  }
  throw failure;
};
