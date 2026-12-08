import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 8.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE8_ID = "ShabdTodayPage8" as const;
export const SHABD_PAGE8_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE8_MASTER: PageMaster = {
  id: "shabd-today-page8-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1397.30 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE8_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", rail: "#E0F1EC",
  pink: "#FCDDDC", border: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x:number;y:number;width:number;height:number };
export const SHABD_PAGE8_BODY_TYPE = Array.from({length:9},(_,index)=>index===8
  ? {size:11.2214,advance:11.3647} : {size:11.2214,advance:11.1735});
export const SHABD_PAGE8_PANELS = {
  rail: {x:15.916,y:101.288,width:163.977,height:1065.952},
  lead: {x:635.961,y:212.803,width:284.304,height:264.057},
  case: {x:660.258,y:669.408,width:260.008,height:192.031},
  brief: {x:732.724,y:1174.759,width:187.085,height:299.533},
  photoBorder: {x:327.5636,y:923.33,width:125.4882,height:104.6289},
} as const;
export type ShabdPage8Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE8_SLOTS: readonly ShabdPage8Slot[] = [
  {
    "number": 1,
    "name": "Upper green national brief",
    "x": 15.916,
    "y": 101.288,
    "width": 163.977,
    "height": 441,
    "columns": 1,
    "headline": {
      "x": 26.329,
      "y": 112,
      "width": 143.924,
      "height": 29.525
    },
    "headlineSize": 16.5698,
    "headlineLines": 2
  },
  {
    "number": 2,
    "name": "Lower green national photo brief",
    "x": 15.916,
    "y": 542.288,
    "width": 163.977,
    "height": 624.952,
    "columns": 1,
    "headline": {
      "x": 26.291,
      "y": 546,
      "width": 144.02,
      "height": 46.454
    },
    "headlineSize": 17.5639,
    "headlineLines": 3,
    "image": {
      "x": 28.378901,
      "y": 598.422974,
      "width": 139.984701,
      "height": 85.869201
    }
  },
  {
    "number": 3,
    "name": "Large national lead with green two-column panel",
    "x": 191.458,
    "y": 80.612,
    "width": 728.807,
    "height": 396.583,
    "columns": 5,
    "headline": {
      "x": 196.787,
      "y": 91,
      "width": 718.253,
      "height": 120.298
    },
    "headlineSize": 66.5747,
    "headlineLines": 2,
    "image": {
      "x": 339.004211,
      "y": 215.9646,
      "width": 284.521302,
      "height": 176.691894
    }
  },
  {
    "number": 4,
    "name": "Middle-left text-only national report",
    "x": 191.458,
    "y": 485.933,
    "width": 190.248,
    "height": 377.33,
    "columns": 1,
    "headline": {
      "x": 193.086,
      "y": 491,
      "width": 186.985,
      "height": 56.543
    },
    "headlineSize": 21.467,
    "headlineLines": 3
  },
  {
    "number": 5,
    "name": "Middle-right national feature with pink two-column callout",
    "x": 389.871,
    "y": 484.644,
    "width": 530.394,
    "height": 377.406,
    "columns": 4,
    "headline": {
      "x": 398.374,
      "y": 490,
      "width": 513.42,
      "height": 60.728
    },
    "headlineSize": 39.031,
    "headlineLines": 2,
    "image": {
      "x": 390.858185,
      "y": 560.633667,
      "width": 258.991607,
      "height": 137.632507
    }
  },
  {
    "number": 6,
    "name": "Lower-centre three-column portrait report",
    "x": 191.458,
    "y": 868.382,
    "width": 396.736,
    "height": 299.163,
    "columns": 3,
    "headline": {
      "x": 197.006,
      "y": 875,
      "width": 385.693,
      "height": 39.582
    },
    "headlineSize": 26.3459,
    "headlineLines": 2,
    "image": {
      "x": 327.199707,
      "y": 923.982483,
      "width": 126.103394,
      "height": 104.288391
    }
  },
  {
    "number": 7,
    "name": "Lower-right two-column national photo report",
    "x": 599.58,
    "y": 866.988,
    "width": 320.685,
    "height": 297.903,
    "columns": 2,
    "headline": {
      "x": 607.146,
      "y": 874,
      "width": 305.578,
      "height": 35.844
    },
    "headlineSize": 24.3944,
    "headlineLines": 2,
    "image": {
      "x": 765.082092,
      "y": 918.940125,
      "width": 155.027893,
      "height": 75.322082
    }
  },
  {
    "number": 8,
    "name": "Bottom four-column national portrait report",
    "x": 15.896,
    "y": 1174.278,
    "width": 709.365,
    "height": 297.779,
    "columns": 4,
    "headline": {
      "x": 29.069,
      "y": 1180,
      "width": 688.424,
      "height": 20.993
    },
    "headlineSize": 32.2005,
    "headlineLines": 1,
    "image": {
      "x": 191.109299,
      "y": 1211.122192,
      "width": 174.439102,
      "height": 110.152954
    }
  },
  {
    "number": 9,
    "name": "Bottom-right bordered national brief",
    "x": 732.236,
    "y": 1174.271,
    "width": 188.061,
    "height": 300.509,
    "columns": 1,
    "headline": {
      "x": 741,
      "y": 1183,
      "width": 175.289,
      "height": 53.435
    },
    "headlineSize": 19.5155,
    "headlineLines": 3
  }
];
export const SHABD_PAGE8_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE8_ID, name: "Shabd Today — Page 8", storyCount: 9,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE8_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 3 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage8Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE8_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE8_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE8_ID, storyCount: 9, slots: SHABD_PAGE8_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE8_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE8_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE8_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage8 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE8_ID);
