import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

export const SWADESH_PAGE3_ID = "SwadeshJyotiPage3" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type MeasuredRect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE3_MASTER: PageMaster = {
  id: "swadesh-jyoti-page3-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 35 / 25.4, footerHeight: 12 / 25.4,
  contentX: 4.9 / 25.4, contentY: 37.6 / 25.4,
  contentWidth: 325.5 / 25.4, contentHeight: 475.4 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE3_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", deepRed: "#B51217",
  sand: "#FAECC5", cyan: "#C9E3E6", cream: "#FBF3DE", gray: "#E2E3E4",
  ice: "#E8F2F3", yellow: "#FFF579",
} as const;

export type SwadeshPage3Slot = MeasuredRect & {
  number: number; name: string; columns: number; headlineSize: number;
  headlineLines: number; headlineAdvancePt: number; headline: MeasuredRect; image: MeasuredRect;
};
/** Absolute millimetres traced from PDF page 3, including its irregular columns. */
export const SWADESH_PAGE3_SLOTS: readonly SwadeshPage3Slot[] = [
  { number: 1, name: "Upper left political report", x: 4.9, y: 37.6, width: 119.6, height: 117.4, columns: 3,
    headlineSize: 22.91, headlineLines: 2, headlineAdvancePt: 28, headline: { x: 5, y: 37.6, width: 119.4, height: 18.7 },
    image: { x: 4.91, y: 57.9, width: 78.48, height: 32.19 } },
  { number: 2, name: "Upper right feature with three inset panels", x: 128.25, y: 37.6, width: 201.75, height: 117.4, columns: 4,
    headlineSize: 29, headlineLines: 2, headlineAdvancePt: 34, headline: { x: 129.7, y: 46.83, width: 198.7, height: 22.22 },
    image: { x: 128.25, y: 69.63, width: 95.91, height: 36.8 } },
  { number: 3, name: "Construction lead with rules and quotation panels", x: 5, y: 159.1, width: 201.63, height: 178.42, columns: 5,
    headlineSize: 50, headlineLines: 2, headlineAdvancePt: 47, headline: { x: 66, y: 159.19, width: 140.3, height: 33.51 },
    image: { x: 46.05, y: 201.15, width: 119.75, height: 70.75 } },
  { number: 4, name: "Middle right city report with tinted inset", x: 210.52, y: 159.7, width: 119.88, height: 177.69, columns: 3,
    headlineSize: 27.66, headlineLines: 2, headlineAdvancePt: 35, headline: { x: 210.9, y: 159.7, width: 118.8, height: 22.93 },
    image: { x: 210.52, y: 183.24, width: 119.88, height: 61.47 } },
  { number: 5, name: "Lower left transport report", x: 5, y: 341.49, width: 78.34, height: 171.51, columns: 2,
    headlineSize: 23, headlineLines: 3, headlineAdvancePt: 22, headline: { x: 5.2, y: 341.49, width: 78, height: 23.63 },
    image: { x: 21.12, y: 365.9, width: 62.22, height: 40.26 } },
  { number: 6, name: "Lower wide lead with ribbon and yellow information boxes", x: 87.25, y: 341.41, width: 242.75, height: 171.59, columns: 5,
    headlineSize: 40, headlineLines: 2, headlineAdvancePt: 45, headline: { x: 129.89, y: 353.73, width: 198.6, height: 29.98 },
    image: { x: 134.69, y: 386.43, width: 134.98, height: 52.5 } },
];

export const SWADESH_PAGE3_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {
  1: [], 2: ["national", "staff", "heritage"], 3: ["site", "quote", "rules"],
  4: ["speaker", "fireworks"], 5: ["technology"],
  6: ["baseRate", "appeal", "returnPass", "exemptions", "index", "localPass"],
};
export const SWADESH_PAGE3_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE3_ID, name: "Swadesh Jyoti — Page 3", storyCount: 6, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE3_SLOTS.map(s => ({ storyNumber: s.number, row: s.number,
    columnStart: Math.min(8, Math.floor((s.x - 4.9) / 41.1) + 1),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width / 41.1))),
    priority: s.number === 3 ? "lead" : s.number === 6 ? "major" : "secondary" })),
};
export function resolveSwadeshPage3Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / mm(325.5), sy = input.contentHeight / mm(475.4);
  return { templateId: SWADESH_PAGE3_ID, storyCount: 6, slots: SWADESH_PAGE3_SLOTS.map((s, i) => ({
    ...SWADESH_PAGE3_TEMPLATE.slots[i], x: input.contentX + mm(s.x - 4.9) * sx,
    y: input.contentY + mm(s.y - 37.6) * sy, width: mm(s.width) * sx, height: mm(s.height) * sy,
  })) };
}
export const isSwadeshPage3 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(s => s.compositionSettings?.editorialTemplateId === SWADESH_PAGE3_ID);
