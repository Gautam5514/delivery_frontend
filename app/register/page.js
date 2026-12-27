import RegisterFlow from "./RegisterFlow";

export const metadata = {
  title: "Get your event photos",
  description: "Take one selfie and receive every photo you appear in.",
  robots: { index: false },
};

// Opened by scanning an event's QR code: /register?eventId=CODE
export default async function RegisterPage({ searchParams }) {
  const { eventId } = await searchParams;
  return <RegisterFlow eventCode={typeof eventId === "string" ? eventId.trim() : ""} />;
}
