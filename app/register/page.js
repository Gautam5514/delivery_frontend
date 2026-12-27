import RegisterFlow from "./RegisterFlow";
import { SITE_URL, shareMetadata } from "../seo.config";

const BACKEND = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api";

// Chat apps give up on slow pages, so a sleeping backend must not hold up the
// preview: without an answer in time, the link shows the FaceDeliver name.
async function getEventName(code) {
  try {
    const response = await fetch(`${BACKEND}/guests/events/${encodeURIComponent(code)}`, {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 300 },
    });
    return response.ok ? (await response.json()).event?.name : undefined;
  } catch {
    return undefined;
  }
}

// A shared event link shows the logo and the event's name.
export async function generateMetadata({ searchParams }) {
  const { eventId } = await searchParams;
  const code = typeof eventId === "string" ? eventId.trim() : "";
  const name = code ? await getEventName(code) : undefined;
  return {
    title: "Get your event photos",
    description: "Take one selfie and receive every photo you appear in.",
    robots: { index: false },
    ...shareMetadata({
      title: name,
      url: `${SITE_URL}/register${code ? `?eventId=${encodeURIComponent(code)}` : ""}`,
    }),
  };
}

// Opened by scanning an event's QR code: /register?eventId=CODE
export default async function RegisterPage({ searchParams }) {
  const { eventId } = await searchParams;
  return <RegisterFlow eventCode={typeof eventId === "string" ? eventId.trim() : ""} />;
}
