"use client";
import { useEffect, useState } from "react";

export function HorizontalScaleControl({ value = 100, onChange }: { value?: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(Math.round(value * 100) / 100)), [value]);
  const apply = (next: number) => {
    if (!Number.isFinite(next) || next < 25 || next > 400) { setDraft(String(value)); return; }
    setDraft(String(next)); if (next !== value) onChange(next);
  };
  return <div aria-label="Condense and extend text" onKeyDown={event => {
    if ((event.ctrlKey || event.metaKey) && (["[", "]"].includes(event.key) || ["BracketLeft", "BracketRight"].includes(event.code))) {
      event.preventDefault(); event.stopPropagation();
      apply(Math.max(25, Math.min(400, value + (event.code === "BracketLeft" || event.key === "[" ? -1 : 1) * (event.altKey ? 1 : 5))));
    }
  }}>
    <div className="font-size-control" style={{ display: "grid", gridTemplateColumns: "auto minmax(55px,1fr) auto", gap: 6 }}>
      <button type="button" aria-label="Condense text" title="Condense 5%; Alt for 1%" onClick={event => apply(Math.max(25, value - (event.altKey ? 1 : 5)))}>Condense</button>
      <input aria-label="Horizontal scale percent" type="number" min={25} max={400} step={1} value={draft}
        onChange={event => setDraft(event.target.value)} onBlur={() => draft.trim() ? apply(Number(draft)) : setDraft(String(value))}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } if (event.key === "Escape") setDraft(String(value)); }} />
      <button type="button" aria-label="Extend text" title="Extend 5%; Alt for 1%" onClick={event => apply(Math.min(400, value + (event.altKey ? 1 : 5)))}>Extend</button>
    </div>
    <button type="button" onClick={() => apply(100)} aria-label="Reset horizontal scale">Reset to 100%</button>
  </div>;
}
