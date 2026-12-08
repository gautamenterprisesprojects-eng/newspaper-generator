"use client";
import { useEffect, useRef, useState } from "react";
import { SWADESH_PAGE1_EXTRA_PHOTOS } from "@/engines/SwadeshPage1/SwadeshPage1Geometry";
import type { SwadeshPage1Copy } from "@/engines/SwadeshPage1/SwadeshPage1Story";

function CopyField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <label className="property-field"><span>{label}</span><textarea className="contour-points-input" value={draft} placeholder={placeholder}
    onChange={event => setDraft(event.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} /></label>;
}
export function SwadeshPage1CopyEditor({ value, slotNumber, onChange }: { slotNumber?: number; value: SwadeshPage1Copy; onChange: (value: SwadeshPage1Copy) => void }) {
  const current=useRef(value);current.current=value;
  return <details className="properties-group" aria-label="Page 1 inset text">
    <summary className="properties-group-header">Page 1 — inset text</summary>
    <div className="properties-group-body">
      {slotNumber===1?<CopyField label="Edition details below masthead" value={value.editionDetails||""} onCommit={editionDetails=>onChange({...value,editionDetails})}/>:null}
      {slotNumber===11?<CopyField label="Ribbon label" value={value.ribbonLabel??'समाचार'} onCommit={ribbonLabel=>onChange({...value,ribbonLabel})}/>:null}
      {Object.keys(SWADESH_PAGE1_EXTRA_PHOTOS[slotNumber||0]||{}).map(key=><div key={key}>
        <CopyField label={`Additional photo: ${key}`} value={value.photos?.[key]?.source.startsWith('data:')?'':value.photos?.[key]?.source||''} placeholder={value.photos?.[key]?.source.startsWith('data:')?'Uploaded photo':'Optional image URL'} onCommit={source=>onChange({...value,photos:{...value.photos,[key]:{...value.photos?.[key],source}}})}/>
        <label className="property-field"><span>Upload additional photo</span><input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')onChange({...current.current,photos:{...current.current.photos,[key]:{...current.current.photos?.[key],source:reader.result}}});};reader.readAsDataURL(file);}}/></label>
        <button type="button" onClick={()=>onChange({...value,photos:{...value.photos,[key]:{source:''}}})}>Remove photo</button>
      </div>)}
      {slotNumber===10?['main','second','third'].map(key=><CopyField key={key} label={`Photo caption: ${key}`} value={value.photos?.[key]?.caption||''} onCommit={caption=>onChange({...value,photos:{...value.photos,[key]:{source:value.photos?.[key]?.source||'',caption}}})}/>):null}
      {[1,3,6,7,10,11].includes(slotNumber||0)?<CopyField label="Top strip" value={value.eyebrow} onCommit={eyebrow => onChange({ ...value, eyebrow })} />:null}
      {slotNumber===7?<CopyField label="Highlight" value={value.callout} onCommit={callout => onChange({ ...value, callout })} />:null}
      {Object.entries(value.panels).map(([key, panel], i) => <div key={key}>
        {!['quote1','quote2','caption'].includes(key)?<CopyField label={`Inset ${i + 1} heading`} value={panel.heading} onCommit={heading => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, heading } } })} />:null}
        {!key.startsWith('bullet')?<CopyField label={`Inset ${i + 1} text`} value={panel.body || ""} placeholder="Automatic from article body" onCommit={body => onChange({ ...value, panels: { ...value.panels, [key]: { ...panel, body: body.trim() ? body : undefined } } })} />:null}
      </div>)}
    </div>
  </details>;
}
