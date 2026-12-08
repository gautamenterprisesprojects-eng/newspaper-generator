import type { DraftMetadata, DraftSession, PageMintDraftDocument } from "./DraftDocument";
import { serializePageMintDocument, validateSession } from "./DraftService";
import { archiveAssetId, archiveObjectHash, type ArchiveFont, type ArchiveResource, type DraftArchive } from "./DraftArchiveTypes";
import { collectDraftFontSources, draftFallbackFont, inspectArchiveFont, availableDraftFont, DRAFT_FALLBACK_PREFIX, DRAFT_FALLBACK_RANGE } from "./DraftArchiveFonts";
import { FRONT_HEADER_BANNER_SOURCE, INSIDE_HEADER_BANNER_SOURCE } from "@/engines/HeaderSystem/HeaderGeometry";
import { expandArchiveReferences, prepareArchiveSVG } from "./DraftArchiveSvg";
import { DRAFT_RENDERER_FINGERPRINT } from "./DraftRendererVersion";
import { freezeDraftBuiltinDefaults } from "./DraftBuiltinDefaults";
import { activeDraftFontSources, draftResourceURL, observedDraftImages, readActiveDraftResource, reusableDraftArtwork, type DraftRuntimeBundle } from "./DraftArchiveRuntime";
import { readMobileDraftBlob } from "./DraftMobileFonts";

export type ArchivedDraft = PageMintDraftDocument & { archive?: DraftArchive };
const invalid = () => new Error("Unable to open this draft.");
const isURL = (text: string) => /^(?:https?:\/\/|blob:|data:|\/[^/]|\.\.?\/)/i.test(text);
const isLocal = (text: string) => /^(?:data:|blob:)/i.test(text);
const portableSource = (source: string) => { const u = draftResourceURL(source); return u.origin === location.origin ? u.pathname + u.search + u.hash : u.href; };
const encoded = new WeakMap<Blob, Promise<string>>();
export const archiveDataURL = (blob: Blob): Promise<string> => {
  if (!encoded.has(blob)) encoded.set(blob, new Promise((resolve, reject) => {
  const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(invalid());
  reader.onerror = reader.onabort = () => reject(invalid()); reader.readAsDataURL(blob);
  }));
  return encoded.get(blob)!;
};
const namedDataURL = async (blob: Blob, name?: string) => {
  const url = await archiveDataURL(blob);
  if (!name) return url;
  const safeName = Array.from(name).map(c => c.charCodeAt(0) <= 32 || ';,?#"'.includes(c) ? encodeURIComponent(c) : c).join("");
  const boundary = url.indexOf(";");
  return url.slice(0, boundary) + ";name=" + safeName + url.slice(boundary);
};

function mediaLocation(path: string[], key: string, parent: Record<string, unknown>, _text = "") {
  // Citation URLs, filenames and editorial text stay text even when they end in .jpg.
  if (/^(?:sourceUrl|sourceTitle|originalUrl|originalSourceUrl|filename|originalFilename|headline|subheadline|body|text|creditText|caption)$/i.test(key)) return false;
  if (/(?:image|photo|portrait|logo|masthead|artwork|thumbnail|preview)(?:[_-]?(?:url|source|src))?$|^(?:src|fontSource|fontUrl|fontFile)$/i.test(key)) return true;
  if (path.some(p => /^(?:imageUrls|imageSources|photoUrls|photoSources)$/i.test(p))) return true;
  return key === "source" && (path.some(p => /^(assets|images|pictures|portraits|artwork)$/i.test(p)) || (typeof parent.width === "number" && typeof parent.height === "number"));
}
const inlineSVGLocation = (path: string[], key: string, parent: Record<string, unknown>) => /^(?:svg|svgText|svgContent|svgMarkup|rawSvg|templateSvg)$/i.test(key) || mediaLocation(path, key, parent, "");

/** All IO operates on a detached session. A missing asset aborts the download. */
export async function createArchivedDraft(session: DraftSession, metadata: DraftMetadata): Promise<ArchivedDraft> {
  validateSession(session);
  session = freezeDraftBuiltinDefaults(session);
  const fontSources = collectDraftFontSources(session, activeDraftFontSources());
  // PostScript/full-name aliases are not necessarily installed CSS families.
  // Pin the fallback actually used by the saving browser, rather than making
  // a previously unavailable alias start selecting a different font on open.
  const absentAliases = new Set((await Promise.all(fontSources.filter(f => f.blob.size).map(async f =>
    f.family !== (await inspectArchiveFont(f.blob)).family && !availableDraftFont(f.family) ? f.family.toLowerCase() : ""))).filter(Boolean));
  const assets: Record<string, Blob> = {}, resources = new Map<string, ArchiveResource>();
  const pending = new Map<string, Promise<{ id: string; blob: Blob }>>();
  let totalBytes = 0, running = 0;
  const queue: Array<() => void> = [];
  const put = async (blob: Blob) => {
    const id = await archiveAssetId(blob);
    if (!assets[id]) { totalBytes += blob.size; if (totalBytes > 512 * 1024 * 1024) throw new Error("This draft exceeds the 512 MB archive limit."); assets[id] = blob; }
    return { id, blob: assets[id] };
  };
  const fetchBlob = async (source: string) => {
    const saved = readActiveDraftResource(source) || readMobileDraftBlob(source); if (saved) return saved;
    if (running >= 6) await new Promise<void>(resolve => queue.push(resolve));
    running++;
    const controller = new AbortController(), timer = window.setTimeout(() => controller.abort(), 30_000);
    try {
      let response: Response;
      try { response = await fetch(source, { signal: controller.signal, credentials: "same-origin" }); if (!response.ok) throw invalid(); }
      catch (error) {
        const url = new URL(source, location.href);
        if (!/^https?:$/.test(url.protocol) || url.origin === location.origin || controller.signal.aborted) throw error;
        // Reuse the existing, read-only image proxy for sources without CORS. No server draft is written.
        response = await fetch(`/api/print-image?url=${encodeURIComponent(url.href)}`, { signal: controller.signal });
        if (!response.ok) throw invalid();
      }
      const blob = await response.blob(); if (!blob.size || blob.size > 100 * 1024 * 1024) throw invalid(); return blob;
    } finally { window.clearTimeout(timer); running--; queue.shift()?.(); }
  };
  const embedSVG = async (text: string, base: string, chain: Set<string>) => {
    const xml = new DOMParser().parseFromString(text, "image/svg+xml");
    if (xml.querySelector("parsererror") || xml.documentElement.localName !== "svg") throw invalid();
    let changed = false;
    const ownFaces = new Set<string>();
    for (const style of Array.from(xml.querySelectorAll("style:not([data-pagemint-archive-fonts])"))) {
      for (const face of (style.textContent || "").matchAll(/@font-face\s*\{([^}]+)\}/gi)) {
        const family = /font-family\s*:\s*([^;}]+)/i.exec(face[1])?.[1].trim().replace(/^['"]|['"]$/g, "").toLowerCase();
        if (family) ownFaces.add(family);
      }
    }
    const families = (value: string) => {
      const list = value.split(","), kept = list.filter(f => {
        const name = f.trim().replace(/^['"]|['"]$/g, "").toLowerCase();
        return !absentAliases.has(name) || ownFaces.has(name);
      });
      return kept.length === list.length ? value : kept.length ? kept.join(",") : '"Times New Roman"';
    };
    const fontCSS = (value: string) => value.replace(/font-family\s*:\s*([^;}]+)/gi, (_all, family: string) => `font-family:${families(family)}`);
    const embeddedURL = async (value: string) => {
      if (!value || value.startsWith("#")) return value;
      const url = isLocal(value) ? value : new URL(value, base).href;
      const saved = await load(url, "image", chain); changed = true;
      return "pagemint-asset:" + saved.id + (!isLocal(value) ? new URL(value, base).hash : "");
    };
    const css = async (value: string) => {
      if (/@import\b/i.test(value)) throw new Error("An SVG imports external styles. Embed those styles before saving the archive.");
      const matches = [...value.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)];
      for (const match of matches) if (!match[1].startsWith("#")) value = value.replace(match[0], `url("${await embeddedURL(match[1])}")`);
      return value;
    };
    for (const element of Array.from(xml.querySelectorAll("*"))) {
      if (element.hasAttribute("data-pagemint-archive-fonts")) { element.remove(); changed = true; continue; }
      for (const attribute of Array.from(element.attributes)) {
        const before = attribute.value;
        if (attribute.localName === "font-family") attribute.value = families(attribute.value);
        if (attribute.localName === "style") attribute.value = fontCSS(attribute.value);
        if (attribute.value !== before) changed = true;
        if (["image", "use", "feImage"].includes(element.localName) && ["href", "src"].includes(attribute.localName)) attribute.value = await embeddedURL(attribute.value);
        else if (/url\(/i.test(attribute.value)) attribute.value = await css(attribute.value);
      }
      if (element.localName === "style") {
        const before = element.textContent || ""; element.textContent = await css(fontCSS(before));
        if (element.textContent !== before) changed = true;
      }
    }
    return changed ? new XMLSerializer().serializeToString(xml) : text;
  };
  const load = (source: string, kind: ArchiveResource["kind"] = "image", chain = new Set<string>()): Promise<{ id: string; blob: Blob }> => {
    const key = isLocal(source) ? source : new URL(source, location.href).href;
    if (chain.has(key) || chain.size > 20) return Promise.reject(new Error("An image contains a circular external asset reference."));
    if (!pending.has(key)) pending.set(key, (async () => {
      try {
        const next = new Set(chain).add(key);
        let blob = await fetchBlob(source);
        const prefix = await blob.slice(0, 512).text();
        if (blob.type.includes("svg") || /^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(prefix)) {
          blob = new Blob([await embedSVG(await blob.text(), isLocal(source) ? location.href : key, next)], { type: "image/svg+xml" });
        } else if (kind === "font" || /^font\//.test(blob.type) || /\.(?:ttf|otf)(?:[?#]|$)/i.test(source) || /^(?:\u0000\u0001\u0000\u0000|OTTO|true)/.test(prefix)) {
          await inspectArchiveFont(blob); blob = new Blob([await blob.arrayBuffer()], { type: "font/ttf" }); kind = "font";
        } else if (blob.type === "application/pdf" || /^%PDF-/.test(prefix)) { kind = "pdf"; blob = new Blob([await blob.arrayBuffer()], { type: "application/pdf" }); }
        else if (!blob.type.startsWith("image/")) {
          const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
          const type = head[0] === 0x89 && head[1] === 0x50 ? "image/png" : head[0] === 0xff && head[1] === 0xd8 ? "image/jpeg" : "";
          if (!type) throw invalid(); blob = new Blob([await blob.arrayBuffer()], { type });
        }
        if (blob.type.startsWith("image/") && blob.type.includes(";")) blob = new Blob([blob], { type: blob.type.split(";")[0] });
        const saved = await put(blob);
        if (!isLocal(source)) resources.set(portableSource(source), { source: portableSource(source), assetId: saved.id, kind });
        return saved;
      } catch (error) {
        if (error instanceof Error && /circular|external styles|embedding|limit/.test(error.message)) throw error;
        const label = isLocal(source) ? "a local image" : decodeURIComponent(new URL(source, location.href).pathname).split("/").pop() || "an image";
        throw new Error(`Unable to include ${label}. The draft was not downloaded. Restore the image and try again.`);
      }
    })());
    return pending.get(key)!;
  };
  const templates = new Set<string>();
  const walk = async (value: unknown, path: string[] = []): Promise<unknown> => {
    if (Array.isArray(value)) return Promise.all(value.map((v, i) => walk(v, [...path, String(i)])));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, entry]) => {
      if ((key === "editorialTemplateId" || key === "templateId") && typeof entry === "string" && /^(?:(?:SwadeshJyoti|ShabdToday|BhopalCity)Page\d+|Cliff(?:Front|Inside)YouthUpdate\d+A|CliffFrontEditorRail8A)$/.test(entry)) templates.add(entry);
      if (typeof entry === "string") {
        if (/^\s*<svg[\s>]/i.test(entry) && inlineSVGLocation(path, key, value as Record<string, unknown>)) return [key, await embedSVG(entry, location.href, new Set())];
        if (isURL(entry) && (isLocal(entry) || mediaLocation(path, key, value as Record<string, unknown>, entry))) {
          await load(entry, /\.(?:ttf|otf)(?:[?#]|$)/i.test(entry) ? "font" : "image");
          if (!isLocal(entry)) return [key, portableSource(entry)];
        }
        return [key, entry];
      }
      return [key, await walk(entry, [...path, key])];
    })));
  };
  const detached = await walk(session) as DraftSession;
  if (templates.size) {
    const cached = reusableDraftArtwork([...templates]);
    const catalog: { sources: string[] } = cached ? { sources: cached } : await (async () => {
      const response = await fetch(`/api/draft-assets?templates=${encodeURIComponent([...templates].sort().join(","))}`);
      if (!response.ok) throw new Error("Unable to collect template artwork. The draft was not downloaded.");
      return response.json();
    })();
    if (!Array.isArray(catalog.sources) || catalog.sources.some(s => typeof s !== "string" || (!s.startsWith("/") && (!cached || !/^https?:\/\//.test(s))))) throw invalid();
    await Promise.all(catalog.sources.map(source => load(source, "artwork")));
  }
  await Promise.all(observedDraftImages().map(source => load(source, "artwork")));
  const fonts: ArchiveFont[] = [];
  for (const font of fontSources) {
    const saved = font.blob.size ? await put(new Blob([await font.blob.arrayBuffer()], { type: "font/ttf" })) : await load(font.source!, "font");
    const info = await inspectArchiveFont(saved.blob);
    if (font.source && !isLocal(font.source)) resources.set(portableSource(font.source), { source: portableSource(font.source), assetId: saved.id, kind: "font" });
    fonts.push({ family: font.family, sourceFamily: info.family, weight: font.weight, style: font.style, stretch: font.stretch, unicodeRange: font.unicodeRange,
      source: font.source && !isLocal(font.source) ? font.source : undefined, assetId: saved.id, embeddingFlags: info.embeddingFlags, copyright: info.copyright, license: info.license, licenseUrl: info.licenseUrl });
  }
  const draft = await serializePageMintDocument(detached, metadata, async source => (await load(source)).blob, (source, reference) => {
    const name = /^data:[^,]*;name=([^;,]*)/i.exec(source)?.[1];
    return name ? `${reference}#name=${encodeURIComponent(name)}` : reference;
  });
  Object.assign(assets, draft.assets); draft.assets = assets;
  const publisher = new URLSearchParams(location.search).get("publisherId");
  const publisherId = publisher && /^[a-f0-9-]{36}$/i.test(publisher) ? publisher : undefined;
  const fallback = draftFallbackFont(session, activeDraftFontSources());
  const fallbackFontFamily = fallback ? DRAFT_FALLBACK_PREFIX + fallback : undefined;
  if (fallbackFontFamily && !fonts.some(f => f.family === fallbackFontFamily)) {
    for (const font of fonts.filter(f => f.family === fallback)) fonts.push({ ...font, family: fallbackFontFamily, unicodeRange: DRAFT_FALLBACK_RANGE });
  }
  const manifest = { archiveVersion: 1 as const, rendererFingerprint: DRAFT_RENDERER_FINGERPRINT, publisherId, templates: [...templates].sort(), fallbackFontFamily, resources: [...resources.values()].sort((a, b) => a.source.localeCompare(b.source)), fonts };
  const complete = { ...draft, archive: { ...manifest, documentSha256: await archiveObjectHash({ schemaVersion: draft.schemaVersion, pageMintVersion: draft.pageMintVersion, metadata: draft.metadata, document: draft.document }), manifestSha256: await archiveObjectHash(manifest) } };
  // The same preparation used for open verifies every image and SVG/font dependency before download.
  await prepareDraftArchive(complete, true);
  return complete;
}

export async function validateDraftArchive(draft: ArchivedDraft) {
  const archive = draft.archive;
  if (!archive || archive.archiveVersion !== 1 || !/^[a-f0-9]{64}$/.test(archive.rendererFingerprint) || !Array.isArray(archive.resources) || !Array.isArray(archive.fonts) || !archive.fonts.length) throw invalid();
  if (archive.publisherId !== undefined && !/^[a-f0-9-]{36}$/i.test(archive.publisherId)) throw invalid();
  if (!Array.isArray(archive.templates) || archive.templates.length > 64 || archive.templates.some(t => typeof t !== "string" || !/^[A-Za-z0-9_-]{1,90}$/.test(t))) throw invalid();
  const manifest = { archiveVersion: archive.archiveVersion, rendererFingerprint: archive.rendererFingerprint, publisherId: archive.publisherId, templates: archive.templates, fallbackFontFamily: archive.fallbackFontFamily, resources: archive.resources, fonts: archive.fonts };
  if (await archiveObjectHash({ schemaVersion: draft.schemaVersion, pageMintVersion: draft.pageMintVersion, metadata: draft.metadata, document: draft.document }) !== archive.documentSha256 || await archiveObjectHash(manifest) !== archive.manifestSha256) throw invalid();
  const seen = new Set<string>();
  for (const entry of archive.resources) {
    if (typeof entry.source !== "string" || !/^(?:https?:\/\/|\/[^/])/.test(entry.source) || seen.has(entry.source) || !draft.assets[entry.assetId] || !["image", "font", "artwork", "pdf"].includes(entry.kind)) throw invalid();
    seen.add(entry.source);
  }
  for (const font of archive.fonts) {
    if (!font.family || typeof font.family !== "string" || !/^\d{1,4}(?: \d{1,4})?$/.test(font.weight) || !/^(normal|italic|oblique(?: -?\d+deg)?)$/.test(font.style) || !draft.assets[font.assetId]) throw invalid();
    const info = await inspectArchiveFont(draft.assets[font.assetId]); if (info.embeddingFlags !== font.embeddingFlags || info.family !== font.sourceFamily) throw invalid();
  }
  if (archive.fallbackFontFamily && !archive.fonts.some(f => f.family === archive.fallbackFontFamily)) throw invalid();
  const media = (value: unknown, path: string[] = []) => {
    if (!value || typeof value !== "object") return;
    for (const [key, entry] of Object.entries(value)) {
      if (typeof entry === "string" && isURL(entry) && !isLocal(entry) && mediaLocation(path, key, value as Record<string, unknown>, entry)) {
        if (!archive.resources.some(r => draftResourceURL(r.source).href === draftResourceURL(entry).href)) throw invalid();
      } else media(entry, [...path, key]);
    }
  };
  media(draft.document);
}

/** Fonts and images load into detached objects first; no live state changes. */
export async function prepareDraftArchive(draft: ArchivedDraft, forSave = false): Promise<{ bundle: DraftRuntimeBundle | null; assets: Record<string, Blob>; document: DraftSession }> {
  if (!draft.archive) return { bundle: null, assets: draft.assets, document: draft.document };
  await validateDraftArchive(draft);
  const archive = draft.archive;
  const fontData = new Map<string, string>();
  if (!forSave) for (const f of archive.fonts) if (!fontData.has(f.assetId)) fontData.set(f.assetId, await archiveDataURL(draft.assets[f.assetId]));
  const expanded = new Map<string, Promise<Blob>>();
  const svg = async (text: string, chain: Set<string>) => prepareArchiveSVG(await expandArchiveReferences(text, async id => await archiveDataURL(await inflate(id, chain))), archive.fonts, fontData, archive.fallbackFontFamily, !forSave);
  const inflate = (id: string, chain = new Set<string>()): Promise<Blob> => {
    if (!draft.assets[id] || chain.has(id) || chain.size > 20) return Promise.reject(invalid());
    if (!expanded.has(id)) expanded.set(id, (async () => {
      const blob = draft.assets[id];
      return blob.type.includes("svg") ? new Blob([await svg(await blob.text(), new Set(chain).add(id))], { type: "image/svg+xml" }) : blob;
    })());
    return expanded.get(id)!;
  };
  const assets: Record<string, Blob> = {};
  for (const id of Object.keys(draft.assets)) {
    const blob = await inflate(id); assets[id] = blob;
    if (blob.type.startsWith("font/")) await inspectArchiveFont(blob);
    if (blob.type.startsWith("image/") && (!forSave || !blob.type.includes("svg"))) { const image = new Image(); image.src = await archiveDataURL(blob); await image.decode(); }
  }
  const resources: DraftRuntimeBundle["resources"] = new Map();
  for (const entry of forSave ? [] : archive.resources) {
    const blob = assets[entry.assetId], data = await archiveDataURL(blob);
    resources.set(new URL(entry.source, location.href).href, { blob, data, kind: entry.kind });
  }
  const buffers = new Map<string, Promise<ArrayBuffer>>();
  const fontList = forSave ? archive.fonts.filter((f, i) => archive.fonts.findIndex(e => e.assetId === f.assetId) === i) : archive.fonts;
  const fonts = await Promise.all(fontList.map(async font => {
    const blob = draft.assets[font.assetId];
    if (!buffers.has(font.assetId)) buffers.set(font.assetId, blob.arrayBuffer());
    const face = new FontFace(font.family, await buffers.get(font.assetId)!, { weight: font.weight, style: font.style, stretch: font.stretch, unicodeRange: font.unicodeRange });
    await face.load(); return { face, source: { ...font, blob } };
  }));
  const inline = async (value: unknown, path: string[] = [], parent: Record<string, unknown> = {}): Promise<unknown> => {
    if (typeof value === "string" && value.startsWith("pagemint-asset:")) {
      const reference = value.slice("pagemint-asset:".length).replace(/^svg:/, ""), at = reference.indexOf("#name=");
      const id = at < 0 ? reference : reference.slice(0, at), name = at < 0 ? undefined : decodeURIComponent(reference.slice(at + 6));
      return forSave ? value : namedDataURL(await inflate(id), name);
    }
    const key = path[path.length - 1] || "", ancestors = path.slice(0, -1);
    if (typeof value === "string" && /^\s*<svg[\s>]/i.test(value) && inlineSVGLocation(ancestors, key, parent)) return svg(value, new Set());
    if (typeof value === "string" && isURL(value) && !isLocal(value) && mediaLocation(ancestors, key, parent, value)) {
      const url = draftResourceURL(value), resource = archive.resources.find(r => draftResourceURL(r.source).href === url.href);
      // These two existing templates select their live-field resolver by exact
      // URL equality. Keep their identity; the active archive supplies the bytes.
      if (resource && [FRONT_HEADER_BANNER_SOURCE, INSIDE_HEADER_BANNER_SOURCE].includes(value)) return value;
      // Persisted consumers, including server-export handoffs, receive embedded bytes.
      // A MIME name retains publisher SVG identity without depending on that URL.
      if (resource && !forSave) return namedDataURL(assets[resource.assetId], url.pathname);
    }
    if (Array.isArray(value)) return Promise.all(value.map((v, i) => inline(v, [...path, String(i)], {})));
    if (value && typeof value === "object") return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await inline(v, [...path, k], value as Record<string, unknown>)])));
    return value;
  };
  const document = await inline(draft.document) as DraftSession;
  return forSave ? { bundle: null, assets: draft.assets, document: draft.document } : { bundle: { resources, fonts, fallbackFontFamily: archive.fallbackFontFamily, templates: archive.templates }, assets, document };
}
