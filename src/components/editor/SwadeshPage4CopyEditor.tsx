"use client";
import { useEffect, useRef, useState } from "react";
import type { SwadeshPage4Copy } from "@/engines/SwadeshPage4/SwadeshPage4Story";
import { PAGE4_PORTRAITS, PAGE4_ZODIAC } from "@/engines/SwadeshPage4/SwadeshPage4Geometry";
import { applyPage4Horoscope, loadPage4Horoscope } from "@/engines/SwadeshPage4/SwadeshPage4Rail";

function CopyField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (value: string) => void }) {
  const [draft,setDraft] = useState(value); useEffect(() => setDraft(value),[value]);
  return <label className="property-field"><span>{label}</span><textarea className="contour-points-input" value={draft} placeholder={placeholder} onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} /></label>;
}
export function SwadeshPage4CopyEditor({ value, slotNumber, onChange }: { value: SwadeshPage4Copy; slotNumber?: number; onChange: (value: SwadeshPage4Copy) => void }) {
  const [loading,setLoading] = useState(false), [error,setError] = useState("");
  const current = useRef(value); current.current = value;
  const rail = value.rail;
  return <details className="properties-group" aria-label="Page 4 inset text">
    <summary className="properties-group-header">Page 4 — {rail ? "Panchang and horoscope" : "inset text"}</summary>
    <div className="properties-group-body">
      {rail ? <>
        <CopyField label="Panchang date" value={rail.panchangDate} onCommit={panchangDate => onChange({ ...value, rail: { ...rail, panchangDate } })} />
        <CopyField label="Calendar heading" value={rail.calendarHeading} onCommit={calendarHeading => onChange({ ...value, rail: { ...rail, calendarHeading } })} />
        <CopyField label="Calendar details" value={rail.calendarText} onCommit={calendarText => onChange({ ...value, rail: { ...rail, calendarText } })} />
        <CopyField label="Planet heading" value={rail.planetsHeading} onCommit={planetsHeading => onChange({ ...value, rail: { ...rail, planetsHeading } })} />
        <CopyField label="Planet details" value={rail.planetsText} onCommit={planetsText => onChange({ ...value, rail: { ...rail, planetsText } })} />
        <CopyField label="Horoscope title/date" value={rail.horoscopeTitle} onCommit={horoscopeTitle => onChange({ ...value, rail: { ...rail, horoscopeTitle } })} />
        <button type="button" disabled={loading} onClick={async () => {
          const expected = JSON.stringify(value); setLoading(true); setError("");
          try { const payload = await loadPage4Horoscope(); if (JSON.stringify(current.current) === expected) onChange({ ...value, rail: applyPage4Horoscope(rail,payload) }); }
          catch { setError("The current horoscope could not be loaded. Your existing text is preserved."); }
          finally { setLoading(false); }
        }}>{loading ? "Loading…" : "Load latest horoscope"}</button>
        {error ? <p role="status">{error}</p> : null}
        {PAGE4_ZODIAC.map((sign,i) => <CopyField key={sign} label={sign} value={rail.readings[i] || ""} onCommit={text => onChange({ ...value, rail: { ...rail, readings: rail.readings.map((v,j) => i === j ? text : v) } })} />)}
      </> : <>
        <CopyField label="Top strip" value={value.eyebrow} onCommit={eyebrow => onChange({ ...value, eyebrow })} />
        <CopyField label="Highlight" value={value.callout} onCommit={callout => onChange({ ...value, callout })} />
        {slotNumber === 1 ? <CopyField label="Author above headline" value={value.authorName || ""} onCommit={authorName => onChange({ ...value, authorName })} /> : null}
        {Object.entries(value.panels).map(([key,panel],i) => <div key={key}>
          <CopyField label={`Inset ${i+1} heading`} value={panel.heading} onCommit={heading => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, heading } } })} />
          <CopyField label={`Inset ${i+1} text`} value={panel.body || ""} placeholder="Automatic from article body" onCommit={body => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, body: body.trim() ? body : undefined } } })} />
          {PAGE4_PORTRAITS[key] && slotNumber === 2 ? <>
            <CopyField label={`Inset ${i+1} attribution`} value={panel.author || ""} onCommit={author => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, author } } })} />
            <CopyField label={`Inset ${i+1} portrait URL`} value={panel.portraitUrl?.startsWith("data:") ? "" : panel.portraitUrl || ""} placeholder={panel.portraitUrl?.startsWith("data:") ? "Uploaded portrait" : "Optional portrait"} onCommit={portraitUrl => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, portraitUrl } } })} />
            <label className="property-field"><span>Upload portrait</span><input type="file" accept="image/*" onChange={event => {
              const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader();
              reader.onload = () => { const latest = current.current; if (typeof reader.result === "string" && latest.panels[key]) onChange({ ...latest, panels: { ...latest.panels, [key]: { ...latest.panels[key], portraitUrl: reader.result } } }); };
              reader.readAsDataURL(file);
            }} /></label>
          </> : null}
        </div>)}
      </>}
    </div>
  </details>;
}
