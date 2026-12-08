import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 2.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE2_ID = "ShabdTodayPage2" as const;
export const SHABD_PAGE2_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE2_MASTER: PageMaster = {
  id: "shabd-today-page2-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1397.34 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE2_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24",
  yellow: "#FFDD04", border: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
export type ShabdPage2Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE2_SLOTS: readonly ShabdPage2Slot[] = [
  { number: 1, name: "Upper-left five-column lead", x: 17.29, y: 79.37, width: 558.51, height: 385.91, columns: 5,
    headline: { x: 22.5, y: 82.5, width: 545.5, height: 45.5 }, headlineSize: 48.9, headlineLines: 1,
    image: { x: 131.38, y: 157.1, width: 330.33, height: 211.01 } },
  { number: 2, name: "Upper-right photo-first bordered story", x: 588.69, y: 81.86, width: 328.35, height: 561.5, columns: 2,
    headline: { x: 604.95, y: 313, width: 292.61, height: 51.5 }, headlineSize: 25.89, headlineLines: 2,
    image: { x: 599.97, y: 90.88, width: 304.39, height: 217.04 }, imageFirst: true },
  { number: 3, name: "Left middle report with right-hand photo", x: 17.29, y: 475.84, width: 559.08, height: 169.47, columns: 1,
    headline: { x: 21.5, y: 478.5, width: 550.5, height: 22 }, headlineSize: 24.1, headlineLines: 1,
    image: { x: 299.53, y: 506.45, width: 276.84, height: 138.66 } },
  { number: 4, name: "Left market photo report", x: 17.29, y: 654.94, width: 216.26, height: 406.7, columns: 1,
    headline: { x: 21.97, y: 657.5, width: 206.93, height: 35.5 }, headlineSize: 17.96, headlineLines: 2,
    image: { x: 17.29, y: 698.88, width: 216.26, height: 135.17 } },
  { number: 5, name: "Six-column central rose-farming feature", x: 245.45, y: 651.5, width: 672.58, height: 390.03, columns: 6,
    headline: { x: 247.83, y: 655, width: 667.87, height: 94.5 }, headlineSize: 48.14, headlineLines: 2,
    image: { x: 359.54, y: 752.67, width: 444.42, height: 213.21 } },
  { number: 6, name: "Lower-left text report", x: 17.29, y: 1063.91, width: 216.26, height: 410.92, columns: 1,
    headline: { x: 18.29, y: 1065, width: 207.82, height: 17 }, headlineSize: 17.96, headlineLines: 1 },
  { number: 7, name: "Lower cyber report with bold left inset", x: 245.45, y: 1053.57, width: 216.26, height: 423.14, columns: 2,
    headline: { x: 247.32, y: 1055, width: 212.53, height: 48 }, headlineSize: 27.46, headlineLines: 2 },
  { number: 8, name: "Lower-right mock-drill photo report", x: 473.62, y: 1053.57, width: 444.41, height: 304.57, columns: 4,
    headline: { x: 477.81, y: 1055, width: 436.04, height: 25.5 }, headlineSize: 27.46, headlineLines: 1,
    image: { x: 587.7, y: 1084.46, width: 216.26, height: 128.86 } },
  { number: 9, name: "Bottom yellow-strip committee brief", x: 473.62, y: 1366.5, width: 444.41, height: 108.33, columns: 1,
    headline: { x: 477.62, y: 1369.5, width: 436.41, height: 17.5 }, headlineSize: 17.96, headlineLines: 1 },
];
export const SHABD_PAGE2_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE2_ID, name: "Shabd Today — Page 2", storyCount: 9,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE2_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 1 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage2Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE2_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE2_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE2_ID, storyCount: 9, slots: SHABD_PAGE2_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE2_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE2_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE2_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage2 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE2_ID);
