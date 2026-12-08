"use client";
import { useEffect, useState } from "react";
import type { SwadeshPage5Copy } from "@/engines/SwadeshPage5/SwadeshPage5Story";

function CopyField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <label className="property-field"><span>{label}</span><textarea className="contour-points-input" value={draft} placeholder={placeholder}
    onChange={event => setDraft(event.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} /></label>;
}
export function SwadeshPage5CopyEditor({ value, onChange }: { value: SwadeshPage5Copy; onChange: (value: SwadeshPage5Copy) => void }) {
  return <details className="properties-group" aria-label="Page 5 inset text">
    <summary className="properties-group-header">Page 5 — inset text</summary>
    <div className="properties-group-body">
      <CopyField label="Top strip" value={value.eyebrow} onCommit={eyebrow => onChange({ ...value, eyebrow })} />
      <CopyField label="Highlight" value={value.callout} onCommit={callout => onChange({ ...value, callout })} />
      {Object.entries(value.panels).map(([key, panel], i) => <div key={key}>
        <CopyField label={`Inset ${i + 1} heading`} value={panel.heading} onCommit={heading => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, heading } } })} />
        <CopyField label={`Inset ${i + 1} text`} value={panel.body || ""} placeholder="Automatic from article body" onCommit={body => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, body: body.trim() ? body : undefined } } })} />
      </div>)}
    </div>
  </details>;
}
