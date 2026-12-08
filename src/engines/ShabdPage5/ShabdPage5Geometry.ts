import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

/** Native PDF points, measured from SHABD TODAY_RAIPUR 20-OCT.pdf, page 5.
 * This reference has its own trim and intentionally narrow source columns. */
export const SHABD_PAGE5_ID = "ShabdTodayPage5" as const;
export const SHABD_PAGE5_SIZE = { width: 935, height: 1502 } as const;
export const SHABD_PAGE5_MASTER: PageMaster = {
  id: "shabd-today-page5-935x1502", width: 935 / 72, height: 1502 / 72,
  headerHeight: 72.75 / 72, footerHeight: 25.29 / 72,
  contentX: 14.173228 / 72, contentY: 79.37 / 72,
  contentWidth: 907.086614 / 72, contentHeight: 1397.30 / 72,
  columns: 8, gutter: 12.3 / 72,
};
export const SHABD_PAGE5_COLORS = {
  paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", rail: "#E0F1EC",
  grey: "#ECEDEE", beige: "#E7E6DB", blue: "#D3E0E7", border: "#939598", footer: "#A7A9AC",
} as const;
export type ShabdRect = { x: number; y: number; width: number; height: number };
export const SHABD_PAGE5_BODY_TYPE = [
  { size: 11.216009, advance: 11.185303 },
  { size: 11.216009, advance: 11.185303 },
  { size: 11.216009, advance: 11.185303 },
  { size: 10.929511, advance: 11.472229 },
  { size: 11.216009, advance: 11.185303 },
  { size: 11.216009, advance: 11.185303 },
  { size: 11.216009, advance: 11.185303 },
  { size: 11.216009, advance: 11.185303 },
] as const;
/** Source panel 5 intentionally overlays the lower-left edge of its photo. */
export const SHABD_PAGE5_PANELS = {
  lead: { x: 743.708, y: 138.877, width: 173.777, height: 297.220 },
  company: { x: 331.340, y: 663.826, width: 129.230, height: 169.202 },
  planning: { x: 623.601, y: 628.473, width: 142.146, height: 197.213 },
  comparison: { x: 190.767, y: 958.207, width: 726.718, height: 236.438 },
  bullets: { x: 736.972, y: 1008.235, width: 169.230, height: 177.080 },
} as const;
export type ShabdPage5Slot = ShabdRect & {
  number: number; name: string; columns: number;
  headline: ShabdRect; headlineSize: number; headlineLines: number;
  image?: ShabdRect; imageFirst?: boolean;
};
export const SHABD_PAGE5_SLOTS: readonly ShabdPage5Slot[] = [
  {
    "number": 1,
    "name": "Upper green briefs-column article",
    "x": 14.95,
    "y": 103.247,
    "width": 163.648,
    "height": 601.753,
    "columns": 1,
    "headline": {
      "x": 24.869,
      "y": 113,
      "width": 145.053,
      "height": 47
    },
    "headlineSize": 18.5051,
    "headlineLines": 3,
    "image": {
      "x": 24.611,
      "y": 295.154,
      "width": 146.572,
      "height": 116.851
    }
  },
  {
    "number": 2,
    "name": "Lower green briefs-column article",
    "x": 14.95,
    "y": 705,
    "width": 163.648,
    "height": 488.087,
    "columns": 1,
    "headline": {
      "x": 27.974,
      "y": 710,
      "width": 138.403,
      "height": 47
    },
    "headlineSize": 19.0122,
    "headlineLines": 3,
    "image": {
      "x": 24.213,
      "y": 860.581,
      "width": 146.892,
      "height": 113.488
    }
  },
  {
    "number": 3,
    "name": "Wide business lead with grey side panel",
    "x": 190.766,
    "y": 79.37,
    "width": 726.719,
    "height": 360.723,
    "columns": 5,
    "headline": {
      "x": 195.093,
      "y": 85,
      "width": 718.157,
      "height": 44
    },
    "headlineSize": 62.4195,
    "headlineLines": 1,
    "image": {
      "x": 328.803,
      "y": 170.989,
      "width": 262.587,
      "height": 140.41
    }
  },
  {
    "number": 4,
    "name": "Middle-left company report with beige inset",
    "x": 190.766,
    "y": 446.155,
    "width": 269.804,
    "height": 504.586,
    "columns": 2,
    "headline": {
      "x": 192.836,
      "y": 449,
      "width": 265.711,
      "height": 71
    },
    "headlineSize": 28.2838,
    "headlineLines": 3,
    "image": {
      "x": 190.766,
      "y": 529.518,
      "width": 269.804,
      "height": 131.595
    }
  },
  {
    "number": 5,
    "name": "Middle-right planning report with blue overlay",
    "x": 471.854,
    "y": 445.514,
    "width": 445.631,
    "height": 507.116,
    "columns": 3,
    "headline": {
      "x": 473.623,
      "y": 451,
      "width": 442.146,
      "height": 54
    },
    "headlineSize": 37.6546,
    "headlineLines": 2,
    "image": {
      "x": 623.601,
      "y": 515.971,
      "width": 293.879,
      "height": 131.348
    }
  },
  {
    "number": 6,
    "name": "Lower grey comparison feature and white bullets panel",
    "x": 190.767,
    "y": 958.207,
    "width": 726.718,
    "height": 236.438,
    "columns": 4,
    "headline": {
      "x": 204.704,
      "y": 970,
      "width": 698.46,
      "height": 27
    },
    "headlineSize": 36.6492,
    "headlineLines": 1,
    "image": {
      "x": 335.987,
      "y": 1009.544,
      "width": 256.18,
      "height": 61.948
    }
  },
  {
    "number": 7,
    "name": "Bottom-left wide business photo report",
    "x": 14.93,
    "y": 1198.558,
    "width": 674.093,
    "height": 278.112,
    "columns": 4,
    "headline": {
      "x": 17.721,
      "y": 1206,
      "width": 670,
      "height": 25
    },
    "headlineSize": 32.937,
    "headlineLines": 1,
    "image": {
      "x": 186.806,
      "y": 1239.262,
      "width": 327.567,
      "height": 188.036
    }
  },
  {
    "number": 8,
    "name": "Bottom-right economy photo brief",
    "x": 699.878,
    "y": 1199.37,
    "width": 219.26,
    "height": 276.63,
    "columns": 1,
    "headline": {
      "x": 704.967,
      "y": 1206,
      "width": 207.875,
      "height": 35
    },
    "headlineSize": 20.4366,
    "headlineLines": 2,
    "image": {
      "x": 699.878,
      "y": 1249.931,
      "width": 218.03,
      "height": 83.518
    }
  }
];
export const SHABD_PAGE5_TEMPLATE: TemplateDefinition = {
  id: SHABD_PAGE5_ID, name: "Shabd Today — Page 5", storyCount: 8,
  columnCount: 8, measuredGeometry: true,
  slots: SHABD_PAGE5_SLOTS.map(slot => ({ storyNumber: slot.number, row: slot.number,
    columnStart: Math.max(1, Math.min(8, Math.round((slot.x - 17.29) / 114.08) + 1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(slot.width / 114.08))),
    priority: slot.number === 3 ? "lead" : slot.number === 5 ? "major" : "secondary" })),
};
export function resolveShabdPage5Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / (SHABD_PAGE5_MASTER.contentWidth * 72);
  const sy = input.contentHeight / (SHABD_PAGE5_MASTER.contentHeight * 72);
  return { templateId: SHABD_PAGE5_ID, storyCount: 8, slots: SHABD_PAGE5_SLOTS.map((slot, index) => ({
    ...SHABD_PAGE5_TEMPLATE.slots[index],
    x: input.contentX + (slot.x - SHABD_PAGE5_MASTER.contentX * 72) * sx,
    y: input.contentY + (slot.y - SHABD_PAGE5_MASTER.contentY * 72) * sy,
    width: slot.width * sx, height: slot.height * sy,
  })) };
}
export const isShabdPage5 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) =>
  stories.some(story => story.compositionSettings?.editorialTemplateId === SHABD_PAGE5_ID);
