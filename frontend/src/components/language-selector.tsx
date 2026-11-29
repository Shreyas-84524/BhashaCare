"use client";

import { Globe } from "lucide-react";
import { LANGUAGES } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LanguageSelector({
  value,
  onChange,
  label = "Language",
  compact = false,
  className,
}: {
  value: LanguageCode;
  onChange: (code: LanguageCode) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <label className={cn("bc-lang-picker", compact && "is-compact", className)}>
      <Globe size={15} aria-hidden="true" />
      <span className={compact ? "sr-only" : undefined}>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={event => onChange(event.target.value as LanguageCode)}
      >
        {LANGUAGES.map(lang => (
          <option key={lang.code} value={lang.code}>
            {lang.name} ({lang.nativeName})
          </option>
        ))}
      </select>
    </label>
  );
}
