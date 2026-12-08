import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

export const SWADESH_PAGE5_ID = "SwadeshJyotiPage5" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type MeasuredRect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE5_MASTER: PageMaster = {
  id: "swadesh-jyoti-page5-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 32 / 25.4, footerHeight: 12 / 25.4,
  contentX: 4.81 / 25.4, contentY: 33.78 / 25.4, contentWidth: 325.3 / 25.4, contentHeight: 479.22 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE5_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#CE171E", lavender: "#E9E6F3", gray: "#A7A9AC" } as const;
export type SwadeshPage5Slot = MeasuredRect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: MeasuredRect; image?: MeasuredRect; replacement?: boolean };
/** Absolute millimetres on physical page 5. Slot 2's wide headline passes above
 * slot 3; their bounding rectangles interlock, but their actual ink never overlaps. */
export const SWADESH_PAGE5_SLOTS: readonly SwadeshPage5Slot[] = [
  { number: 1, name: "Full-width traffic arrangements", x: 5, y: 33.78, width: 325.11, height: 90.22, columns: 8, headlineSize: 34.31, headlineLines: 1, headlineAdvancePt: 35,
    headline: { x: 5.15, y: 41.78, width: 324.71, height: 13.05 } },
  { number: 2, name: "Interlocking police lead", x: 4.92, y: 126.74, width: 223.43, height: 150.06, columns: 3, headlineSize: 45, headlineLines: 2, headlineAdvancePt: 42,
    headline: { x: 59.59, y: 127.7, width: 164.89, height: 30.69 }, image: { x: 4.92, y: 160.21, width: 78.48, height: 60.7 } },
  { number: 3, name: "Centre crime report", x: 128.13, y: 159.5, width: 101.1, height: 115.17, columns: 2, headlineSize: 27, headlineLines: 2, headlineAdvancePt: 29,
    headline: { x: 129.02, y: 167, width: 100.06, height: 19.75 }, image: { x: 128.13, y: 186.79, width: 100.07, height: 31.04 } },
  { number: 4, name: "Upper-right protest report", x: 234.24, y: 127.17, width: 95.87, height: 89.23, columns: 2, headlineSize: 30, headlineLines: 2, headlineAdvancePt: 26,
    headline: { x: 237.44, y: 127.17, width: 90.06, height: 19.41 } },
  { number: 5, name: "Right short police brief", x: 234.24, y: 219.37, width: 51.36, height: 53.41, columns: 1, headlineSize: 15.43, headlineLines: 2, headlineAdvancePt: 16,
    headline: { x: 235.59, y: 219.37, width: 50.01, height: 11.29 } },
  { number: 6, name: "Small notice replaced by article", x: 287.67, y: 220, width: 42.44, height: 52.78, columns: 1, headlineSize: 15, headlineLines: 2, headlineAdvancePt: 16, replacement: true,
    headline: { x: 289.17, y: 222, width: 39.44, height: 12 } },
  { number: 7, name: "Middle-left vandalism report", x: 4.81, y: 280.63, width: 119.7, height: 112.01, columns: 3, headlineSize: 27.43, headlineLines: 2, headlineAdvancePt: 29,
    headline: { x: 5.86, y: 289.08, width: 76.54, height: 20.11 }, image: { x: 4.81, y: 309.31, width: 78.74, height: 38.49 } },
  { number: 8, name: "Centre police memorial report", x: 128.38, y: 280.81, width: 76.23, height: 111.65, columns: 2, headlineSize: 23.14, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 128.53, y: 289.1, width: 75.93, height: 18.35 } },
  { number: 9, name: "Upper large notice replaced by article", x: 209.07, y: 277.02, width: 121.02, height: 110.31, columns: 3, headlineSize: 24, headlineLines: 2, headlineAdvancePt: 26, replacement: true,
    headline: { x: 211.07, y: 279.02, width: 117.02, height: 19.5 } },
  { number: 10, name: "Lower-wide narcotics report", x: 5, y: 394.76, width: 199.61, height: 118.24, columns: 5, headlineSize: 31, headlineLines: 2, headlineAdvancePt: 35,
    headline: { x: 58.04, y: 394.76, width: 146.54, height: 23.28 }, image: { x: 46.02, y: 419.88, width: 78.49, height: 55.49 } },
  { number: 11, name: "Lower large advertisement replaced by article", x: 207.33, y: 389.76, width: 122.28, height: 122.19, columns: 3, headlineSize: 25, headlineLines: 2, headlineAdvancePt: 28, replacement: true,
    headline: { x: 209.33, y: 404.76, width: 118.28, height: 20.5 } },
];
export const SWADESH_PAGE5_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {
  1: ["heavy", "diversion", "march"], 2: ["footage"], 3: [], 4: ["scuffle"], 5: [], 6: [],
  7: ["unions"], 8: [], 9: [], 10: ["operation", "action"], 11: [],
};
export const SWADESH_PAGE5_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE5_ID, name: "Swadesh Jyoti — Page 5 (No Ads)", storyCount: 11, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE5_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.floor((s.x - 4.81) / 41.1) + 1),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width / 41.1))), priority: s.number === 2 ? "lead" : s.number === 1 || s.number === 10 ? "major" : "secondary" })),
};
export function resolveSwadeshPage5Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / mm(325.3), sy = input.contentHeight / mm(479.22);
  return { templateId: SWADESH_PAGE5_ID, storyCount: 11, slots: SWADESH_PAGE5_SLOTS.map((s, i) => ({ ...SWADESH_PAGE5_TEMPLATE.slots[i],
    x: input.contentX + mm(s.x - 4.81) * sx, y: input.contentY + mm(s.y - 33.78) * sy, width: mm(s.width) * sx, height: mm(s.height) * sy })) };
}
export const isSwadeshPage5 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s => s.compositionSettings?.editorialTemplateId === SWADESH_PAGE5_ID);
