import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

export const SWADESH_PAGE6_ID = "SwadeshJyotiPage6" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type Page6Rect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE6_MASTER: PageMaster = {
  id: "swadesh-jyoti-page6-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 29.71 / 25.4, footerHeight: 12 / 25.4,
  contentX: 4.94 / 25.4, contentY: 29.77 / 25.4, contentWidth: 325.82 / 25.4, contentHeight: 483.23 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE6_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", deepRed: "#CE171E", peach: "#FFEDD2", gold: "#F5DA7A", gray: "#C7C9CB", footnote: "#E7E7E8" } as const;
export type SwadeshPage6Slot = Page6Rect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: Page6Rect; image?: Page6Rect };
/** Absolute millimetres measured on physical PDF page 6: six opinion sections, no ads. */
export const SWADESH_PAGE6_SLOTS: readonly SwadeshPage6Slot[] = [
  { number: 1, name: "Left editorial with quote and pull quote", x: 4.94, y: 29.77, width: 78.43, height: 311.96, columns: 1, headlineSize: 27.2, headlineLines: 2, headlineAdvancePt: 30,
    headline: { x: 13.68, y: 54.85, width: 62.97, height: 19.89 } },
  { number: 2, name: "Upper opinion lead with author and illustration", x: 87.18, y: 31.47, width: 243.58, height: 243.95, columns: 3, headlineSize: 39.64, headlineLines: 1, headlineAdvancePt: 40,
    headline: { x: 88.91, y: 46.1, width: 241.17, height: 17.71 }, image: { x: 170.34, y: 99.29, width: 78.23, height: 43.12 } },
  { number: 3, name: "Lower cultural feature with author and central illustration", x: 87.25, y: 278.97, width: 144.66, height: 234.03, columns: 2, headlineSize: 35.16, headlineLines: 1, headlineAdvancePt: 36,
    headline: { x: 88.04, y: 278.97, width: 143.42, height: 13.41 }, image: { x: 121.7, y: 347.48, width: 75.94, height: 42.42 } },
  { number: 4, name: "Lower-right digital rights opinion", x: 238.7, y: 277.8, width: 92.06, height: 235.2, columns: 2, headlineSize: 25.98, headlineLines: 2, headlineAdvancePt: 32,
    headline: { x: 239.32, y: 277.8, width: 90.05, height: 21.88 }, image: { x: 284.33, y: 404.73, width: 46.23, height: 25.78 } },
  { number: 5, name: "Amrit Kalash column", x: 5, y: 343.85, width: 78.6, height: 104.8, columns: 1, headlineSize: 24.18, headlineLines: 1, headlineAdvancePt: 25,
    headline: { x: 26.75, y: 357.01, width: 53.93, height: 9.09 } },
  { number: 6, name: "Bodh Katha column", x: 5.07, y: 448.71, width: 78.64, height: 64.29, columns: 1, headlineSize: 25, headlineLines: 1, headlineAdvancePt: 26,
    headline: { x: 28.55, y: 461.83, width: 50.61, height: 8.82 } },
];
export const PAGE6_PORTRAITS: Readonly<Record<number, Page6Rect>> = {
  2: { x: 87.43, y: 65.87, width: 28.7, height: 31.98 },
  3: { x: 87.32, y: 294.26, width: 22.61, height: 30.35 },
  4: { x: 266.78, y: 300.43, width: 22.12, height: 27.58 },
};
export const PAGE6_PHOTO_BORDERS: Readonly<Record<number, Page6Rect>> = {
  2: { x: 169.59, y: 99.36, width: 79.07, height: 42.93 },
  3: { x: 121.84, y: 347.57, width: 75.82, height: 42.25 },
  4: { x: 284.43, y: 404.62, width: 46.33, height: 25.79 },
};
export const SWADESH_PAGE6_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {
  1: [], 2: [], 3: ["verse1", "verse2", "verse3", "verse4", "verse5"], 4: [], 5: [], 6: [],
};
export const SWADESH_PAGE6_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE6_ID, name: "Swadesh Jyoti — Page 6 (Vichar Pravah)", storyCount: 6, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE6_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.floor((s.x - 4.94) / 41.1) + 1),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width / 41.1))), priority: s.number === 2 ? "lead" : s.number === 3 ? "major" : "secondary" })),
};
export function resolveSwadeshPage6Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / mm(325.82), sy = input.contentHeight / mm(483.23);
  return { templateId: SWADESH_PAGE6_ID, storyCount: 6, slots: SWADESH_PAGE6_SLOTS.map((s, i) => ({ ...SWADESH_PAGE6_TEMPLATE.slots[i],
    x: input.contentX + mm(s.x - 4.94) * sx, y: input.contentY + mm(s.y - 29.77) * sy, width: mm(s.width) * sx, height: mm(s.height) * sy })) };
}
export const isSwadeshPage6 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s => s.compositionSettings?.editorialTemplateId === SWADESH_PAGE6_ID);
