import type { ArchiveFont, ArchiveFontSource } from "./DraftArchiveTypes";
import { canReadLocalDraftFonts, inspectArchiveFont, DRAFT_FALLBACK_PREFIX, DRAFT_FALLBACK_RANGE } from "./DraftArchiveFonts";
import { setDraftMobileImageAdapter } from "./DraftArchiveRuntime";
import { prepareLiveDraftSVGFonts } from "./DraftArchiveSvg";

export function needsMobileDraftFonts() {
  if (typeof navigator === "undefined") return false;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return true;
  // Android's Desktop site mode masks both its UA and client hints as Linux.
  // Keep native-font-capable Linux PCs and Windows touchscreens on their existing path.
  return /Linux/i.test(navigator.userAgent) && /(?:Chrome|Chromium)\//.test(navigator.userAgent) &&
    navigator.maxTouchPoints > 0 && typeof window !== "undefined" && !canReadLocalDraftFonts();
}

let preparing: Promise<void> | undefined;
const sources: ArchiveFontSource[] = [];
export const mobileDraftFontSources = () => sources;
const localBlobs = new Map<string, Blob>();
export const readMobileDraftBlob = (source: string) => localBlobs.get(source);

/** Loaded before the mobile editor mounts. Desktop and opened-archive fonts keep their existing paths. */
export function prepareMobileDraftFonts(): Promise<void> {
  if (!needsMobileDraftFonts()) return Promise.resolve();
  if (preparing) return preparing;
  preparing = (async () => {
    const staged: Array<{ source: ArchiveFontSource; face: FontFace; data: string }> = [];
    const fallback = DRAFT_FALLBACK_PREFIX + "Noto Sans Devanagari";
    for (const family of ["Arial", "Arial Narrow", "Georgia", "Times New Roman", "Noto Sans Devanagari", fallback]) {
      for (const weight of [400, 700]) for (const style of family.endsWith("Noto Sans Devanagari") ? ["normal"] : ["normal", "italic"]) {
        const variant = weight === 700 ? (style === "italic" ? "BoldItalic" : "Bold") : (style === "italic" ? "Italic" : "Regular");
        const path = family.endsWith("Noto Sans Devanagari") ? `/fonts/NotoSansDevanagari-${variant}.ttf`
          : `/fonts/draft-portable/${family.startsWith("Arial") ? "Roboto" : "NotoSerif"}-${variant}.ttf`;
        const blob = await loadFont(path); await inspectArchiveFont(blob);
        const unicodeRange = family === fallback ? DRAFT_FALLBACK_RANGE : undefined;
        const source = { family, weight: String(weight), style, source: path, blob, unicodeRange };
        const face = await new FontFace(family, await blob.arrayBuffer(), { weight: String(weight), style, ...(unicodeRange ? { unicodeRange } : {}) }).load();
        staged.push({ source, face, data: await dataURL(blob) });
      }
    }
    // Illustrator SVGs can select a full/PostScript style name as the family.
    // Register those names before painting too, rather than discovering them at save time.
    for (const [family, aliases] of [
      ["Arial", ["ArialMT", "Arial-BoldMT", "Arial-ItalicMT", "Arial-BoldItalicMT"]],
      ["Arial Narrow", ["ArialNarrow", "ArialNarrow-Bold", "ArialNarrow-Italic", "ArialNarrow-BoldItalic"]],
      ["Times New Roman", ["TimesNewRomanPSMT", "TimesNewRomanPS-BoldMT", "TimesNewRomanPS-ItalicMT", "TimesNewRomanPS-BoldItalicMT"]],
      ["Georgia", ["Georgia-Regular", "Georgia-Bold", "Georgia-Italic", "Georgia-BoldItalic"]],
    ] as const) {
      for (let index = 0; index < aliases.length; index++) {
        const original = staged.find(item => item.source.family === family && item.source.weight === (index % 2 ? "700" : "400") && item.source.style === (index > 1 ? "italic" : "normal"))!;
        const source = { ...original.source, family: aliases[index], weight: "400", style: "normal" };
        staged.push({ source, face: await new FontFace(source.family, await source.blob.arrayBuffer(), { weight: "400", style: "normal" }).load(), data: original.data });
      }
    }
    // No face is activated until the complete set has loaded and passed embedding checks.
    for (const item of staged) { document.fonts.add(item.face); sources.push(item.source); }
    const fonts: ArchiveFont[] = await Promise.all(staged.map(async ({ source: f }) => ({ ...f, sourceFamily: (await inspectArchiveFont(f.blob)).family, assetId: f.source!, embeddingFlags: 0, copyright: "", license: "", licenseUrl: "" })));
    const data = new Map(staged.map(item => [item.source.source!, item.data]));
    const adaptSVG = (text: string) => {
      const xml = new DOMParser().parseFromString(text, "image/svg+xml");
      if (xml.querySelector("parsererror") || !xml.querySelector("text,tspan")) return text;
      return prepareLiveDraftSVGFonts(text, fonts, data, fallback);
    };
    const svgURLs = new Map<string, Promise<string>>();
    const createObjectURL = URL.createObjectURL, revokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = function (object) { const url = createObjectURL.call(URL, object); if (object instanceof Blob) localBlobs.set(url, object); return url; };
    URL.revokeObjectURL = function (url) { localBlobs.delete(url); return revokeObjectURL.call(URL, url); };
    setDraftMobileImageAdapter((_image, source, commit) => {
      if (!/^(?:data:image\/svg\+xml|blob:|https?:\/\/|\/)/i.test(source) || (!source.startsWith("data:image/svg+xml") && !source.startsWith("blob:") && !/\.svg(?:[?#]|$)/i.test(source))) return source;
      if (!svgURLs.has(source)) {
        if (svgURLs.size >= 12) svgURLs.delete(svgURLs.keys().next().value!);
        svgURLs.set(source, (async () => {
        const blob = localBlobs.get(source) || await (async () => { const response = await fetch(source); if (!response.ok) throw new Error("Unable to load header artwork."); return response.blob(); })();
        if (source.startsWith("blob:") && !blob.type.includes("svg") && !/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(await blob.slice(0, 512).text())) return dataURL(blob);
        const svg = adaptSVG(await blob.text());
        return dataURL(new Blob([svg], { type: "image/svg+xml" }));
        })().catch(error => { svgURLs.delete(source); throw error; }));
      }
      return svgURLs.get(source)!.then(commit);
    }, fallback);
  })().catch(error => { preparing = undefined; throw error; });
  return preparing;
}

const fontLoads = new Map<string, Promise<Blob>>();
function loadFont(source: string) {
  if (!fontLoads.has(source)) fontLoads.set(source, fetch(source).then(async response => {
    if (!response.ok) throw new Error("Unable to load editing fonts. Check your connection and retry.");
    return new Blob([await response.arrayBuffer()], { type: "font/ttf" });
  }).catch(error => { fontLoads.delete(source); throw error; }));
  return fontLoads.get(source)!;
}
const dataURLs = new WeakMap<Blob, Promise<string>>();
function dataURL(blob: Blob) {
  if (!dataURLs.has(blob)) dataURLs.set(blob, new Promise<string>((resolve, reject) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("Unable to read editing fonts.")); reader.readAsDataURL(blob);
  }));
  return dataURLs.get(blob)!;
}
