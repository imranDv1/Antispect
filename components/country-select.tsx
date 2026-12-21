"use client";

import CountryFlag from "@/components/country-flag";
import {
  ANY_COUNTRY,
  COUNTRIES_BY_CONTINENT,
  type Country,
} from "@/lib/countries";
import { useEffect, useRef, useState } from "react";

type CountrySelectProps = {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
};

const ALL_COUNTRIES: Country[] = COUNTRIES_BY_CONTINENT.flatMap(
  (group) => group.countries,
);

export default function CountrySelect({
  value,
  onChange,
  disabled = false,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected =
    value === "ANY"
      ? ANY_COUNTRY
      : (ALL_COUNTRIES.find((country) => country.code === value) ?? null);

  const isOpen = open && !disabled;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const choose = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative w-32 sm:w-40">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center gap-2 rounded-none border border-white/15 bg-white/5 px-2 text-[0.6875rem] font-medium text-white outline-none transition hover:bg-white/10 focus-visible:border-[#9ae600]/60 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <CountryFlag code={value} className="size-4" />

        <span className="min-w-0 flex-1 truncate text-left">
          {selected?.label ?? value}
        </span>

        <svg
          className={`size-3 shrink-0 text-white/50 transition-transform ${isOpen ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen ? (
        <div
          role="listbox"
          aria-label="Choose a country"
          className="absolute right-0 top-full z-50 mt-1 max-h-72 w-60 overflow-y-auto overscroll-contain rounded-md border border-white/15 bg-neutral-900 py-1 shadow-xl shadow-black/50"
        >
          <button
            type="button"
            role="option"
            aria-selected={value === "ANY"}
            onClick={() => choose("ANY")}
            className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-white/10 ${
              value === "ANY" ? "text-[#9ae600]" : "text-white/80"
            }`}
          >
            <CountryFlag code="ANY" className="size-4" />
            <span className="flex-1 truncate">Any country</span>
          </button>

          {COUNTRIES_BY_CONTINENT.map((group) => (
            <div key={group.continent}>
              <p className="sticky top-0 border-y border-white/5 bg-neutral-900 px-3 py-1.5 text-[0.625rem] font-bold uppercase tracking-[0.12em] text-white/40">
                {group.continent}
              </p>

              {group.countries.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  role="option"
                  aria-selected={value === country.code}
                  onClick={() => choose(country.code)}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-white/10 ${
                    value === country.code ? "text-[#9ae600]" : "text-white/80"
                  }`}
                >
                  <CountryFlag code={country.code} className="size-4" />
                  <span className="min-w-0 flex-1 truncate">
                    {country.label}
                  </span>
                  {value === country.code ? (
                    <svg
                      className="size-3 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m5 12 5 5L20 7" />
                    </svg>
                  ) : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
