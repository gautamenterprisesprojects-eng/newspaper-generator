import { NEWSPAPER_FONT_DEFINITIONS } from "@/engines/FontManager/FontManagerEngine";
import "regenerator-runtime/runtime";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { sanitizePdfRenderedText } from "@/engines/PrintPDFEngine/PrintPDFEngine";
import type { ArticleLayout } from "@/types/editor";
import type { PrintPDFFontAsset, PrintPDFFontRole } from "@/engines/PrintPDFEngine/PrintPDFTypes";
import printFontMapping from "../../../public/fonts/sandbox-print/mapping.json";
import {printFontBytes} from "./printResources";

// The existing renderer resolves faces by role. Assign the existing font bytes to
// distinct roles at this boundary so regular/bold and Latin/Indic faces survive.
export const roles: [PrintPDFFontRole, string][] = [["serif", "serif"], ["sans", "Sans"], ["englishBody", "Tinos"], ["bodySerifCondensed", "extra condensed"], ["editorialHeadline", "tiro devanagari hindi"], ["headlineRozha", "Rozha One"], ["headlineRanga", "Ranga"], ["headlineKalam", "Kalam"], ["headlineAmita", "Amita"]];
function plannedFaces(layouts:ArticleLayout[]){
  const result:{style:Record<string,unknown>;face:{source:string;family:string}}[]=[];
  const sourceFor = (style: Record<string, unknown>, text: string) => {
    const family = String(style.fontFamily).split(",")[0].replace(/["']/g, "").trim(), weight = /bold|700|800|900/i.test(String(style.fontStyle)) ? 700 : Number(String(style.fontStyle).match(/\d+/)?.[0] || 400);
    const latin = /[A-Za-z]/.test(text) && !/[\u0900-\u097f]/.test(text);
    const candidates = NEWSPAPER_FONT_DEFINITIONS.filter(f => f.family.toLowerCase() === family.toLowerCase());
    if (latin && /devanagari|rozha|ranga|kalam|amita/i.test(family) || !candidates.length) {
      const serif = !/sans/i.test(family); return { source: serif ? `/fonts/Tinos-${weight >= 700 ? "Bold" : "Regular"}.ttf` : `/fonts/draft-portable/Roboto-${weight >= 700 ? "Bold" : "Regular"}.ttf`, family: serif ? "Tinos" : "Roboto" };
    }
    const definition = candidates.filter(f => f.weight <= weight).sort((a, b) => b.weight - a.weight)[0] || candidates[0];
    return { source: (printFontMapping as Record<string,string>)[definition.source] || definition.source, family: definition.family };
  };
  const visited = new WeakSet<object>();
  const visit = (value: unknown, inheritedText = "") => {
    if (!value || typeof value !== "object") return;
    if (visited.has(value)) return;
    if (Array.isArray(value)) { visited.add(value);value.forEach(v => visit(v, inheritedText)); return; }
    const object = value as Record<string, unknown>, text = typeof object.text === "string" ? object.text : inheritedText;
    if (typeof object.fontFamily === "string" && typeof object.fontSize === "number") {
      // Empty, non-printing native regions must not consume a print-font slot.
      if(!text.trim())return;
      result.push({style:object,face:sourceFor(object,text)});
    }
    visited.add(value);
    Object.values(object).forEach(child => visit(child, text));
  };
  layouts.forEach(layout=>visit(layout));return result;
}
export const sandboxPrintFontSources=(layouts:ArticleLayout[])=>new Set(plannedFaces(layouts).map(p=>p.face.source));
export async function preparePdfFontRoles(layouts: ArticleLayout[]) {
  const faces = new Map<string, { role: PrintPDFFontRole; alias: string; family: string }>();
  for(const {style,face}of plannedFaces(layouts)){
    let assigned=faces.get(face.source);if(!assigned){const role=roles[faces.size];if(!role)throw Error("A single article exceeds the print font capacity.");assigned={role:role[0],alias:role[1],family:face.family};faces.set(face.source,assigned);}style.fontFamily=assigned.alias;
  }
  const fonts: PrintPDFFontAsset[] = await Promise.all([...faces].map(async ([source, face]) => ({ id: `manual-${face.role}`, role: face.role, familyNames: [face.family], data: await printFontBytes(source) })));
  const mono = await printFontBytes("/fonts/CascadiaMono.ttf");
  for (const role of ["serif", "sans", "mono"] as const) if (!fonts.some(f => f.role === role)) fonts.push({ id: `manual-required-${role}`, role, familyNames: ["Cascadia Mono"], data: mono });
  return fonts;
}

/** pdf-lib encodes the native fontkit glyph IDs but omits their positioning.
 * Apply those existing fontkit advances/mark offsets to the emitted text only.
 * Native page geometry, fonts, glyphs, images and composition stay authoritative.
 */
export async function positionPdfGlyphs(bytes: Uint8Array, layouts: ArticleLayout[], assets: PrintPDFFontAsset[]) {
  if (!layouts.length) return bytes;
  type Run = { text: string; glyphs: { id: number; advanceWidth: number }[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[] };
  const fonts = assets.map(asset => ({ role: asset.role, font: fontkit.create(asset.data instanceof Uint8Array ? asset.data : new Uint8Array(asset.data)), runs: new Map<string, Run>() }));
  const byAlias = new Map(roles.map(([role, alias]) => [alias.toLowerCase(), fonts.find(f => f.role === role)]));
  const seen = new WeakSet<object>();
  const collect = (value: unknown) => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) { value.forEach(collect); return; }
    const object = value as { text?: unknown; style?: { fontFamily?: string } };
    if (typeof object.text === "string" && object.style?.fontFamily) {
      const face = byAlias.get(object.style.fontFamily.toLowerCase());
      if (face) {
        const text = sanitizePdfRenderedText(object.text), run = face.font.layout(text);
        const encoded = run.glyphs.map(g => g.id.toString(16).padStart(4, "0")).join("").toUpperCase();
        face.runs.set(encoded, { ...run, text });
      }
    }
    Object.values(object).forEach(collect);
  };
  layouts.forEach(collect);
  const pdf = await PDFDocument.load(bytes), handled = new Set<number>(), widthFonts = new Set<PDFDict>(); let changed = false;
  const number = (n: number) => Number(n.toFixed(6)).toString();
  for (const page of pdf.getPages()) {
    const resources = page.node.Resources()?.lookup(PDFName.of("Font"), PDFDict);
    const pageFonts = new Map<string, typeof fonts[number]>();
    for (const key of resources?.keys() || []) {
      const fontDictionary = resources!.lookup(key, PDFDict), base = fontDictionary.get(PDFName.of("BaseFont"));
      if (!(base instanceof PDFName)) continue;
      const name = base.decodeText(), face = fonts.find(f => name === f.font.postscriptName || name.startsWith(`${f.font.postscriptName}-`));
      if (face?.runs.size) {
        pageFonts.set(key.decodeText(), face);
        const descendants = fontDictionary.lookupMaybe(PDFName.of("DescendantFonts"), PDFArray);
        const cid = descendants?.lookupMaybe(0, PDFDict);
        if (cid && !widthFonts.has(cid)) {
          // Full embedding omits widths for glyphs reached only through GSUB.
          // Their PDF default advance otherwise separates Hindi conjuncts.
          const widths = Array.from({ length: face.font.numGlyphs }, (_, id) => face.font.getGlyph(id).advanceWidth * 1000 / face.font.unitsPerEm);
          cid.set(PDFName.of("W"), pdf.context.obj([0, widths])); widthFonts.add(cid); changed = true;
        }
      }
    }
    const contents = page.node.Contents();
    for (const reference of contents instanceof PDFArray ? contents.asArray() : []) {
      const ref = reference as import("pdf-lib").PDFRef; if (handled.has(ref.objectNumber)) continue; handled.add(ref.objectNumber);
      const stream = pdf.context.lookup(ref); if (!(stream instanceof PDFRawStream)) continue;
      const text = new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode());
      const fixed = text.replace(/\bBT\b[\s\S]*?\bET\b/g, block => {
        const tf = /\/([^\s]+)\s+([\d.+-]+)\s+Tf/.exec(block); if (!tf) return block;
        const face = pageFonts.get(tf[1]); if (!face) return block;
        const size = Number(tf[2]), spacing = Number(/([\d.+-]+)\s+Tc/.exec(block)?.[1] || 0);
        return block.replace(/<([A-Fa-f0-9]+)>\s*Tj/g, (original, encoded: string) => {
          const run = face.runs.get(encoded.toUpperCase()); if (!run) return original;
          const actualText = "FEFF" + run.text.split("").map(c => c.charCodeAt(0).toString(16).padStart(4, "0")).join("").toUpperCase();
          const marked = (operators: string) => `/Span << /ActualText <${actualText}> >> BDC\n${operators}\nEMC`;
          changed = true;
          if (!run.positions.some((p, i) => p.xOffset || p.yOffset || Math.abs(p.xAdvance - run.glyphs[i].advanceWidth) > .001)) return marked(original);
          let pen = 0, cursor = 0, rise = ""; const operators: string[] = [], items: string[] = [];
          const flush = () => { if (items.length) operators.push(`${rise} Ts\n[${items.splice(0).join(" ")}] TJ`); };
          run.glyphs.forEach((glyph, i) => {
            const position = run.positions[i], origin = pen + position.xOffset;
            const adjust = -(origin - cursor) * 1000 / face.font.unitsPerEm;
            const nextRise = number(position.yOffset * size / face.font.unitsPerEm);
            if (rise !== nextRise) { flush(); rise = nextRise; }
            items.push(`${number(adjust)} <${glyph.id.toString(16).padStart(4, "0").toUpperCase()}>`);
            cursor = origin + glyph.advanceWidth + spacing * face.font.unitsPerEm / size;
            pen += position.xAdvance;
          });
          flush();
          return marked(operators.join("\n") + "\n0 Ts");
        });
      });
      if (fixed !== text) pdf.context.assign(ref, pdf.context.flateStream(new TextEncoder().encode(fixed)));
    }
  }
  return changed ? await pdf.save({ useObjectStreams: false }) : bytes;
}
/** Correct only the known invalid round-cap token emitted by legacy dotted
 * dividers. No text, glyphs, images, geometry or shared renderer code changes. */
export async function validatePdfOperators(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes); let changed = false;
  const handled = new Set<number>();
  for (const reference of pdf.getPages().flatMap(page => { const contents = page.node.Contents(); return contents instanceof PDFArray ? contents.asArray() : []; })) {
    const ref = reference as import("pdf-lib").PDFRef; if (handled.has(ref.objectNumber)) continue; handled.add(ref.objectNumber);
    const stream = pdf.context.lookup(ref); if (!(stream instanceof PDFRawStream)) continue;
    const raw = decodePDFRawStream(stream).decode(), text = new TextDecoder("latin1").decode(raw);
    if (/\bRound\s+J\b/.test(text)) {
      // PDF content generated by this renderer is ASCII; glyphs are hex encoded.
      const fixed = text.replace(/\bRound\s+J\b/g, "1 J"); pdf.context.assign(ref, pdf.context.flateStream(new TextEncoder().encode(fixed))); changed = true;
    }
  }
  if (!pdf.getPageCount()) throw new Error("The PDF renderer returned no pages.");
  return changed ? await pdf.save({ useObjectStreams: false }) : bytes;
}
