import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 1.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE1_ID = "ShabdTodayPage1" as const;
export const SHABD_PAGE1_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE1_MASTER: PageMaster = {
  id: "shabd-today-page1-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 188.74 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 193.467 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1283.203 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE1_COLORS = {
 paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", orange: "#F04E24",
 gray: "#58595B", yellow: "#FFE881", border: "#808285", rule: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x:number;y:number;width:number;height:number };
export const SHABD_PAGE1_BODY_TYPE = Array.from({length:9},(_,i)=>i<2?{size:11.062,advance:11.419}:{size:11.565,advance:11.876});
export const SHABD_PAGE1_PANELS = {
 rail: {x:15.51139,y:215.866943,width:163.261422,height:912.970947},
 centre: {x:188.136902,y:630.023743,width:501.719177,height:498.815124},
 bridge: {x:831.139,y:855.781,width:87.805,height:278.557},
 yellow: {x:588.075562,y:1250.023514,width:329.83966,height:20.113129},
} as const;
/** The second measured picture belongs to article five, never another story. */
export const SHABD_PAGE1_INSET = {x:198.097198,y:1007.468384,width:118.953308,height:77.572876} as const;
export type ShabdPage1Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE1_SLOTS: readonly ShabdPage1Slot[] = [
  {
    "number": 1,
    "name": "Upper rail photo brief",
    "x": 25.315,
    "y": 227.806,
    "width": 140.153,
    "height": 444.587,
    "columns": 1,
    "headline": {
      "x": 28.136,
      "y": 231,
      "width": 134.52,
      "height": 36.1
    },
    "headlineSize": 19.603,
    "headlineLines": 2,
    "image": {
      "x": 25.8533,
      "y": 368.439819,
      "width": 137.630007,
      "height": 77.922607
    }
  },
  {
    "number": 2,
    "name": "Lower rail photo brief",
    "x": 25.824,
    "y": 678.484,
    "width": 140.153,
    "height": 444.587,
    "columns": 1,
    "headline": {
      "x": 29.146,
      "y": 681,
      "width": 133.51,
      "height": 36.1
    },
    "headlineSize": 19.603,
    "headlineLines": 2,
    "image": {
      "x": 27.706499,
      "y": 848.776855,
      "width": 137.975004,
      "height": 85.78302
    }
  },
  {
    "number": 3,
    "name": "Upper-left two-column photo report",
    "x": 188.054,
    "y": 193.467,
    "width": 278.075,
    "height": 432.621,
    "columns": 2,
    "headline": {
      "x": 189.047,
      "y": 195,
      "width": 270.912,
      "height": 69
    },
    "headlineSize": 40.225,
    "headlineLines": 2,
    "image": {
      "x": 189.937195,
      "y": 291.195251,
      "width": 271.931091,
      "height": 134.655091
    }
  },
  {
    "number": 4,
    "name": "Large energy lead with photo and three-column body",
    "x": 474.397,
    "y": 193.467,
    "width": 444.548,
    "height": 426.997,
    "columns": 4,
    "headline": {
      "x": 502.711,
      "y": 199,
      "width": 393.24,
      "height": 139
    },
    "headlineSize": 77.038,
    "headlineLines": 2,
    "image": {
      "x": 593.456909,
      "y": 368.064148,
      "width": 213.138184,
      "height": 103.2005
    }
  },
  {
    "number": 5,
    "name": "Bordered centre lead with portrait and second photo",
    "x": 188.137,
    "y": 630.024,
    "width": 501.719,
    "height": 498.815,
    "columns": 4,
    "headline": {
      "x": 208.868,
      "y": 649,
      "width": 460.836,
      "height": 136
    },
    "headlineSize": 72.533,
    "headlineLines": 2,
    "image": {
      "x": 368.019501,
      "y": 813.514648,
      "width": 158.723907,
      "height": 108.955078
    }
  },
  {
    "number": 6,
    "name": "Middle-right bridge report",
    "x": 701.119,
    "y": 621.919,
    "width": 217.826,
    "height": 512.419,
    "columns": 2,
    "headline": {
      "x": 704.487,
      "y": 631,
      "width": 211.465,
      "height": 62
    },
    "headlineSize": 37.209,
    "headlineLines": 2,
    "image": {
      "x": 701.119202,
      "y": 763.513733,
      "width": 215.827576,
      "height": 104.125794
    }
  },
  {
    "number": 7,
    "name": "Bottom-left three-column photo report",
    "x": 15.193,
    "y": 1140.022,
    "width": 446.232,
    "height": 336.283,
    "columns": 3,
    "headline": {
      "x": 20.104,
      "y": 1148,
      "width": 436.436,
      "height": 39
    },
    "headlineSize": 46.259,
    "headlineLines": 1,
    "image": {
      "x": 118.002998,
      "y": 1220.464233,
      "width": 186.562889,
      "height": 124.122559
    }
  },
  {
    "number": 8,
    "name": "Bottom text-only national brief",
    "x": 472.723,
    "y": 1141.342,
    "width": 103.079,
    "height": 328.873,
    "columns": 1,
    "headline": {
      "x": 482.064,
      "y": 1145,
      "width": 86,
      "height": 54
    },
    "headlineSize": 19.603,
    "headlineLines": 3
  },
  {
    "number": 9,
    "name": "Bottom-right crime report with yellow strap",
    "x": 587.101,
    "y": 1140.5,
    "width": 331.845,
    "height": 334.191,
    "columns": 3,
    "headline": {
      "x": 588.096,
      "y": 1142,
      "width": 326.034,
      "height": 78
    },
    "headlineSize": 47.265,
    "headlineLines": 2,
    "image": {
      "x": 587.568481,
      "y": 1275.022583,
      "width": 203.338379,
      "height": 98.055176
    }
  }
];
export const SHABD_PAGE1_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE1_ID, name: "Shabd Today — Page 1 (Front Page)", storyCount: 9,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE1_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 4 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage1Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE1_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE1_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE1_ID, storyCount: 9, slots: SHABD_PAGE1_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE1_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE1_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE1_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage1 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE1_ID);
