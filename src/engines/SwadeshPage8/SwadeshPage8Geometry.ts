import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";
export const SWADESH_PAGE8_ID = "SwadeshJyotiPage8" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type MeasuredRect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE8_MASTER: PageMaster = {
  id: "swadesh-jyoti-page8-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 31 / 25.4, footerHeight: 12.1 / 25.4,
  contentX: 5.34 / 25.4, contentY: 33.35 / 25.4, contentWidth: 324.89 / 25.4, contentHeight: 479.54 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE8_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", gray: "#E2E3E4", rule: "#A7A9AC", cream: "#ECECDF", lime: "#E8F2F3", blue: "#0098D6" } as const;
export type SwadeshPage8Slot = MeasuredRect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: MeasuredRect; image?: MeasuredRect };
/** Physical PDF page 8. Five independent rail briefs plus eight main news items. */
export const SWADESH_PAGE8_SLOTS: readonly SwadeshPage8Slot[] = [
  {
    "number": 1,
    "name": "Rail brief 1",
    "x": 7.54,
    "y": 46.35,
    "width": 41.68,
    "height": 87.45000000000002,
    "headline": {
      "x": 7.54,
      "y": 46.35,
      "width": 41.68,
      "height": 11.29
    },
    "headlineSize": 14.75,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 2,
    "name": "Rail brief 2",
    "x": 7.54,
    "y": 135.52,
    "width": 41.68,
    "height": 99.28,
    "headline": {
      "x": 7.54,
      "y": 135.52,
      "width": 41.68,
      "height": 11.29
    },
    "headlineSize": 14.75,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 3,
    "name": "Rail brief 3",
    "x": 7.54,
    "y": 236.86,
    "width": 41.68,
    "height": 111.44,
    "headline": {
      "x": 7.54,
      "y": 236.86,
      "width": 41.68,
      "height": 11.29
    },
    "headlineSize": 16,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 4,
    "name": "Rail brief 4",
    "x": 7.54,
    "y": 350.38,
    "width": 41.68,
    "height": 92.72000000000003,
    "headline": {
      "x": 7.54,
      "y": 350.38,
      "width": 41.68,
      "height": 11.29
    },
    "headlineSize": 16,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 5,
    "name": "Rail brief 5",
    "x": 7.54,
    "y": 445.08,
    "width": 41.68,
    "height": 65.42000000000002,
    "headline": {
      "x": 7.54,
      "y": 445.08,
      "width": 41.68,
      "height": 11.29
    },
    "headlineSize": 14.31,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 6,
    "name": "Top shaded regional feature",
    "x": 55.65,
    "y": 33.78,
    "width": 274.35,
    "height": 98.22,
    "headline": {
      "x": 108.01,
      "y": 35.34,
      "width": 215.2,
      "height": 11.99
    },
    "headlineSize": 36.16,
    "headlineLines": 1,
    "headlineAdvancePt": 34,
    "columns": 5,
    "image": {
      "x": 143.89,
      "y": 57.15,
      "width": 57.15,
      "height": 35.11
    }
  },
  {
    "number": 7,
    "name": "Main public-services investigation",
    "x": 56.73,
    "y": 134.84,
    "width": 191.01,
    "height": 170.38,
    "headline": {
      "x": 84.32,
      "y": 135.15,
      "width": 162.51,
      "height": 28.93
    },
    "headlineSize": 39,
    "headlineLines": 2,
    "headlineAdvancePt": 43,
    "columns": 4,
    "image": {
      "x": 100.95,
      "y": 168.44,
      "width": 57.91,
      "height": 43.37
    }
  },
  {
    "number": 8,
    "name": "Right factory fire report",
    "x": 251.75,
    "y": 134.84,
    "width": 78.48,
    "height": 171.15,
    "headline": {
      "x": 253.56,
      "y": 134.84,
      "width": 75.74,
      "height": 17.91
    },
    "headlineSize": 22.7,
    "headlineLines": 2,
    "headlineAdvancePt": 26.3,
    "columns": 2,
    "image": {
      "x": 251.75,
      "y": 163.18,
      "width": 78.48,
      "height": 52.51
    }
  },
  {
    "number": 9,
    "name": "Demolition report",
    "x": 56.73,
    "y": 309.36,
    "width": 76.98,
    "height": 73.71,
    "headline": {
      "x": 58.3,
      "y": 309.36,
      "width": 73.82,
      "height": 14.82
    },
    "headlineSize": 20,
    "headlineLines": 2,
    "headlineAdvancePt": 22,
    "columns": 1
  },
  {
    "number": 10,
    "name": "Bus report with red callout",
    "x": 138.58,
    "y": 309.26,
    "width": 131.79,
    "height": 73.81,
    "headline": {
      "x": 169.34,
      "y": 309.62,
      "width": 99.63,
      "height": 19.41
    },
    "headlineSize": 26.05,
    "headlineLines": 2,
    "headlineAdvancePt": 28,
    "columns": 3,
    "image": {
      "x": 179.05,
      "y": 330.72,
      "width": 48.26,
      "height": 30.67
    }
  },
  {
    "number": 11,
    "name": "Electricity report",
    "x": 275.14,
    "y": 309.33,
    "width": 54.95,
    "height": 73.74,
    "headline": {
      "x": 276.91,
      "y": 309.33,
      "width": 51.4,
      "height": 12.34
    },
    "headlineSize": 16.57,
    "headlineLines": 2,
    "headlineAdvancePt": 18,
    "columns": 1
  },
  {
    "number": 12,
    "name": "Bottom-left tractor report",
    "x": 56.65,
    "y": 386.85,
    "width": 68.07,
    "height": 126.04,
    "headline": {
      "x": 57.53,
      "y": 386.85,
      "width": 66.13,
      "height": 17.99
    },
    "headlineSize": 23.72,
    "headlineLines": 2,
    "headlineAdvancePt": 26,
    "columns": 1,
    "image": {
      "x": 56.65,
      "y": 406.89,
      "width": 68.07,
      "height": 45.08
    }
  },
  {
    "number": 13,
    "name": "Bottom temple feature",
    "x": 128.45,
    "y": 387.1,
    "width": 201.63,
    "height": 125.79,
    "headline": {
      "x": 134.16,
      "y": 394.94,
      "width": 138.35,
      "height": 28.58
    },
    "headlineSize": 38,
    "headlineLines": 2,
    "headlineAdvancePt": 43,
    "columns": 4,
    "image": {
      "x": 181.57,
      "y": 424.35,
      "width": 45.21,
      "height": 88.32
    }
  }
];
export const SWADESH_PAGE8_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {6:["offering","noseRing","security","craft","daughters","jewels"],7:["response","otp","investigation","fraud","accountability","difference"],13:["priest","facilities"]};
export const SWADESH_PAGE8_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE8_ID, name: "Swadesh Jyoti — Page 8 (Madhya Pradesh)", storyCount: 13, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE8_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.max(1, Math.floor((s.x-5.34)/41.1)+1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width/41.1))), priority: s.number===6 ? "lead" : s.number===13 ? "major" : "secondary" })),
};
export function resolveSwadeshPage8Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx=input.contentWidth/mm(324.89), sy=input.contentHeight/mm(479.54);
  return { templateId:SWADESH_PAGE8_ID, storyCount:13, slots:SWADESH_PAGE8_SLOTS.map((s,i)=>({...SWADESH_PAGE8_TEMPLATE.slots[i],
    x:input.contentX+mm(s.x-5.34)*sx,y:input.contentY+mm(s.y-33.35)*sy,width:mm(s.width)*sx,height:mm(s.height)*sy})) };
}
export const isSwadeshPage8 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s=>s.compositionSettings?.editorialTemplateId===SWADESH_PAGE8_ID);
