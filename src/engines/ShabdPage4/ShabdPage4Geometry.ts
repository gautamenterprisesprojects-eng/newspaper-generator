import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 4.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE4_ID = "ShabdTodayPage4" as const;
export const SHABD_PAGE4_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE4_MASTER: PageMaster = {
  id: "shabd-today-page4-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1396.63 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE4_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24",
  grey: "#DDDEE0", peach: "#FDE7DC", border: "#231F20", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
/** Source body type sizes and baseline advances differ between articles. */
export const SHABD_PAGE4_BODY_TYPE = [
  { size: 11.165784, advance: 11.520264 },
  { size: 10.999475, advance: 11.520264 },
  { size: 11.165784, advance: 11.520264 },
  { size: 11.165784, advance: 11.520264 },
] as const;
/** These retained reference features are artwork, separate from live articles. */
export const SHABD_PAGE4_FURNITURE = {
  thoughtLabel: { x: 24.387, y: 90.654, width: 208.979, height: 52.085 },
  bottom: { x: 14.17, y: 1069.8, width: 907.09, height: 408.1 },
} as const;
export type ShabdPage4Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE4_SLOTS: readonly ShabdPage4Slot[] = [
  {
    "number": 1,
    "name": "Full-width editorial with grey title band",
    "x": 15.294,
    "y": 81.7,
    "width": 904.677,
    "height": 277.3,
    "columns": 6,
    "headline": {
      "x": 246.5,
      "y": 96,
      "width": 661.5,
      "height": 43
    },
    "headlineSize": 55.239,
    "headlineLines": 1,
    "image": {
      "x": 323.485,
      "y": 150.99,
      "width": 289.163,
      "height": 150.676
    }
  },
  {
    "number": 2,
    "name": "Five-column opinion with central court photo",
    "x": 15.294,
    "y": 366.472,
    "width": 637.455,
    "height": 512.553,
    "columns": 5,
    "headline": {
      "x": 20,
      "y": 371,
      "width": 628,
      "height": 35.5
    },
    "headlineSize": 45.634,
    "headlineLines": 1,
    "image": {
      "x": 274.179,
      "y": 413.694,
      "width": 247.748,
      "height": 141.559
    }
  },
  {
    "number": 3,
    "name": "Tall right opinion with peach headline panel",
    "x": 664.229,
    "y": 362.255,
    "width": 255.742,
    "height": 700.332,
    "columns": 2,
    "headline": {
      "x": 670,
      "y": 369,
      "width": 244,
      "height": 62.5
    },
    "headlineSize": 31.318,
    "headlineLines": 2,
    "image": {
      "x": 797.496,
      "y": 436.907,
      "width": 122.438,
      "height": 114.786
    }
  },
  {
    "number": 4,
    "name": "Bordered four-column lower editorial brief",
    "x": 15.294,
    "y": 885.98,
    "width": 637.455,
    "height": 172.855,
    "columns": 4,
    "headline": {
      "x": 27.608,
      "y": 895,
      "width": 611.407,
      "height": 20.5
    },
    "headlineSize": 24.87,
    "headlineLines": 1
  }
];
export const SHABD_PAGE4_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE4_ID, name: "Shabd Today — Page 4", storyCount: 4,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE4_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 1 ? "lead" : slot.number === 2 ? "major" : "secondary" })),
};
export function resolveShabdPage4Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE4_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE4_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE4_ID, storyCount: 4, slots: SHABD_PAGE4_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE4_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE4_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE4_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage4 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE4_ID);
