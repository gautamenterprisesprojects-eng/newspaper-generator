import { createRegion } from "./regions";
import { NEWSPAPER_FONT_FAMILIES } from "@/engines/FontManager/FontManagerEngine";
import { DEFAULT_PAGE_MASTER } from "@/types/page";
import type { ArticleBoxModel } from "@/types/editor";
import type { SandboxDocument, SandboxElement, SandboxElementKind, SandboxRole } from "./types";

export const pt = (mm: number) => mm * 72 / 25.4;
export const mm = (points: number) => points * 25.4 / 72;
export const newId = () => globalThis.crypto.randomUUID();
export const resolveAuto = (value: number | "auto", fallback: number) => value === "auto" ? fallback : value;
/** Frame interaction results also carry IDs; only physical coordinates belong in bounds. */
export const geometry = (bounds: ArticleBoxModel): ArticleBoxModel => ({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
export const contentBounds = (doc: SandboxDocument): ArticleBoxModel => ({
  x: doc.pageMaster.contentX * 72, y: doc.pageMaster.contentY * 72,
  width: doc.pageMaster.contentWidth * 72, height: doc.pageMaster.contentHeight * 72,
});
export function createSandboxDocument(): SandboxDocument {
  const now = new Date().toISOString();
  return { kind: "LAYOUT_DRAFT", schemaVersion: 1, id: newId(), name: "Untitled layout", description: "", category: "General",
    pageKind: "inside", pageMaster: { ...DEFAULT_PAGE_MASTER, id: "sandbox", contentY: .9, contentHeight: DEFAULT_PAGE_MASTER.height - .9 - DEFAULT_PAGE_MASTER.footerHeight },
    headerMode: "existing", elements: [], guides: [], assets: {}, createdAt: now, updatedAt: now };
}
export function createElement(kind: SandboxElementKind, bounds: ArticleBoxModel, role: SandboxRole = "standard", ownerArticleId?: string): SandboxElement {
  const id = newId();
  return { id, kind, name: kind === "article" ? `${role[0].toUpperCase()}${role.slice(1)} article` : kind,
    bounds: geometry(bounds), zIndex: kind === "panel" ? -1 : 1, locked: false, sizeLocked: false, hidden: false,
    style: { fill: kind === "panel" ? "#f4eee4" : "#ffffff", border: "#263e46", borderWidth: 0, radius: 0 },
    ...(kind === "article" ? { article: { border: true, role, columns: 2, gutter: "auto", padding: "auto", endSpace: "auto",
      headline: true, subheadline: false, byline: true, caption: true, headlineMaxLines: 3,
      imagePreference: "optional", category: "Any", readingOrder: 0, insetClearance: "auto", typography: {} } } : {}),
    ...(kind === "image" && ownerArticleId ? { image: { ownerArticleId, purpose: "story", wrap: "newspaper",
      clearance: { top: "auto", right: "auto", bottom: "auto", left: "auto" }, caption: true, captionGap: "auto" } } : {}),
    ...(kind === "text" ? {text: {copy: "Text", region: {...createRegion({x:0,y:0,width:bounds.width,height:bounds.height},{fontFamily:NEWSPAPER_FONT_FAMILIES.serif,fontSize:12,lineHeight:1.2,fill:"#111111",align:"left"}),padding:3,autoFit:false}}} : {}),
    ...(ownerArticleId ? { ownerArticleId } : {}) };
}
export const contains = (outer: ArticleBoxModel, inner: ArticleBoxModel, tolerance = .1) => inner.x >= outer.x - tolerance && inner.y >= outer.y - tolerance && inner.x + inner.width <= outer.x + outer.width + tolerance && inner.y + inner.height <= outer.y + outer.height + tolerance;
export const overlaps = (a: ArticleBoxModel, b: ArticleBoxModel, tolerance = .1) => Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>tolerance && Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>tolerance;
export function createArticleGrid(doc: SandboxDocument, cols: number, rows: number): SandboxElement[] {
  const area = contentBounds(doc), gap = doc.pageMaster.gutter * 72;
  const w = (area.width - (cols-1)*gap)/cols, h = (area.height-(rows-1)*gap)/rows;
  return Array.from({length:cols*rows}, (_, i) => { const e = createElement("article", {x:area.x+i%cols*(w+gap),y:area.y+Math.floor(i/cols)*(h+gap),width:w,height:h}); e.article!.readingOrder=i; return e; });
}
