"use client";

import { useState } from "react";
import { countryLabel, flagSrc } from "@/lib/countries";

type CountryFlagProps = {
  code?: string | null;
  className?: string;
  width?: 40 | 80;
};

function GlobeIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3Z" />
    </svg>
  );
}

export default function CountryFlag({
  code,
  className = "size-4",
  width = 40,
}: CountryFlagProps) {
  const [failed, setFailed] = useState(false);
  const src = flagSrc(code, width);
  const label = countryLabel(code);

  if (!src || failed) {
    return <GlobeIcon className={className} />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={label}
      title={label}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 rounded-[2px] object-cover shadow-sm ring-1 ring-black/10`}
    />
  );
}
