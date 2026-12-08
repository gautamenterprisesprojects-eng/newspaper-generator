import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";
export const SWADESH_PAGE1_ID = "SwadeshJyotiPage1" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type MeasuredRect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE1_MASTER: PageMaster = {
  id: "swadesh-jyoti-page1-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 75.32 / 25.4, footerHeight: 7.09 / 25.4,
  contentX: 5 / 25.4, contentY: 77.96 / 25.4, contentWidth: 325.2 / 25.4, contentHeight: 439.95 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE1_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", gray: "#E2E3E4", rule: "#A7A9AC", cream: "#F3ECDD", lime: "#DFEBA5", blue: "#034DA2", paleBlue: "#E1E9F7", peach: "#FFEEE1" } as const;
export type SwadeshPage1Slot = MeasuredRect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: MeasuredRect; image?: MeasuredRect };
/** Physical PDF page 1. Front page: eleven independent articles including a photo feature and meeting inset. */
export const SWADESH_PAGE1_SLOTS: readonly SwadeshPage1Slot[] = [
  {
    "number": 1,
    "name": "Lead with twin photographs",
    "x": 5,
    "y": 78.14,
    "width": 201.91,
    "height": 183.22,
    "headline": {
      "x": 6.29,
      "y": 86.34,
      "width": 199.05,
      "height": 35.28
    },
    "headlineSize": 48.22,
    "headlineLines": 2,
    "headlineAdvancePt": 50,
    "columns": 5,
    "image": {
      "x": 46.01,
      "y": 135.71,
      "width": 80,
      "height": 62.61
    }
  },
  {
    "number": 2,
    "name": "Upper-right photo feature",
    "x": 210.48,
    "y": 77.96,
    "width": 119.63,
    "height": 98.54,
    "headline": {
      "x": 228.73,
      "y": 79.55,
      "width": 84.92,
      "height": 5.65
    },
    "headlineSize": 16.78,
    "headlineLines": 1,
    "headlineAdvancePt": 16,
    "columns": 1,
    "image": {
      "x": 210.48,
      "y": 77.96,
      "width": 119.63,
      "height": 76.39
    }
  },
  {
    "number": 3,
    "name": "Upper-right national report",
    "x": 210.62,
    "y": 180.06,
    "width": 119.42,
    "height": 81.3,
    "headline": {
      "x": 212.9,
      "y": 187.59,
      "width": 114.84,
      "height": 19.76
    },
    "headlineSize": 28.28,
    "headlineLines": 2,
    "headlineAdvancePt": 28,
    "columns": 3,
    "image": {
      "x": 251.69,
      "y": 208.31,
      "width": 37.33,
      "height": 28.26
    }
  },
  {
    "number": 4,
    "name": "Rail brief 1",
    "x": 7.83,
    "y": 277.19,
    "width": 31.65,
    "height": 66.8,
    "headline": {
      "x": 7.83,
      "y": 277.19,
      "width": 31.65,
      "height": 11.29
    },
    "headlineSize": 13.19,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 5,
    "name": "Rail brief 2",
    "x": 7.85,
    "y": 345.98,
    "width": 31.63,
    "height": 70.22,
    "headline": {
      "x": 7.85,
      "y": 345.98,
      "width": 31.63,
      "height": 11.29
    },
    "headlineSize": 16,
    "headlineLines": 2,
    "headlineAdvancePt": 16,
    "columns": 1
  },
  {
    "number": 6,
    "name": "Middle-left report",
    "x": 46.04,
    "y": 265.11,
    "width": 78.47,
    "height": 154.48,
    "headline": {
      "x": 48.65,
      "y": 272.62,
      "width": 73.21,
      "height": 19.76
    },
    "headlineSize": 28.55,
    "headlineLines": 2,
    "headlineAdvancePt": 28,
    "columns": 2,
    "image": {
      "x": 87.17,
      "y": 294.42,
      "width": 37.34,
      "height": 40.45
    }
  },
  {
    "number": 7,
    "name": "Middle national report",
    "x": 128.37,
    "y": 264.76,
    "width": 119.52,
    "height": 106.14,
    "headline": {
      "x": 128.9,
      "y": 273.2,
      "width": 118.33,
      "height": 19.05
    },
    "headlineSize": 24.67,
    "headlineLines": 2,
    "headlineAdvancePt": 28,
    "columns": 3,
    "image": {
      "x": 169.41,
      "y": 294.15,
      "width": 78.48,
      "height": 43.3
    }
  },
  {
    "number": 8,
    "name": "Meeting news inset",
    "x": 128.05,
    "y": 374.3,
    "width": 119.7,
    "height": 45.62,
    "headline": {
      "x": 143.32,
      "y": 375,
      "width": 89.16,
      "height": 6.71
    },
    "headlineSize": 19,
    "headlineLines": 1,
    "headlineAdvancePt": 19,
    "columns": 1,
    "image": {
      "x": 128.4,
      "y": 383.41,
      "width": 51.81,
      "height": 36.51
    }
  },
  {
    "number": 9,
    "name": "Middle-right report",
    "x": 251.69,
    "y": 265.11,
    "width": 78.43,
    "height": 154.48,
    "headline": {
      "x": 252.92,
      "y": 265.11,
      "width": 75.92,
      "height": 28.58
    },
    "headlineSize": 24.75,
    "headlineLines": 3,
    "headlineAdvancePt": 27,
    "columns": 2,
    "image": {
      "x": 292.78,
      "y": 293.64,
      "width": 37.34,
      "height": 27.5
    }
  },
  {
    "number": 10,
    "name": "Bottom appointments report",
    "x": 5,
    "y": 423.35,
    "width": 131.35,
    "height": 93.6,
    "headline": {
      "x": 7.61,
      "y": 431.11,
      "width": 126.13,
      "height": 19.76
    },
    "headlineSize": 28.83,
    "headlineLines": 2,
    "headlineAdvancePt": 28,
    "columns": 3,
    "image": {
      "x": 50.35,
      "y": 451.93,
      "width": 18.27,
      "height": 22.32
    }
  },
  {
    "number": 11,
    "name": "Bottom science feature",
    "x": 139.96,
    "y": 423.55,
    "width": 190.24,
    "height": 94.36,
    "headline": {
      "x": 142.93,
      "y": 432.99,
      "width": 184.08,
      "height": 13.05
    },
    "headlineSize": 33.71,
    "headlineLines": 1,
    "headlineAdvancePt": 37,
    "columns": 5,
    "image": {
      "x": 176.29,
      "y": 447.56,
      "width": 68.61,
      "height": 36.69
    }
  }
];
export const SWADESH_PAGE1_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {1:["bullet1","bullet2","bullet3","bullet4","quote1","quote2","relief"],6:["caption","response"],9:["investigation"],11:["history"]};
export const SWADESH_PAGE1_EXTRA_PHOTOS: Readonly<Record<number,Record<string,MeasuredRect>>> = {1:{second:{x:126.39,y:135.75,width:80.52,height:59.37}},6:{portrait:{x:46.04,y:306.76,width:19.56,height:30.42}},10:{second:{x:69.52,y:451.79,width:18.29,height:22.67},third:{x:87.95,y:451.92,width:18.29,height:22.28}}};
export const SWADESH_PAGE1_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE1_ID, name: "Swadesh Jyoti — Page 1 (Front Page)", storyCount: 11, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE1_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.max(1, Math.floor((s.x-5)/41.1)+1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width/41.1))), priority: s.number===1 ? "lead" : s.number===11 ? "major" : "secondary" })),
};
export function resolveSwadeshPage1Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx=input.contentWidth/mm(325.2), sy=input.contentHeight/mm(439.95);
  return { templateId:SWADESH_PAGE1_ID, storyCount:11, slots:SWADESH_PAGE1_SLOTS.map((s,i)=>({...SWADESH_PAGE1_TEMPLATE.slots[i],
    x:input.contentX+mm(s.x-5)*sx,y:input.contentY+mm(s.y-77.96)*sy,width:mm(s.width)*sx,height:mm(s.height)*sy})) };
}
export const isSwadeshPage1 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s=>s.compositionSettings?.editorialTemplateId===SWADESH_PAGE1_ID);
