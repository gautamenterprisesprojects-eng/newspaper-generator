import type { ArchiveFontSource } from "./DraftArchiveTypes";

type Resource = { blob: Blob; data: string; kind: "image" | "font" | "artwork" | "pdf" };
export type DraftRuntimeBundle = { resources: Map<string, Resource>; fonts: Array<{ face: FontFace; source: ArchiveFontSource }>; fallbackFontFamily?: string; templates: string[] };
let active: DraftRuntimeBundle | null = null;
const tracked = new Set<WeakRef<HTMLImageElement>>(), originals = new WeakMap<HTMLImageElement, string>();
let nativeFetch: typeof fetch | undefined, installed = false;
let srcDescriptor: PropertyDescriptor;
type MobileImageAdapter = (image: HTMLImageElement, source: string, commit: (source: string) => void) => string | Promise<void>;
let mobileImageAdapter: MobileImageAdapter | undefined;
let mobileFallbackFamily: string | undefined;
const mobileImages = new WeakMap<HTMLImageElement, Promise<void>>();
const mobileImageRevisions = new WeakMap<HTMLImageElement, number>();
export function setDraftMobileImageAdapter(adapter: MobileImageAdapter, fallbackFamily: string) { mobileImageAdapter = adapter; mobileFallbackFamily = fallbackFamily; }
const baseFonts = new Set<FontFace>();
const fontRules: Array<{ style: CSSStyleDeclaration; source: string; priority: string }> = [];
const painted = new WeakMap<CanvasRenderingContext2D, Set<HTMLImageElement>>(), contexts = new Set<WeakRef<CanvasRenderingContext2D>>();
export const draftResourceURL = (source: string) => new URL(source, location.href);
const fold = (source: string) => draftResourceURL(source).href;
const canonical = (source: string) => { const url = draftResourceURL(source); return url.origin === location.origin ? url.pathname + url.search : url.href; };
const find = (source: string) => {
  if (!active || /^(?:data:|blob:)/i.test(source)) return;
  try {
    const url = draftResourceURL(source);
    const direct = active.resources.get(url.href); if (direct) return direct;
    if (url.origin === location.origin && url.pathname === "/api/print-image") return active.resources.get(fold(url.searchParams.get("url") || ""));
  } catch { /* Unrelated invalid requests retain their native browser behaviour. */ }
};

/** Observe native image URLs without modifying them until an archive is active. */
export function installDraftResourceTracking() {
  if (installed || typeof window === "undefined") return;
  installed = true; nativeFetch = window.fetch;
  srcDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
  const track = (image: HTMLImageElement, source: string) => {
    if (/^(?:data:|blob:)/i.test(source)) { originals.delete(image); return source; }
    if (!originals.has(image)) tracked.add(new WeakRef(image)); originals.set(image, source);
    return find(source)?.data ?? source;
  };
  Object.defineProperty(HTMLImageElement.prototype, "src", { ...srcDescriptor,
    set(this: HTMLImageElement, source: string) { assign(this, String(source)); } });
  const assign = (image: HTMLImageElement, source: string) => {
    const trackedSource = track(image, source), revision = (mobileImageRevisions.get(image) || 0) + 1;
    mobileImageRevisions.set(image, revision);
    if (!active && mobileImageAdapter) {
      const next = mobileImageAdapter(image, trackedSource, value => { if (mobileImageRevisions.get(image) === revision) srcDescriptor.set!.call(image, value); });
      if (typeof next !== "string") {
        const pending = next.catch(() => { if (mobileImageRevisions.get(image) === revision) srcDescriptor.set!.call(image, trackedSource); });
        mobileImages.set(image, pending); return;
      }
      srcDescriptor.set!.call(image, next);
    } else srcDescriptor.set!.call(image, trackedSource);
    mobileImages.delete(image);
  };
  const decode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function () { const pending = mobileImages.get(this); return pending ? pending.then(() => decode.call(this)) : decode.call(this); };
  const attribute = HTMLImageElement.prototype.setAttribute;
  HTMLImageElement.prototype.setAttribute = function (name, value) {
    if (name.toLowerCase() === "src" && !active && mobileImageAdapter) { assign(this, String(value)); return; }
    return attribute.call(this, name, name.toLowerCase() === "src" ? track(this, String(value)) : value);
  };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    const result = Reflect.apply(draw, this, args);
    if (args[0] instanceof HTMLImageElement) {
      if (!painted.has(this)) { painted.set(this, new Set()); contexts.add(new WeakRef(this)); }
      painted.get(this)!.add(args[0]);
    }
    return result;
  } as typeof draw;
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function (x, y, width, height) {
    const result = clear.call(this, x, y, width, height), matrix = this.getTransform();
    if (x <= 0 && y <= 0 && width * Math.abs(matrix.a || 1) >= this.canvas.width && height * Math.abs(matrix.d || 1) >= this.canvas.height) painted.get(this)?.clear();
    return result;
  };
  const font = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, "font");
  if (font?.set) Object.defineProperty(CanvasRenderingContext2D.prototype, "font", { ...font,
    set(this: CanvasRenderingContext2D, value: string) {
      const fallback = active?.fallbackFontFamily || (!active ? mobileFallbackFamily : undefined);
      if (fallback && !value.includes(fallback)) value = value.replace(/(\b\d+(?:\.\d+)?px\s+)(.*)$/i, (_all, size: string, families: string) => {
        const list = families.split(","), at = list.findIndex(f => /^(?:serif|sans-serif|monospace|system-ui)$/i.test(f.trim()));
        list.splice(at < 0 ? list.length : at, 0, JSON.stringify(fallback)); return size + list.join(",");
      });
      font.set!.call(this, value);
    } });
}

export function observedDraftImages(): string[] {
  const sources = new Set<string>();
  for (const ref of contexts) {
    const context = ref.deref(); if (!context) { contexts.delete(ref); continue; }
    if (!context.canvas.isConnected || !context.canvas.closest(".konvajs-content")) continue;
    for (const image of painted.get(context) ?? []) {
      const source = originals.get(image) || image.src;
      if (image.naturalWidth && source && !/^(data:|blob:)/i.test(source)) sources.add(canonical(source));
    }
  }
  return [...sources];
}
export const activeDraftFontSources = () => active?.fonts.map(f => f.source) ?? [];
export const readActiveDraftResource = (source: string) => find(source)?.blob;
export const reusableDraftArtwork = (templates: string[]) => active && templates.every(t => active!.templates.includes(t))
  ? [...active.resources.entries()].filter(([, r]) => r.kind === "artwork").map(([source]) => canonical(source)) : null;

/** Stage/decode happens elsewhere. Only an explicitly opened archive enables resolution. */
export async function activateDraftResources(bundle: DraftRuntimeBundle | null) {
  installDraftResourceTracking();
  const previous = active;
  const apply = (value: DraftRuntimeBundle | null) => {
    for (const rule of fontRules.splice(0)) rule.style.setProperty("src", rule.source, rule.priority);
    if (active) for (const { face } of active.fonts) document.fonts.delete(face);
    for (const face of baseFonts) document.fonts.add(face);
    active = value;
    if (value) {
      // document.fonts.load(), used by existing PDF painters, also consults
      // CSS-connected faces. Point only their exact archived source at saved
      // bytes; deleting those faces from FontFaceSet is not supported.
      for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; }
        for (const rule of Array.from(rules)) {
          if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
          const style = (rule as CSSFontFaceRule).style, source = style.getPropertyValue("src");
          const url = /url\(\s*["']?([^"')]+)["']?\s*\)/i.exec(source)?.[1];
          const saved = url ? value.resources.get(new URL(url, sheet.href || location.href).href) : undefined;
          if (saved?.kind !== "font") continue;
          fontRules.push({ style, source, priority: style.getPropertyPriority("src") });
          style.setProperty("src", `url("${saved.data}")`);
        }
      }
      const families = new Set(value.fonts.map(f => f.face.family.replace(/["']/g, "").toLowerCase()));
      for (const face of Array.from(document.fonts)) if (families.has(face.family.replace(/["']/g, "").toLowerCase()) && document.fonts.delete(face)) baseFonts.add(face);
      for (const { face } of value.fonts) document.fonts.add(face);
      window.fetch = (input, init) => {
        const method = init?.method || (input instanceof Request ? input.method : "GET");
        const source = input instanceof Request ? input.url : String(input), saved = method.toUpperCase() === "GET" ? find(source) : undefined;
        if (!saved) return nativeFetch!.call(window, input, init);
        if (init?.signal?.aborted || (input instanceof Request && input.signal.aborted)) return Promise.reject(new DOMException("Aborted", "AbortError"));
        return Promise.resolve(new Response(saved.blob, { headers: { "Content-Type": saved.blob.type, "X-PageMint-Asset": "embedded" } }));
      };
    } else { window.fetch = nativeFetch!; baseFonts.clear(); }
  };
  const refresh = async () => {
    if (active) {
      const families = new Set(active.fonts.map(f => f.face.family.replace(/["']/g, "").toLowerCase()));
      await Promise.all(Array.from(document.fonts).filter(f => families.has(f.family.replace(/["']/g, "").toLowerCase())).map(f => f.load()));
    }
    const pending: Promise<void>[] = [];
    for (const ref of tracked) {
      const image = ref.deref(); if (!image) { tracked.delete(ref); continue; }
      const source = originals.get(image); if (!source) continue;
      const next = find(source)?.data || source;
      if (image.src !== new URL(next, location.href).href) {
        srcDescriptor.set!.call(image, next);
        pending.push(image.decode().catch(() => { if (find(source)) throw new Error("Unable to restore saved artwork."); }));
      }
    }
    await Promise.all(pending);
  };
  try { apply(bundle); await refresh(); }
  catch (error) { apply(previous); await refresh(); throw error; }
  return Object.assign(() => { if (active === bundle) apply(null); }, { rollback: () => activateDraftResources(previous) });
}

// Client import precedes child renderer effects, so their cached Image objects can be restored too.
installDraftResourceTracking();
