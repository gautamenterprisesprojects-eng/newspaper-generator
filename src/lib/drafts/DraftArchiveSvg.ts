import type { ArchiveFont } from "./DraftArchiveTypes";
import { DraftFontRequiredError } from "./DraftArchiveFonts";

const familyList = (value: string) => value.split(",").map(f => f.trim().replace(/^['"]+|['"]+$/g, "")).filter(Boolean);
const generic = /^(serif|sans-serif|monospace|system-ui|cursive|fantasy)$/i;
const familyNames = (value: string) => familyList(value).filter(name => !generic.test(name));

export function assertContainedSVG(text: string) {
  const xml = new DOMParser().parseFromString(text, "image/svg+xml");
  if (xml.querySelector("parsererror") || xml.documentElement.localName !== "svg" || /@import\b/i.test(text)) throw new Error("Unable to open this draft.");
  const internal = (value: string) => !value || /^(?:#|data:|pagemint-asset:)/i.test(value.trim());
  for (const node of Array.from(xml.querySelectorAll("*"))) {
    for (const a of Array.from(node.attributes)) {
      if ((["image", "use", "feImage"].includes(node.localName) && a.localName === "href") || a.localName === "src") {
        if (!internal(a.value)) throw new Error("An SVG still depends on an external resource.");
      }
    }
  }
  for (const match of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) if (!internal(match[1])) throw new Error("An SVG still depends on an external resource.");
}

function svgFontStacks(text: string) {
  const xml = new DOMParser().parseFromString(text, "image/svg+xml");
  if (!xml.querySelector("text,tspan")) return [];
  const stacks = ["Times New Roman"];
  for (const element of Array.from(xml.querySelectorAll("[font-family]"))) stacks.push(element.getAttribute("font-family") || "");
  for (const match of text.matchAll(/font-family\s*:\s*([^;}]+)/gi)) stacks.push(match[1]);
  return stacks.map(familyNames).filter(stack => stack.length);
}

export const svgArchiveFamilies = (text: string) => [...new Set(svgFontStacks(text).flat())];

/** SVG images cannot inherit document webfonts: embed only their used faces at render time. */
export function prepareArchiveSVG(text: string, fonts: ArchiveFont[], data: Map<string, string>, fallback?: string, includeFontCSS = true) {
  assertContainedSVG(text);
  return prepareLiveDraftSVGFonts(text, fonts, data, fallback, includeFontCSS);
}

/** Live mobile artwork can still have URLs handled by the existing renderer; archives validate them above. */
export function prepareLiveDraftSVGFonts(text: string, fonts: ArchiveFont[], data: Map<string, string>, fallback?: string, includeFontCSS = true) {
  const stacks = svgFontStacks(text);
  if (!stacks.length) return text;
  const known = new Set(fonts.map(f => f.family.toLowerCase()));
  // A contained SVG may already define its own font face. Those original
  // declarations and their included binary assets are authoritative too.
  for (const face of text.matchAll(/@font-face\s*\{([^}]+)\}/gi)) {
    const family = /font-family\s*:\s*([^;}]+)/i.exec(face[1])?.[1];
    if (family) for (const name of familyNames(family)) known.add(name.toLowerCase());
  }
  // A CSS family list is an ordered set of alternatives, not a list of
  // mandatory font files. Keep its original order/text and embed the known
  // faces; unused names such as Helvetica after Arial must not block saving.
  const missing = [...new Set(stacks.flatMap(stack => {
    const included = stack.findIndex(f => known.has(f.toLowerCase()));
    return included < 0 ? stack : stack.slice(0, included);
  }))];
  if (missing.length) throw new DraftFontRequiredError(missing);
  const families = [...new Set(stacks.flat().filter(f => known.has(f.toLowerCase())))];
  if (!includeFontCSS) return text;
  if (fallback) families.push(fallback);
  const required = new Set(families.map(f => f.toLowerCase()));
  const selected = fonts.filter(f => required.has(f.family.toLowerCase()));
  const xml = new DOMParser().parseFromString(text, "image/svg+xml");
  if (xml.querySelector("parsererror")) throw new Error("Unable to open this draft.");
  xml.querySelectorAll("[data-pagemint-archive-fonts]").forEach(node => node.remove());
  const appendFallback = (value: string) => {
    if (!fallback) return value;
    const items = familyList(value);
    if (!items.some(name => name.toLowerCase() === fallback.toLowerCase())) {
      const index = items.findIndex(name => generic.test(name)); items.splice(index < 0 ? items.length : index, 0, fallback);
    }
    return items.map(name => generic.test(name) ? name : JSON.stringify(name)).join(",");
  };
  // A font-face descriptor accepts one family, not a fallback list. Preserve
  // these original declarations while extending ordinary text style rules.
  const cssFamilies = (value: string) => value.replace(/@font-face\s*\{[^}]*\}|font-family\s*:\s*([^;}]+)/gi,
    (match, family?: string) => family ? `font-family:${appendFallback(family)}` : match);
  for (const element of Array.from(xml.querySelectorAll("*"))) {
    if (element.hasAttribute("font-family")) element.setAttribute("font-family", appendFallback(element.getAttribute("font-family")!));
    if (element.hasAttribute("style")) element.setAttribute("style", cssFamilies(element.getAttribute("style")!));
    if (element.localName === "style") element.textContent = cssFamilies(element.textContent || "");
  }
  if (!xml.documentElement.hasAttribute("font-family")) xml.documentElement.setAttribute("font-family", appendFallback('"Times New Roman"'));
  const style = xml.createElementNS("http://www.w3.org/2000/svg", "style"); style.setAttribute("data-pagemint-archive-fonts", "1");
  style.textContent = selected.map(f => `@font-face{font-family:${JSON.stringify(f.family)};font-weight:${f.weight};font-style:${f.style};src:url("${data.get(f.assetId)}");${f.unicodeRange ? `unicode-range:${f.unicodeRange};` : ""}}`).join("\n");
  xml.documentElement.insertBefore(style, xml.documentElement.firstChild);
  return new XMLSerializer().serializeToString(xml);
}

/** Internal references keep fonts/photos deduplicated in the file. Expand only in memory. */
export async function expandArchiveReferences(text: string, resolve: (id: string) => Promise<string>) {
  const references = [...text.matchAll(/pagemint-asset:([^\s"'<>\)]+)/g)];
  for (const match of references) {
    const at = match[1].indexOf("#"), id = at < 0 ? match[1] : match[1].slice(0, at), fragment = at < 0 ? "" : match[1].slice(at);
    text = text.split(match[0]).join(await resolve(id) + fragment);
  }
  return text;
}
