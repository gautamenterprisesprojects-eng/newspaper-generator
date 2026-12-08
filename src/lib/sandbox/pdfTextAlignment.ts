import fontkit from "@pdf-lib/fontkit";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";
import { sanitizePdfRenderedText } from "@/engines/PrintPDFEngine/PrintPDFEngine";
import type { ArticleLayout, ArticleLayoutTextLine } from "@/types/editor";
import type { PrintPDFFontAsset } from "@/engines/PrintPDFEngine/PrintPDFTypes";
import { roles } from "./pdfCompatibility";

/** Capture the actual preview ink before PDF role aliases replace CSS families. */
export function captureSandboxPdfInk(layouts: ArticleLayout[]) {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("Print text could not be measured.");
  const records: { run: ArticleLayoutTextLine; top: number }[] = [], seen = new WeakSet<object>();
  const semanticBody=new WeakSet<object>(layouts.flatMap(layout=>layout.body.columns.flatMap(column=>column.lines.filter(line=>line.sandboxTextScaleX!==undefined))));
  const line = (value: ArticleLayoutTextLine,body=false) => {
    body=body||semanticBody.has(value);
    if (seen.has(value)) return; seen.add(value);
    if (value.segments?.length) {
      // Use the native per-segment path: it preserves the preview's positions
      // instead of the legacy byline path's separate centred baseline.
      for (const segment of value.segments) {
        if (segment.role === "byline-dot") { segment.sandboxBylineDot=true;delete segment.role; continue; }
        line(segment as ArticleLayoutTextLine,body);
      }
      return;
    }
    if (!value.text?.trim()) return;
    context.font = createCanvasFontString(value.style.fontFamily, value.style.fontSize, value.style.fontStyle);
    if(body){context.textBaseline="alphabetic";records.push({run:value,top:value.y+value.style.fontSize*.78-context.measureText(value.text).actualBoundingBoxAscent});return;}
    context.textBaseline = "top";
    const display = /[\u0900-\u097f]/u.test(value.text) && (value.style.fontSize >= 13 || /\b(600|700|800|900|bold)\b/i.test(value.style.fontStyle ?? "") || Boolean(value.style.backgroundColor && value.style.backgroundColor !== "transparent"));
    const shift = display ? Math.min(4,Math.max(2,value.style.fontSize*.1)) : 0;
    records.push({ run: value, top: value.y + shift - context.measureText(value.text).actualBoundingBoxAscent });
  };
  const visited = new WeakSet<object>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object" || visited.has(value)) return; visited.add(value);
    if (Array.isArray(value)) { value.forEach(visit); return; }
    const object = value as Record<string, unknown>;
    for (const key of ["lineBoxes", "lines"]) if (Array.isArray(object[key]))
      for (const item of object[key]) if (item?.style && typeof item.text === "string" && typeof item.y === "number") line(item);
    Object.values(object).forEach(visit);
  };
  layouts.forEach(visit); return records;
}

/** Correct Sandbox PDF text origins only. Native frames, copyfit and renderer
 * remain authoritative; each embedded face supplies its positioned glyph ink. */
export function alignSandboxPdfText(records: ReturnType<typeof captureSandboxPdfInk>, assets: PrintPDFFontAsset[]) {
  const faces = new Map(roles.map(([role, alias]) => {
    const asset = assets.find(a => a.role === role);
    return [alias.toLowerCase(), asset ? fontkit.create(asset.data instanceof Uint8Array ? asset.data : new Uint8Array(asset.data)) : null] as const;
  }));
  for (const { run, top } of records) {
    const face = faces.get(run.style.fontFamily.toLowerCase()); if (!face) continue;
    const text = sanitizePdfRenderedText(run.text), shaped = face.layout(text);
    let size = run.style.fontSize;
    const naturalWidth = shaped.glyphs.reduce((sum, glyph) => sum + glyph.advanceWidth, 0) * size / face.unitsPerEm;
    if ((run as ArticleLayoutTextLine & { constrainWidth?: boolean }).constrainWidth && run.width > 0 && naturalWidth > run.width)
      size = Math.max(size * .74, size * run.width / Math.max(1, naturalWidth));
    const maxY = Math.max(...shaped.glyphs.map((g, i) => g.bbox.maxY + shaped.positions[i].yOffset));
    if (!Number.isFinite(maxY)) continue;
    const display = /[\u0900-\u097f]/u.test(text) && (size >= 13 || /\b(600|700|800|900|bold)\b/i.test(run.style.fontStyle ?? "") || Boolean(run.style.backgroundColor && run.style.backgroundColor !== "transparent"));
    const safety = display ? Math.min(6, Math.max(2.2, size * .16)) + Math.min(4, Math.max(2, size * .1)) : 0;
    const height = run.height ?? size;
    run.y = top + maxY * size / face.unitsPerEm - height + Math.max(0, (height - size) / 2) - safety;
  }
}
