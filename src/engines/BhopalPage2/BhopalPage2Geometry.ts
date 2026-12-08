import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Traced from page 2 of bhopal citi.pdf. All source coordinates are millimetres. */
export const BHOPAL_PAGE2_ID = "BhopalCityPage2" as const;
export const mm = (value: number) => value * 72 / 25.4;
export const BHOPAL_PAGE2_MASTER: PageMaster = {
  id: "bhopal-city-page2-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 31 / 25.4, footerHeight: 11 / 25.4,
  contentX: 5 / 25.4, contentY: 33.16 / 25.4,
  contentWidth: 325.2 / 25.4, contentHeight: 480.84 / 25.4,
  columns: 8, gutter: 4.48 / 25.4,
};
export const BHOPAL_PAGE2_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", intro: "#C4151C",
  cyan: "#00ADEF", peach: "#F7E1D6", agenda: "#E3E2D9",
  orange: "#EF4023", paired: "#FEE6DC", cream: "#FFF9E7",
} as const;

export type ReferenceRect = { x: number; y: number; width: number; height: number };
export type BhopalSlot = ReferenceRect & {
  number: number; name: string; columns: number; headlineSize: number; headlineLines: number;
  image?: ReferenceRect; noPhoto?: boolean; replacementAd?: boolean;
};
// Insets 6/7 are real independent editable stories inside the lead's reserved area.
export const BHOPAL_PAGE2_SLOTS: readonly BhopalSlot[] = [
  { number: 1, name: "Left devotional column", x: 5, y: 33.16, width: 41.12, height: 151.5, columns: 1, headlineSize: 16, headlineLines: 3, noPhoto: true },
  { number: 2, name: "City events column", x: 5.19, y: 188.38, width: 40.93, height: 121.31, columns: 1, headlineSize: 20, headlineLines: 3, noPhoto: true },
  { number: 3, name: "Left short news", x: 5, y: 313, width: 41.12, height: 62.5, columns: 1, headlineSize: 16, headlineLines: 3, noPhoto: true },
  { number: 4, name: "Peach top feature", x: 47.98, y: 33.16, width: 282.22, height: 87.84, columns: 5, headlineSize: 36.23, headlineLines: 1, image: { x: 163.39, y: 62.36, width: 52.32, height: 36.19 } },
  { number: 5, name: "Central lead", x: 49.98, y: 122, width: 197.77, height: 151, columns: 2, headlineSize: 45, headlineLines: 2, image: { x: 49.98, y: 155.78, width: 97.53, height: 63.57 } },
  { number: 6, name: "Inset upper story", x: 152, y: 155.75, width: 95.75, height: 42.2, columns: 1, headlineSize: 16, headlineLines: 2, image: { x: 204.88, y: 156.66, width: 40.9, height: 40.13 } },
  { number: 7, name: "Inset orange banner story", x: 152, y: 198.44, width: 95.75, height: 74.56, columns: 1, headlineSize: 16, headlineLines: 1, image: { x: 153.17, y: 205.24, width: 91.94, height: 49.84 } },
  { number: 8, name: "Peach panel left", x: 50.45, y: 276.08, width: 101.95, height: 99.42, columns: 2, headlineSize: 22, headlineLines: 2, image: { x: 52.39, y: 293.06, width: 61.22, height: 28.26 } },
  { number: 9, name: "Peach panel right", x: 152.4, y: 276.08, width: 95, height: 99.42, columns: 2, headlineSize: 20, headlineLines: 2, image: { x: 153.69, y: 294.39, width: 90.42, height: 34.49 } },
  { number: 10, name: "Right performance story", x: 251.63, y: 123.5, width: 78.48, height: 205.8, columns: 2, headlineSize: 22.42, headlineLines: 3, image: { x: 251.63, y: 150.76, width: 78.48, height: 37.78 } },
  { number: 11, name: "Cream information box", x: 251.72, y: 330.67, width: 78.3, height: 45.99, columns: 1, headlineSize: 18, headlineLines: 2, noPhoto: true },
  { number: 12, name: "Wide lower news", x: 4.88, y: 378.32, width: 201.9, height: 49.5, columns: 2, headlineSize: 29, headlineLines: 1, image: { x: 4.88, y: 390.57, width: 83.82, height: 37.25 } },
  { number: 13, name: "Article replacing left small ad", x: 210.62, y: 378.82, width: 58.7, height: 50.48, columns: 1, headlineSize: 18, headlineLines: 2, replacementAd: true, image: { x: 211.62, y: 394.82, width: 25, height: 18 } },
  { number: 14, name: "Article replacing right small ad", x: 271.32, y: 378.82, width: 58.68, height: 50.48, columns: 1, headlineSize: 18, headlineLines: 2, replacementAd: true, image: { x: 272.32, y: 394.82, width: 25, height: 18 } },
  { number: 15, name: "Bottom cultural feature", x: 5, y: 430.84, width: 160.52, height: 83.16, columns: 4, headlineSize: 30.6, headlineLines: 1, image: { x: 46.03, y: 452.13, width: 77.97, height: 35.43 } },
  { number: 16, name: "Article replacing large bottom ad", x: 169.03, y: 430.66, width: 160.72, height: 81.33, columns: 3, headlineSize: 29, headlineLines: 2, replacementAd: true, image: { x: 170.53, y: 453, width: 77, height: 38 } },
];

export const BHOPAL_PAGE2_TEMPLATE: TemplateDefinition = {
  id: BHOPAL_PAGE2_ID, name: "Bhopal City Page 2 — Articles", storyCount: 16, columnCount: 8, measuredGeometry: true,
  slots: BHOPAL_PAGE2_SLOTS.map(s => ({
    storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.floor((s.x - 5) / 41.1) + 1),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width / 41.1))),
    priority: s.number === 5 ? "lead" : s.number === 4 ? "major" : "secondary",
  })),
};

export function resolveBhopalPage2Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  // Resolve relative to content bounds for the wizard thumbnails and manual-entry
  // capacities. Generation passes the exact measured master, so scale is 1.
  const sx = input.contentWidth / mm(325.2);
  const sy = input.contentHeight / mm(480.84);
  return { templateId: BHOPAL_PAGE2_ID, storyCount: 16, slots: BHOPAL_PAGE2_SLOTS.map((s, i) => ({
    ...BHOPAL_PAGE2_TEMPLATE.slots[i],
    x: input.contentX + mm(s.x - 5) * sx, y: input.contentY + mm(s.y - 33.16) * sy,
    width: mm(s.width) * sx, height: mm(s.height) * sy,
    ...([6, 7].includes(s.number) ? { insetParentStoryNumber: 5 } : {}),
  })) };
}

export const isBhopalPage2 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(s => s.compositionSettings?.editorialTemplateId === BHOPAL_PAGE2_ID);
