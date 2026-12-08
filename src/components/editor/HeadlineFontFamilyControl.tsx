"use client";

import { NEWSPAPER_FONT_FAMILIES } from "@/engines/FontManager/FontManagerEngine";

export function HeadlineFontFamilyControl({ value, text, disabled, onChange }: {
  value?: string;
  text: string;
  disabled?: boolean;
  onChange: (family: string | undefined) => void;
}) {
  // Only offer bundled faces with matching print support. Tinos has no Hindi
  // glyphs, so offering it for Hindi would silently display a fallback face.
  const options = Object.entries(NEWSPAPER_FONT_FAMILIES).filter(([role]) =>
    role !== "bodySerifCondensed" && (role !== "englishBody" || !/[\u0900-\u097f]/u.test(text)),
  );

  return (
    <select aria-label="Headline font family" disabled={disabled} value={value ?? ""}
      onChange={event => onChange(event.target.value || undefined)}>
      <option value="">Default font</option>
      {options.map(([role, family]) => (
        <option key={role} value={family}>
          {NEWSPAPER_FONT_FAMILIES[role as keyof typeof NEWSPAPER_FONT_FAMILIES]}
        </option>
      ))}
    </select>
  );
}
