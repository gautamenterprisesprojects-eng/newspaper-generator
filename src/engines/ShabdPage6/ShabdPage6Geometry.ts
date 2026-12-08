import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 6.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE6_ID = "ShabdTodayPage6" as const;
export const SHABD_PAGE6_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE6_MASTER: PageMaster = {
  id: "shabd-today-page6-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1397.30 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE6_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", blue: "#D3E0E7",
  calloutRed: "#CD171E", grey: "#E2E3E4", magenta: "#B00241", divider: "#879B90",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
export const SHABD_PAGE6_BODY_TYPE = Array.from({ length: 6 }, () => ({ size: 11.442477, advance: 11.5188 }));
export const SHABD_PAGE6_PANELS = {
  right: { x: 809.997, y: 834.621, width: 109.461, height: 286.332 },
  rightTitle: { x: 809.837, y: 834.343, width: 109.620, height: 39.134 },
  bottom: { x: 572.571, y: 1307.319, width: 338.123, height: 160.221 },
  bottomTitle: { x: 572.431, y: 1307.15, width: 337.375, height: 28.628 },
} as const;
export const SHABD_PAGE6_INSET = { x: 514.3362, y: 662.7529, width: 164.2088, height: 130.3041 };
/** Bounding frames overlap only where the original portraits wrap around other
 * articles. Paint and text use the explicit contour, never the bounding box. */
export type ShabdPage6Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE6_SLOTS: readonly ShabdPage6Slot[] = [
  {
    "number": 1,
    "name": "Left portrait entertainment report",
    "x": 14.173228,
    "y": 79.37,
    "width": 146.509772,
    "height": 1044.194,
    "columns": 1,
    "headline": {
      "x": 22.738,
      "y": 341,
      "width": 134.192,
      "height": 106.51
    },
    "headlineSize": 37.8223,
    "headlineLines": 4,
    "image": {
      "x": 14.2411,
      "y": 81.35144,
      "width": 146.4419,
      "height": 270.79556
    }
  },
  {
    "number": 2,
    "name": "Upper centre text-only entertainment lead",
    "x": 352.412,
    "y": 79.37,
    "width": 335.09,
    "height": 429.63,
    "columns": 2,
    "headline": {
      "x": 352.412,
      "y": 85,
      "width": 331,
      "height": 143.662
    },
    "headlineSize": 59.6999,
    "headlineLines": 3
  },
  {
    "number": 3,
    "name": "Centre portrait feature with inset photograph",
    "x": 158.4571,
    "y": 79.37,
    "width": 529.0449,
    "height": 815.0,
    "columns": 2,
    "headline": {
      "x": 383.319,
      "y": 517,
      "width": 295.166,
      "height": 72.483
    },
    "headlineSize": 43.7799,
    "headlineLines": 2,
    "image": {
      "x": 158.6964,
      "y": 80.99408,
      "width": 303.8206,
      "height": 802.50892
    }
  },
  {
    "number": 4,
    "name": "Lower centre portrait and screening report",
    "x": 158.4571,
    "y": 780.91989,
    "width": 529.0449,
    "height": 342.64411,
    "columns": 2,
    "headline": {
      "x": 405.94,
      "y": 803,
      "width": 277.294,
      "height": 109.607
    },
    "headlineSize": 42.9334,
    "headlineLines": 3,
    "image": {
      "x": 158.4571,
      "y": 780.91989,
      "width": 314.9519,
      "height": 342.64411
    }
  },
  {
    "number": 5,
    "name": "Right portrait feature with blue and red callout",
    "x": 689.3595,
    "y": 79.37,
    "width": 231.3005,
    "height": 1044.194,
    "columns": 2,
    "headline": {
      "x": 701.891,
      "y": 488,
      "width": 208.13,
      "height": 87.068
    },
    "headlineSize": 39.7619,
    "headlineLines": 3,
    "image": {
      "x": 689.3595,
      "y": 84.04242,
      "width": 231.3005,
      "height": 449.62358
    }
  },
  {
    "number": 6,
    "name": "Bottom full-width interview with magenta callout",
    "x": 15.089,
    "y": 1128.229,
    "width": 904.369,
    "height": 347.135,
    "columns": 4,
    "headline": {
      "x": 235.798,
      "y": 1141,
      "width": 659.235,
      "height": 40.147
    },
    "headlineSize": 54.7484,
    "headlineLines": 1,
    "image": {
      "x": 19.2196,
      "y": 1132.1022,
      "width": 201.52,
      "height": 339.2698
    }
  }
];
export const SHABD_PAGE6_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE6_ID, name: "Shabd Today — Page 6", storyCount: 6,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE6_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 3 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage6Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE6_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE6_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE6_ID, storyCount: 6, slots: SHABD_PAGE6_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE6_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE6_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE6_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage6 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE6_ID);
