"use client";
import { useEffect, useRef, useState } from "react";
import type { SwadeshPage6Copy } from "@/engines/SwadeshPage6/SwadeshPage6Story";

function CopyField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value); useEffect(() => setDraft(value), [value]);
  return <label className="property-field"><span>{label}</span><textarea className="contour-points-input" value={draft} placeholder={placeholder} onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} /></label>;
}
export function SwadeshPage6CopyEditor({ value, slotNumber, onChange }: { value: SwadeshPage6Copy; slotNumber?: number; onChange: (value: SwadeshPage6Copy) => void }) {
  const current = useRef(value); current.current = value;
  return <details className="properties-group" aria-label="Page 6 inset text">
    <summary className="properties-group-header">Page 6 — author and inset text</summary>
    <div className="properties-group-body">
      {slotNumber === 1 ? <CopyField label="Quote above editorial label" value={value.topQuote || ""} onCommit={topQuote => onChange({ ...value, topQuote })} /> : null}
      <CopyField label="Top strip" value={value.eyebrow} onCommit={eyebrow => onChange({ ...value, eyebrow })} />
      <CopyField label="Pull quote" value={value.callout} onCommit={callout => onChange({ ...value, callout })} />
      {[2,3,4].includes(slotNumber || 0) ? <>
        <CopyField label="Author name" value={value.authorName || ""} onCommit={authorName => onChange({ ...value, authorName })} />
        <CopyField label="Author biography" value={value.authorBio || ""} onCommit={authorBio => onChange({ ...value, authorBio })} />
        <CopyField label="Author portrait URL" value={value.portraitUrl?.startsWith("data:") ? "" : value.portraitUrl || ""} placeholder={value.portraitUrl?.startsWith("data:") ? "Uploaded portrait" : "Optional author portrait"} onCommit={portraitUrl => onChange({ ...value, portraitUrl })} />
        <label className="property-field"><span>Upload author portrait</span><input type="file" accept="image/*" onChange={event => {
          const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader();
          reader.onload = () => { if (typeof reader.result === "string") onChange({ ...current.current, portraitUrl: reader.result }); }; reader.readAsDataURL(file);
        }} /></label>
      </> : null}
      {slotNumber === 2 ? <CopyField label="Footnote strip" value={value.footnote || ""} onCommit={footnote => onChange({ ...value, footnote })} /> : null}
      {Object.entries(value.panels).map(([key,panel],i) => <div key={key}>
        <CopyField label={`Inset ${i+1} heading or verse`} value={panel.heading} onCommit={heading => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, heading } } })} />
        <CopyField label={`Inset ${i+1} text`} value={panel.body || ""} placeholder="Automatic from article body" onCommit={body => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, body: body.trim() ? body : undefined } } })} />
      </div>)}
    </div>
  </details>;
}
