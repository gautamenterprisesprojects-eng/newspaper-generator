import type { ArchiveFontSource } from "./DraftArchiveTypes";
import { mobileDraftFontSources } from "./DraftMobileFonts";

/** These font bytes stay in memory until written into a downloaded document. */
const supplied: ArchiveFontSource[] = [];
export class DraftFontRequiredError extends Error {
  constructor(public families: string[]) {
    super(`Unable to include the required fonts automatically: ${families.join(", ")}. Allow access to these fonts in your browser before saving a complete draft.`);
    this.name = "DraftFontRequiredError";
  }
}

/** SFNT table bounds and OS/2 embedding flags are checked without subsetting. */
async function readArchiveFont(blob: Blob) {
  const bytes = await blob.arrayBuffer(), view = new DataView(bytes);
  const bad = () => new Error("Choose a complete TrueType (.ttf) or OpenType (.otf) font file.");
  const check = (start: number, size: number) => { if (start < 0 || size < 0 || start + size > bytes.byteLength) throw bad(); };
  check(0, 12);
  if (![0x00010000, 0x4f54544f, 0x74727565].includes(view.getUint32(0))) throw bad();
  const tables = new Map<string, { start: number; size: number }>();
  const count = view.getUint16(4); check(12, count * 16);
  for (let i = 0; i < count; i++) {
    const p = 12 + i * 16, name = String.fromCharCode(...new Uint8Array(bytes, p, 4));
    const start = view.getUint32(p + 8), size = view.getUint32(p + 12); check(start, size); tables.set(name, { start, size });
  }
  const os = tables.get("OS/2"), names = tables.get("name");
  if (!os || os.size < 64 || !names || names.size < 6) throw bad();
  const embeddingFlags = view.getUint16(os.start + 8);
  // Preview/print-only and restricted fonts cannot be used in an editable archive.
  if ((embeddingFlags & 0x0202) || ((embeddingFlags & 4) && !(embeddingFlags & 8))) {
    throw new Error("This font does not permit embedding in an editable draft. Choose an embeddable font.");
  }
  const nameCount = view.getUint16(names.start + 2), stringStart = names.start + view.getUint16(names.start + 4);
  check(names.start + 6, nameCount * 12);
  const values = new Map<number, string>();
  for (let i = 0; i < nameCount; i++) {
    const p = names.start + 6 + i * 12, platform = view.getUint16(p), id = view.getUint16(p + 6);
    const length = view.getUint16(p + 8), start = stringStart + view.getUint16(p + 10); check(start, length);
    if (start < names.start || start + length > names.start + names.size) throw bad();
    const text = new TextDecoder(platform === 0 || platform === 3 ? "utf-16be" : "windows-1252").decode(new Uint8Array(bytes, start, length)).replace(/\0/g, "").trim();
    if (!values.has(id) || (platform === 3 && view.getUint16(p + 4) === 0x0409)) values.set(id, text);
  }
  const family = values.get(16) || values.get(1);
  if (!family) throw bad();
  let weight = String(view.getUint16(os.start + 4));
  const variations = tables.get("fvar");
  if (variations && variations.size >= 16) {
    const start = variations.start + view.getUint16(variations.start + 4), axes = view.getUint16(variations.start + 8), size = view.getUint16(variations.start + 10);
    if (size < 20 || start + axes * size > variations.start + variations.size) throw bad();
    for (let i = 0; i < axes; i++) {
      const p = start + i * size;
      if (view.getUint32(p) === 0x77676874) {
        const min = view.getInt32(p + 4) / 65536, max = view.getInt32(p + 12) / 65536;
        if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 1000 || min > max) throw bad();
        weight = `${min} ${max}`;
      }
    }
  }
  return { family, cssFamily: values.get(1) || family, postscriptName: values.get(6) || "", fullName: values.get(4) || "", weight, style: view.getUint16(os.start + 62) & 1 ? "italic" : "normal",
    embeddingFlags, copyright: values.get(0) || "", license: values.get(13) || "", licenseUrl: values.get(14) || "" };
}

const inspected = new WeakMap<Blob, ReturnType<typeof readArchiveFont>>();
export function inspectArchiveFont(blob: Blob) {
  if (!inspected.has(blob)) inspected.set(blob, readArchiveFont(blob));
  return inspected.get(blob)!;
}

export async function supplyDraftFontFiles(files: Iterable<Blob>) {
  for (const blob of files) {
    const info = await inspectArchiveFont(blob);
    // Windows can give Arial Narrow the same typographic family as Arial.
    // The local-font API can report that shared family too. Use the font's
    // Windows/CSS family name so a condensed face never replaces the normal one.
    const family = info.cssFamily;
    const faces = [{ family, weight: info.weight, style: info.style, blob },
      ...[info.postscriptName, info.fullName].filter(name => name && name !== family).map(family => ({ family, weight: "400", style: "normal", blob }))];
    for (const face of faces) {
      const index = supplied.findIndex(f => f.family === face.family && f.weight === face.weight && f.style === face.style);
      if (index >= 0) supplied[index] = face; else supplied.push(face);
    }
  }
}

type LocalFont = { family: string; fullName?: string; postscriptName?: string; blob: () => Promise<Blob> };
type LocalFontWindow = Window & { queryLocalFonts?: () => Promise<LocalFont[]> };
let localFonts: Promise<LocalFont[]> | undefined;
export function canReadLocalDraftFonts() { return typeof (window as LocalFontWindow).queryLocalFonts === "function"; }
export async function supplyLocalDraftFonts(families: string[]) {
  const query = (window as LocalFontWindow).queryLocalFonts;
  if (!query) throw new Error("Use desktop Chrome or Edge to save a complete draft with this computer's fonts. No font-file upload is needed.");
  // Save Draft invokes this before its first await, while the click still has
  // browser user activation. Permission remains under the browser's control.
  if (!localFonts) localFonts = query.call(window).catch(() => {
    localFonts = undefined;
    throw new Error("Allow local font access in your browser's site settings, then click Save Draft again. Fonts stay in your downloaded file; no font upload is needed.");
  });
  const available = await localFonts, wanted = new Set(families.map(f => f.toLowerCase()));
  const groups = new Set(available.filter(f => [f.family, f.fullName, f.postscriptName].some(n => n && wanted.has(n.toLowerCase()))).map(f => f.family));
  for (const font of available.filter(f => groups.has(f.family))) {
    await supplyDraftFontFiles([await font.blob()]);
  }
}

/** Resolve native font bytes without replacing any live font or editor state. */
export async function ensureDraftFontSources(session: unknown, archived: ArchiveFontSource[] = []) {
  try { collectDraftFontSources(session, archived); }
  catch (error) {
    if (!(error instanceof DraftFontRequiredError)) throw error;
    await supplyLocalDraftFonts(error.families);
    // Partial/denied access must never produce a silently incomplete archive.
    collectDraftFontSources(session, archived);
  }
}

export const availableDraftFont = (family: string) => {
  const context = document.createElement("canvas").getContext("2d"); if (!context) return false;
  const probe = "WWWWiiii1234567890 mmmmm@#";
  return ["Arial", "Georgia", "Times New Roman"].some(base => {
    context.font = `40px "${base}"`; const width = context.measureText(probe).width;
    context.font = `40px "${family}","${base}"`; return Math.abs(context.measureText(probe).width - width) > .01;
  });
};

export const DRAFT_FALLBACK_PREFIX = "PageMint Archive ";
export const DRAFT_FALLBACK_RANGE = "U+0900-097F,U+1CD0-1CFF,U+A8E0-A8FF,U+200C-200D,U+20B9,U+25CC";
export function draftFallbackFont(session: unknown, archived: ArchiveFontSource[] = []) {
  const saved = [...archived, ...mobileDraftFontSources()].find(f => f.family.startsWith(DRAFT_FALLBACK_PREFIX));
  if (saved) return saved.family.slice(DRAFT_FALLBACK_PREFIX.length);
  if (!/[\u0900-\u097f]/u.test(JSON.stringify(session))) return undefined;
  return /Win/i.test(navigator.platform) ? "Nirmala UI" : /Mac/i.test(navigator.platform) ? "Kohinoor Devanagari" : "Noto Sans Devanagari";
}

export function collectDraftFontSources(session: unknown, archived: ArchiveFontSource[] = []): ArchiveFontSource[] {
  const faces: ArchiveFontSource[] = [...archived, ...mobileDraftFontSources(), ...supplied];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of Array.from(rules)) {
      if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
      const style = (rule as CSSFontFaceRule).style;
      const source = /url\(\s*["']?([^"')]+)["']?\s*\)/i.exec(style.getPropertyValue("src"))?.[1];
      if (!source) continue;
      const family = style.getPropertyValue("font-family").replace(/^['"]|['"]$/g, "").trim();
      const url = new URL(source, sheet.href || location.href);
      faces.push({ family, weight: style.getPropertyValue("font-weight") || "400", style: style.getPropertyValue("font-style") || "normal",
        stretch: style.getPropertyValue("font-stretch") || undefined, unicodeRange: style.getPropertyValue("unicode-range") || undefined,
        source: url.origin === location.origin ? url.pathname + url.search : url.href, blob: new Blob() });
    }
  }
  const required = new Set<string>(["Arial", "Georgia", "Times New Roman"]);
  // Header 'condensed' slots use Arial Narrow, falling back to Arial. Preserve
  // the actually available choice, including its absence on the saving system.
  if (!faces.some(f => f.family === "Arial Narrow")) {
    if (availableDraftFont("Arial Narrow")) required.add("Arial Narrow");
    else faces.push(...faces.filter(f => f.family === "Arial").map(f => ({ ...f, family: "Arial Narrow", source: undefined })));
  }
  const fallback = draftFallbackFont(session, archived); if (fallback) required.add(fallback);
  const walk = (value: unknown, path: string[] = []) => {
    if (!value || typeof value !== "object") return;
    for (const [key, entry] of Object.entries(value)) {
      // Stored style-library presets and the legacy paragraph shadow are not
      // renderer font selections. All application faces are captured above.
      if (key === "bodyParagraphs" || (key === "styles" && path.join(".") === "editor.document")) continue;
      if (/fontFamily$/i.test(key) && typeof entry === "string") {
        const family = entry.split(",")[0].replace(/["']/g, "").trim();
        if (family && !/^(serif|sans|condensed|sans-serif|monospace|system-ui|inherit)$/i.test(family)) required.add(family);
      } else walk(entry, [...path, key]);
    }
  };
  walk(session);
  const missing = [...required].filter(family => {
    const available = faces.filter(f => f.family.toLowerCase() === family.toLowerCase());
    if (!available.length) return true;
    const styles = ["arial", "georgia", "times new roman", "arial narrow"].includes(family.toLowerCase()) ? ["normal", "italic"] : family === fallback ? ["normal"] : [];
    const supports = (face: ArchiveFontSource, weight: number) => { const range = face.weight.split(" ").map(Number); return range.length === 1 ? range[0] === weight : range[0] <= weight && range[1] >= weight; };
    return [400, 700].some(weight => styles.some(style => !available.some(f => supports(f, weight) && f.style === style)));
  });
  if (missing.length) throw new DraftFontRequiredError(missing);
  // First definition wins: bytes from the opened archive take precedence over a changed application font.
  return faces.filter((face, i) => faces.findIndex(f => f.family === face.family && f.weight === face.weight && f.style === face.style && f.unicodeRange === face.unicodeRange) === i);
}
