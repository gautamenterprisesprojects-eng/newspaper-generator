import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";
export const SWADESH_PAGE7_ID = "SwadeshJyotiPage7" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type MeasuredRect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE7_MASTER: PageMaster = {
  id: "swadesh-jyoti-page7-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 30 / 25.4, footerHeight: 7.5 / 25.4,
  contentX: 5.18 / 25.4, contentY: 33.5 / 25.4, contentWidth: 325.03 / 25.4, contentHeight: 484 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE7_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", gray: "#E2E3E4", rule: "#A7A9AC", cream: "#F6F1E5", lime: "#DFEBA5" } as const;
export type SwadeshPage7Slot = MeasuredRect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: MeasuredRect; image?: MeasuredRect };
/** Physical PDF page 7. Five independent rail briefs plus nine main news items. */
export const SWADESH_PAGE7_SLOTS: readonly SwadeshPage7Slot[] = [
  { number: 1, name: "Rail brief 1", x: 8.72, y: 44.5, width: 41.96, height: 94.7, columns: 1, headlineSize: 15.17, headlineLines: 2, headlineAdvancePt: 18,
    headline: { x: 8.72, y: 44.5, width: 40.31, height: 12.7 } },
  { number: 2, name: "Rail brief 2", x: 8.94, y: 141.41, width: 41.74, height: 94.3, columns: 1, headlineSize: 15.59, headlineLines: 2, headlineAdvancePt: 18,
    headline: { x: 8.94, y: 141.41, width: 40.31, height: 12.7 } },
  { number: 3, name: "Rail brief 3", x: 8.95, y: 238.88, width: 41.73, height: 94.9, columns: 1, headlineSize: 14.62, headlineLines: 2, headlineAdvancePt: 18,
    headline: { x: 8.96, y: 238.88, width: 41.1, height: 12.7 } },
  { number: 4, name: "Rail brief 4", x: 8.95, y: 336.81, width: 41.73, height: 94.8, columns: 1, headlineSize: 14.73, headlineLines: 2, headlineAdvancePt: 18,
    headline: { x: 8.95, y: 336.81, width: 41.73, height: 12.7 } },
  { number: 5, name: "Rail brief 5", x: 8.95, y: 434.06, width: 41.73, height: 80.8, columns: 1, headlineSize: 16, headlineLines: 2, headlineAdvancePt: 18,
    headline: { x: 8.95, y: 434.06, width: 40.25, height: 12.7 } },
  { number: 6, name: "Upper Paris lead with inset reports", x: 58, y: 33.5, width: 168.25, height: 174.8, columns: 3, headlineSize: 42.57, headlineLines: 2, headlineAdvancePt: 40,
    headline: { x: 58.79, y: 41.57, width: 167.05, height: 29.28 }, image: { x: 102.9, y: 70.91, width: 96.13, height: 59.92 } },
  { number: 7, name: "Upper-right terminal report", x: 231.4, y: 33.5, width: 98.81, height: 174.8, columns: 2, headlineSize: 32, headlineLines: 2, headlineAdvancePt: 27,
    headline: { x: 232.7, y: 41.39, width: 96.1, height: 20.81 }, image: { x: 231.4, y: 62.47, width: 98.81, height: 47.75 } },
  { number: 8, name: "Middle-left corruption report", x: 57.93, y: 212.35, width: 107.57, height: 105.65, columns: 2, headlineSize: 28.14, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 60.22, y: 220.08, width: 103.06, height: 19.76 }, image: { x: 57.93, y: 253.56, width: 19.55, height: 30.41 } },
  { number: 9, name: "Middle narrow abduction brief", x: 169.5, y: 212, width: 37.12, height: 106, columns: 1, headlineSize: 18, headlineLines: 3, headlineAdvancePt: 20,
    headline: { x: 169.71, y: 212, width: 36.71, height: 20.46 } },
  { number: 10, name: "Middle-right temple report", x: 210.62, y: 212.35, width: 119.52, height: 105.65, columns: 3, headlineSize: 28.14, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 210.98, y: 220.23, width: 118.67, height: 19.76 }, image: { x: 251.66, y: 241.41, width: 78.48, height: 39.49 } },
  { number: 11, name: "Lower-left regional report", x: 58, y: 321.93, width: 77.96, height: 99.44, columns: 2, headlineSize: 25.66, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 58.45, y: 330.2, width: 77.35, height: 19.76 } },
  { number: 12, name: "Lower-centre shipping report", x: 139.87, y: 321.57, width: 108.12, height: 99.8, columns: 2, headlineSize: 25.36, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 140.45, y: 330.05, width: 106.72, height: 19.76 }, image: { x: 174.76, y: 371.69, width: 38.86, height: 26.92 } },
  { number: 13, name: "Tall lower-right fire report", x: 251.63, y: 321.57, width: 78.48, height: 195.93, columns: 2, headlineSize: 27.29, headlineLines: 2, headlineAdvancePt: 28,
    headline: { x: 251.95, y: 330, width: 77.85, height: 19.75 }, image: { x: 251.63, y: 350.63, width: 78.48, height: 38.99 } },
  { number: 14, name: "Bottom-wide global wealth report", x: 57.75, y: 423.41, width: 190.24, height: 94.09, columns: 4, headlineSize: 36.25, headlineLines: 1, headlineAdvancePt: 37,
    headline: { x: 61.32, y: 432.85, width: 182.87, height: 13.05 }, image: { x: 104.24, y: 447.48, width: 88.64, height: 44.38 } },
];
export const SWADESH_PAGE7_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {
  6: ["street", "government", "cityHall", "casualties"], 7: ["damage"],
  8: ["assets", "accounts", "legal", "spouse", "property"], 13: ["minister", "wind"], 14: ["poverty"],
};
export const SWADESH_PAGE7_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE7_ID, name: "Swadesh Jyoti — Page 7 (Videsh)", storyCount: 14, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE7_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.max(1, Math.floor((s.x-5.18)/41.1)+1)),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width/41.1))), priority: s.number===6 ? "lead" : s.number===14 ? "major" : "secondary" })),
};
export function resolveSwadeshPage7Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx=input.contentWidth/mm(325.03), sy=input.contentHeight/mm(484);
  return { templateId:SWADESH_PAGE7_ID, storyCount:14, slots:SWADESH_PAGE7_SLOTS.map((s,i)=>({...SWADESH_PAGE7_TEMPLATE.slots[i],
    x:input.contentX+mm(s.x-5.18)*sx,y:input.contentY+mm(s.y-33.5)*sy,width:mm(s.width)*sx,height:mm(s.height)*sy})) };
}
export const isSwadeshPage7 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s=>s.compositionSettings?.editorialTemplateId===SWADESH_PAGE7_ID);
