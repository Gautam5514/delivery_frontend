"use client";

import { useState } from "react";
import Image from "next/image";

/** Fills its parent, which must be round, positioned and hide what overflows. Shows `fallback` without a picture or when it does not load. */
export default function Avatar({ src, alt, sizes, fallback }) {
  const [broken, setBroken] = useState(null);
  if (!src || broken === src) return fallback;
  return <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" onError={() => setBroken(src)} />;
}
