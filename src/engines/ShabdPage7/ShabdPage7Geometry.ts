import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 7.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE7_ID = "ShabdTodayPage7" as const;
export const SHABD_PAGE7_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE7_MASTER: PageMaster = {
  id: "shabd-today-page7-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 72 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1350.63 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE7_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", rail: "#E0F1EC",
  pink: "#FCE0E0", yellow: "#FFF2D5", magenta: "#ED1650", border: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
export const SHABD_PAGE7_BODY_TYPE = Array.from({ length: 8 }, (_, index) => index === 3
  ? { size: 11.0729, advance: 10.6030 } : { size: 11.0203, advance: 10.7875 });
export const SHABD_PAGE7_PANELS = {
  rail: { x:16.538,y:102.018,width:163.812,height:1073.374 },
  pink: { x:746.118,y:82.057,width:173.862,height:253.513 },
  banner: { x:191.904,y:343.416,width:728.076,height:39.203 },
  yellow: { x:674.356,y:531.633,width:245.624,height:644.478 },
  analysis: { x:192.410614,y:891.391663,width:472.383392,height:284.269714 },
  bottom: { x:565.11969,y:1292.244873,width:354.40216,height:134.810424 },
  imprint: { x:14.59,y:1440.42,width:906.25,height:35.16 },
} as const;
export type ShabdPage7Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE7_SLOTS: readonly ShabdPage7Slot[] = [
  {
    "number": 1,
    "name": "Upper green international brief",
    "x": 16.538,
    "y": 102.018,
    "width": 163.812,
    "height": 772.482,
    "columns": 1,
    "headline": {
      "x": 31.116,
      "y": 112,
      "width": 135.442,
      "height": 46.39
    },
    "headlineSize": 17.2491,
    "headlineLines": 3,
    "image": {
      "x": 26.3986,
      "y": 167.378708,
      "width": 144.257803,
      "height": 88.481399
    }
  },
  {
    "number": 2,
    "name": "Lower green international brief",
    "x": 16.538,
    "y": 874.5,
    "width": 163.812,
    "height": 300.892,
    "columns": 1,
    "headline": {
      "x": 27.43,
      "y": 883,
      "width": 142.813,
      "height": 27.615
    },
    "headlineSize": 16.089,
    "headlineLines": 2
  },
  {
    "number": 3,
    "name": "International lead with pink side callout",
    "x": 191.904,
    "y": 82.057,
    "width": 728.076,
    "height": 254.592,
    "columns": 3,
    "headline": {
      "x": 202.047,
      "y": 88,
      "width": 527.546,
      "height": 70.683
    },
    "headlineSize": 39.9402,
    "headlineLines": 2,
    "image": {
      "x": 376.701813,
      "y": 163.082138,
      "width": 174.127533,
      "height": 173.158096
    }
  },
  {
    "number": 4,
    "name": "Magenta headline and portrait report",
    "x": 191.904,
    "y": 343.416,
    "width": 728.076,
    "height": 182.943,
    "columns": 3,
    "headline": {
      "x": 380.032,
      "y": 350,
      "width": 535.243,
      "height": 25
    },
    "headlineSize": 30.5644,
    "headlineLines": 1,
    "image": {
      "x": 197.212601,
      "y": 349.4646,
      "width": 167.981705,
      "height": 176.391784
    }
  },
  {
    "number": 5,
    "name": "Middle-left international photo report",
    "x": 191.9039,
    "y": 532.896,
    "width": 473.090118,
    "height": 352.601,
    "columns": 3,
    "headline": {
      "x": 201.458,
      "y": 538,
      "width": 453.996,
      "height": 51.526
    },
    "headlineSize": 33.54,
    "headlineLines": 2,
    "image": {
      "x": 191.9039,
      "y": 599.538574,
      "width": 308.852112,
      "height": 119.571717
    }
  },
  {
    "number": 6,
    "name": "Tall yellow international feature",
    "x": 674.356,
    "y": 531.633,
    "width": 245.624,
    "height": 644.478,
    "columns": 1,
    "headline": {
      "x": 685.291,
      "y": 540,
      "width": 223.719,
      "height": 74.304
    },
    "headlineSize": 32.5817,
    "headlineLines": 3,
    "image": {
      "x": 783.507996,
      "y": 707.735229,
      "width": 127.94281,
      "height": 124.503296
    }
  },
  {
    "number": 7,
    "name": "Bordered lower-centre world analysis",
    "x": 192.410614,
    "y": 891.391663,
    "width": 472.383392,
    "height": 284.269714,
    "columns": 3,
    "headline": {
      "x": 203.653,
      "y": 902,
      "width": 459.386,
      "height": 13.5
    },
    "headlineSize": 18.6804,
    "headlineLines": 1,
    "image": {
      "x": 359.55069,
      "y": 919.703003,
      "width": 301.412689,
      "height": 127.344116
    }
  },
  {
    "number": 8,
    "name": "Full-width bottom report and bordered callout",
    "x": 16.518,
    "y": 1184.501,
    "width": 903.462,
    "height": 244.353615,
    "columns": 5,
    "headline": {
      "x": 30.785,
      "y": 1190,
      "width": 880.813,
      "height": 20.481
    },
    "headlineSize": 34.4983,
    "headlineLines": 1,
    "image": {
      "x": 199.563202,
      "y": 1220.210571,
      "width": 172.179718,
      "height": 208.644043
    }
  }
];
export const SHABD_PAGE7_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE7_ID, name: "Shabd Today — Page 7", storyCount: 8,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE7_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 3 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage7Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE7_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE7_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE7_ID, storyCount: 8, slots: SHABD_PAGE7_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE7_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE7_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE7_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage7 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE7_ID);
