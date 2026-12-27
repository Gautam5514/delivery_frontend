// Central SEO configuration. Update SITE_URL to your final production domain.
// Set NEXT_PUBLIC_SITE_URL in your environment to override per deploy.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://facedeliver.shop"
).replace(/\/$/, "");

export const SITE_NAME = "FaceDeliver";

export const SITE_DESCRIPTION =
  "FaceDeliver uses AI face recognition to instantly deliver event photos to every guest. QR-code galleries for weddings, schools, college fests, corporate events and more.";

// What people see when a link is shared (WhatsApp, Instagram, iMessage...):
// the logo and one short line. Search engines still get SITE_DESCRIPTION.
// Chat apps cache the picture by address: to change it, use a new file name.
export const SHARE_TEXT = "Your event photos, found with one selfie.";
export const OG_IMAGE = {
  url: "/share-logo.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "FaceDeliver logo",
};

export const shareMetadata = ({ title = SITE_NAME, url = SITE_URL, image, ...openGraph } = {}) => ({
  openGraph: {
    type: "website",
    url,
    siteName: SITE_NAME,
    title,
    description: SHARE_TEXT,
    images: [image ? { url: image } : OG_IMAGE],
    ...openGraph,
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: SHARE_TEXT,
    images: [image || OG_IMAGE],
  },
});

export const SITE_KEYWORDS = [
  "event photo delivery",
  "AI face recognition photos",
  "face matching photo app",
  "QR code photo gallery",
  "wedding photo sharing app",
  "school event photos",
  "corporate event photo delivery",
  "share event photos with guests",
  "photographer photo delivery software",
  "FaceDeliver",
];

// Used for canonical URLs. Pass a leading-slash path, e.g. "/services".
export const canonical = (path = "/") =>
  `${SITE_URL}${path === "/" ? "" : path}`;

// Helper to build a complete metadata object for a page.
export function buildMetadata({
  title,
  description,
  path = "/",
  image,
  keywords,
  type = "website",
  publishedTime,
  authors,
}) {
  const url = canonical(path);
  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    ...(authors?.length ? { authors: authors.map((name) => ({ name })) } : {}),
    alternates: { canonical: url },
    ...shareMetadata({
      title,
      url,
      image,
      type,
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && authors?.length ? { authors } : {}),
    }),
  };
}
