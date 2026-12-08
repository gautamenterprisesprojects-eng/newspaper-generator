import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 3.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE3_ID = "ShabdTodayPage3" as const;
export const SHABD_PAGE3_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE3_MASTER: PageMaster = {
  id: "shabd-today-page3-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1396.34 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE3_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24",
  yellow: "#FFF584", green: "#F0F7EC", grey: "#77787B", darkGrey: "#58595B", border: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
/** Source body type sizes and baseline advances differ between articles. */
export const SHABD_PAGE3_BODY_TYPE = [
  { size: 11.516, advance: 11.178 },
  { size: 11.3463, advance: 11.4697 },
  { size: 11.2924, advance: 11.3725 },
  { size: 11.2334, advance: 11.4697 },
  { size: 11.1192, advance: 11.0807 },
  { size: 11.4581, advance: 11.3724 },
  { size: 11.2924, advance: 11.2753 },
  { size: 11.2924, advance: 11.3725 },
] as const;
export type ShabdPage3Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE3_SLOTS: readonly ShabdPage3Slot[] = [
  {
    "number": 1,
    "name": "Upper-left split-colour classroom lead",
    "x": 19.79,
    "y": 79.37,
    "width": 540.6,
    "height": 482.68,
    "columns": 3,
    "headline": {
      "x": 20.74,
      "y": 84,
      "width": 539.52,
      "height": 114
    },
    "headlineSize": 57.07,
    "headlineLines": 2,
    "image": {
      "x": 19.79,
      "y": 211.16,
      "width": 354.31,
      "height": 264.5
    }
  },
  {
    "number": 2,
    "name": "Upper-right ration report with yellow strip",
    "x": 569.73,
    "y": 81.67,
    "width": 350.49,
    "height": 478.77,
    "columns": 3,
    "headline": {
      "x": 571.21,
      "y": 84,
      "width": 346.94,
      "height": 48
    },
    "headlineSize": 27.49,
    "headlineLines": 2,
    "image": {
      "x": 570.24,
      "y": 162.21,
      "width": 349.98,
      "height": 208.56
    }
  },
  {
    "number": 3,
    "name": "Left police report",
    "x": 19.8,
    "y": 580.82,
    "width": 216.26,
    "height": 511.9,
    "columns": 1,
    "headline": {
      "x": 24.76,
      "y": 586,
      "width": 206.1,
      "height": 49
    },
    "headlineSize": 19.14,
    "headlineLines": 3,
    "image": {
      "x": 25.83,
      "y": 645.88,
      "width": 205.61,
      "height": 140.7
    }
  },
  {
    "number": 4,
    "name": "Middle elephant feature",
    "x": 247.73,
    "y": 580.37,
    "width": 330,
    "height": 406.94,
    "columns": 3,
    "headline": {
      "x": 249.3,
      "y": 584,
      "width": 326.85,
      "height": 84
    },
    "headlineSize": 50.08,
    "headlineLines": 2,
    "image": {
      "x": 361.7,
      "y": 675.14,
      "width": 216.04,
      "height": 153.21
    }
  },
  {
    "number": 5,
    "name": "Middle-right grey fire report",
    "x": 589.63,
    "y": 580.37,
    "width": 330,
    "height": 405.03,
    "columns": 3,
    "headline": {
      "x": 596.41,
      "y": 584,
      "width": 316.44,
      "height": 77
    },
    "headlineSize": 44.19,
    "headlineLines": 2,
    "image": {
      "x": 703.59,
      "y": 720.89,
      "width": 216.04,
      "height": 166.95
    }
  },
  {
    "number": 6,
    "name": "Lower-left temple photo report",
    "x": 19.8,
    "y": 1095.72,
    "width": 216.26,
    "height": 377.36,
    "columns": 1,
    "headline": {
      "x": 24.76,
      "y": 1096,
      "width": 206.1,
      "height": 32
    },
    "headlineSize": 19.14,
    "headlineLines": 2,
    "image": {
      "x": 24.91,
      "y": 1137.44,
      "width": 205.51,
      "height": 149.33
    }
  },
  {
    "number": 7,
    "name": "Lower-centre arrest feature with yellow kicker",
    "x": 247.73,
    "y": 994.63,
    "width": 443.97,
    "height": 478.45,
    "columns": 4,
    "headline": {
      "x": 250.34,
      "y": 1035,
      "width": 438.8,
      "height": 53
    },
    "headlineSize": 55.33,
    "headlineLines": 1,
    "image": {
      "x": 247.73,
      "y": 1119.96,
      "width": 330,
      "height": 220.87
    }
  },
  {
    "number": 8,
    "name": "Lower-right pale-green temple feature",
    "x": 703.59,
    "y": 994.63,
    "width": 216.04,
    "height": 478.45,
    "columns": 1,
    "headline": {
      "x": 709.99,
      "y": 998,
      "width": 203.12,
      "height": 68
    },
    "headlineSize": 23.03,
    "headlineLines": 3,
    "image": {
      "x": 712.27,
      "y": 1072.75,
      "width": 198.93,
      "height": 153.68
    }
  }
];
export const SHABD_PAGE3_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE3_ID, name: "Shabd Today — Page 3", storyCount: 8,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE3_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 1 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage3Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE3_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE3_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE3_ID, storyCount: 8, slots: SHABD_PAGE3_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE3_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE3_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE3_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage3 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE3_ID);
