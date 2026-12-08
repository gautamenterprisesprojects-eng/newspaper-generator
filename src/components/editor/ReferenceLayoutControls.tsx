"use client";
import { useEffect, useState } from "react";
import type { ArticleData, ArticleLayout, ArticleTextStyle, EditorObjectType } from "@/types/editor";
import type { ReferenceEdits } from "@/engines/ReferenceEditing/ReferenceEditingTypes";
import { getReferenceObjectBlock, getReferenceTextContent, getReferenceTextEdit, referenceImageKey, referenceImageParts, referenceTextBlocks, referenceTextIndex, withReferenceImage, withReferenceObject, withReferenceHorizontalScale } from "@/engines/ReferenceEditing/ReferenceEditingModel";
import { HorizontalScaleControl } from "./HorizontalScaleControl";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";

function NumberField({ label, value, min = 0, max = 5000, onCommit }: { label: string; value: number; min?: number; max?: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(Math.round(value * 1000) / 1000)), [value]);
  const commit = () => { const number = Number(draft); if (draft.trim() && Number.isFinite(number) && number >= min && number <= max && number !== value) onCommit(number); else setDraft(String(value)); };
  return <label className="property-field"><span>{label}</span><input type="number" value={draft} min={min} max={max} step="0.1" onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>;
}
function CopyField({ value, onCommit, label = "Inset text" }: { value: string; onCommit: (value: string) => void; label?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <textarea aria-label={label} className="contour-points-input" value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== value) onCommit(draft); }} />;
}

export function ReferenceLayoutControls({ layout, data, selected, onSelect, onChange }: { layout: ArticleLayout; data: ArticleData; selected: EditorObjectType; onSelect: (type: EditorObjectType) => void; onChange: (edits: ReferenceEdits) => void }) {
  const blocks = referenceTextBlocks(layout), main = layout.referenceMainImage ?? (layout.image ? { key: "main", label: "Main photo", frame: layout.image } : null), parts = [...(main ? [main] : []), ...referenceImageParts(layout)], selectedIndex = referenceTextIndex(selected), selectedKey = selected === "image" ? "main" : referenceImageKey(selected);
  const [fileError, setFileError] = useState("");
  const selectedBlock = getReferenceObjectBlock(layout, selected);
  const textSelected = ["headline", "subheadline", "body", "byline", "caption", "credit", "source", "kicker", "strap"].some(key => selected === key) || selected.startsWith("referenceText:") || selected.startsWith("referenceBody:");
  const style = (patch: Partial<ArticleTextStyle>) => onChange(withReferenceObject(data, selected, { style: { ...getReferenceTextEdit(data, selected)?.style, ...patch } }));
  return <details className="properties-group" aria-label="Layout content" open>
    <summary className="properties-group-header">Layout content</summary>
    <div className="properties-group-body">
      {textSelected ? <div className="property-field">
        <span>Horizontal scale (%)</span><HorizontalScaleControl value={data.referenceEdits?.horizontalScale?.[selected] ?? 100}
          onChange={value => onChange(withReferenceHorizontalScale(data, selected, value, layout))} />
      </div> : null}
      {selected === "body" ? <NumberField label="Text columns" value={data.referenceEdits?.bodyColumns ?? layout.metrics.columnCount} min={1} max={8} onCommit={bodyColumns => onChange({ ...(data.referenceEdits ?? { version: 1, fields: [] }), bodyColumns: Math.round(bodyColumns) })} /> : null}
      {blocks.map((block, i) => <div key={i}>
        <button type="button" className={selectedIndex === i ? "active" : ""} onClick={() => onSelect(`referenceText:${i}`)}>Inset text {i + 1}</button>
        {selectedIndex === i ? <CopyField value={richTextToPlainText(data.referenceEdits?.text?.[i]?.content ?? block.text)} onCommit={content => onChange(withReferenceObject(data, `referenceText:${i}`, { content }))} /> : null}
      </div>)}
      {(layout.referenceBodyStreams ?? []).map(stream => {
        const type = `referenceBody:${stream.key}` as EditorObjectType;
        return <div key={stream.key}>
          <button type="button" className={selected === type ? "active" : ""} onClick={() => onSelect(type)}>{stream.label}</button>
          {selected === type ? <CopyField label={stream.label} value={richTextToPlainText(getReferenceTextContent(data, layout, type))} onCommit={content => onChange(withReferenceObject(data, type, { content }))} /> : null}
        </div>;
      })}
      {selectedBlock ? <>
        <NumberField label="Inset font size" value={selectedBlock.style.fontSize} min={1} max={200} onCommit={fontSize => style({ fontSize })} />
        <NumberField label="Inset line spacing" value={selectedBlock.style.lineHeight} min={.5} max={5} onCommit={lineHeight => style({ lineHeight })} />
        <label className="property-field"><span>Inset alignment</span><select value={getReferenceTextEdit(data, selected)?.style?.align ?? selectedBlock.style.align ?? "left"} onChange={e => style({ align: e.target.value as ArticleTextStyle["align"] })}>{["left", "center", "right", "justify"].map(align => <option key={align}>{align}</option>)}</select></label>
      </> : null}
      {parts.map(part => {
        const edit = data.referenceEdits?.images?.[part.key], crop = edit?.crop ?? part.frame.crop ?? { x: 0, y: 0, zoom: 1, rotation: 0, opacity: 1 };
        const change = (patch: NonNullable<ReferenceEdits["images"]>[string]) => onChange(withReferenceImage(data, part.key, patch));
        const restore = () => { const images = { ...data.referenceEdits?.images }; delete images[part.key]; onChange({ ...(data.referenceEdits ?? { version: 1, fields: [] }), images }); };
        return <div key={part.key}>
          <button type="button" className={selectedKey === part.key ? "active" : ""} onClick={() => onSelect(part.key === "main" ? "image" : `referenceImage:${part.key}`)}>{part.label}</button>
          {selectedKey === part.key ? <>
            <label className="property-field"><span>Replace {part.label.toLowerCase()}</span><input type="file" accept="image/*" onChange={async e => {
              const input = e.currentTarget, file = input.files?.[0]; if (!file) return;
              setFileError("");
              try {
                if (!file.type.startsWith("image/")) throw Error("Choose an image file.");
                const source = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error("Image could not be read.")); reader.readAsDataURL(file); });
                const image = new Image(); image.src = source; await image.decode();
                change({ source, hidden: false });
              } catch (error) { setFileError(error instanceof Error ? error.message : "Image could not be loaded."); }
              input.value = "";
            }} /></label>
            {edit ? <button type="button" onClick={restore}>Restore original {part.label.toLowerCase()}</button> : null}
            <label className="property-field"><span>Show photo</span><input type="checkbox" checked={!part.hidden} onChange={e => { if (e.target.checked && part.artwork && !edit?.source && !edit?.crop) restore(); else change({ hidden: !e.target.checked }); }} /></label>
            {(!part.artwork ? (["x", "y", "width", "height"] as const) : []).map(key => <NumberField key={key} label={`Photo ${key}`} value={part.frame[key]} min={key === "width" || key === "height" ? 1 : 0} onCommit={value => change({ rect: { ...edit?.rect, [key]: value } })} />)}
            <NumberField label="Photo zoom" value={crop.zoom} min={.1} max={8} onCommit={zoom => change({ crop: { ...crop, zoom } })} />
            <NumberField label="Photo crop X" value={crop.x} min={-4} max={4} onCommit={x => change({ crop: { ...crop, x } })} />
            <NumberField label="Photo crop Y" value={crop.y} min={-4} max={4} onCommit={y => change({ crop: { ...crop, y } })} />
            <NumberField label="Photo opacity" value={crop.opacity ?? 1} min={0} max={1} onCommit={opacity => change({ crop: { ...crop, opacity } })} />
          </> : null}
        </div>;
      })}
      {fileError ? <p role="alert">{fileError}</p> : null}
    </div>
  </details>;
}
