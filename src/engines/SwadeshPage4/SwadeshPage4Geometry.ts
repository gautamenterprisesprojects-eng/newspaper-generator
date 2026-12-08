import type { PageMaster } from "@/types/page";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "@/engines/TemplateLayout/TemplateTypes";

export const SWADESH_PAGE4_ID = "SwadeshJyotiPage4" as const;
export const mm = (value: number) => value * 72 / 25.4;
export type Page4Rect = { x: number; y: number; width: number; height: number };
export const SWADESH_PAGE4_MASTER: PageMaster = {
  id: "swadesh-jyoti-page4-335x525", width: 335 / 25.4, height: 525 / 25.4,
  headerHeight: 35 / 25.4, footerHeight: 11.48 / 25.4,
  contentX: 5 / 25.4, contentY: 37.5 / 25.4, contentWidth: 325.29 / 25.4, contentHeight: 476.02 / 25.4,
  columns: 8, gutter: 4.8 / 25.4,
};
export const SWADESH_PAGE4_COLORS = { paper: "#FFFFFF", ink: "#231F20", red: "#ED1C24", ice: "#E8F2F3", cyan: "#C9E3E6", orange: "#EF4023", horoscope: "#E66A3F", zodiac: "#D4EFFC", blue: "#007DC5" } as const;
export type SwadeshPage4Slot = Page4Rect & { number: number; name: string; columns: number; headlineSize: number; headlineLines: number; headlineAdvancePt: number; headline: Page4Rect; image?: Page4Rect; utility?: boolean };
/** Absolute millimetres measured on physical PDF page 4. Six news packages plus the daily rail. */
export const SWADESH_PAGE4_SLOTS: readonly SwadeshPage4Slot[] = [
  { number: 1, name: "Bordered legal column", x: 5.18, y: 37.68, width: 77.89, height: 209.14, columns: 2, headlineSize: 25, headlineLines: 3, headlineAdvancePt: 24,
    headline: { x: 7.1, y: 67.62, width: 74, height: 25.75 }, image: { x: 56.83, y: 39.8, width: 25.18, height: 25.07 } },
  { number: 2, name: "Wide readers feature with six portrait panels", x: 87.17, y: 37.5, width: 243.12, height: 162.22, columns: 6, headlineSize: 36.81, headlineLines: 1, headlineAdvancePt: 37,
    headline: { x: 88.01, y: 46.53, width: 241.24, height: 13.05 }, image: { x: 135.36, y: 61.79, width: 140.37, height: 58.63 } },
  { number: 3, name: "Middle left local report", x: 5, y: 248.6, width: 78.25, height: 121.1, columns: 2, headlineSize: 22, headlineLines: 2, headlineAdvancePt: 24,
    headline: { x: 5.5, y: 248.6, width: 77.25, height: 16.23 } },
  { number: 4, name: "Middle performance feature with tall photo", x: 87.17, y: 203.64, width: 160.1, height: 166.06, columns: 4, headlineSize: 30, headlineLines: 2, headlineAdvancePt: 35,
    headline: { x: 88.54, y: 211.31, width: 157.92, height: 22.93 }, image: { x: 128.31, y: 237.92, width: 78.48, height: 95.37 } },
  { number: 5, name: "Short school report", x: 251.6, y: 204, width: 78.69, height: 53.9, columns: 2, headlineSize: 22, headlineLines: 2, headlineAdvancePt: 24,
    headline: { x: 252.1, y: 204, width: 77.69, height: 16.23 } },
  { number: 6, name: "Lower wide education package", x: 5, y: 374.3, width: 242.55, height: 138.7, columns: 5, headlineSize: 35, headlineLines: 2, headlineAdvancePt: 39,
    headline: { x: 54.71, y: 383.9, width: 192.3, height: 26.11 }, image: { x: 54.71, y: 411.48, width: 143.14, height: 60.02 } },
  { number: 7, name: "Editable Panchang and twelve-sign horoscope rail", x: 251.6, y: 260.47, width: 78.57, height: 253.05, columns: 1, headlineSize: 20, headlineLines: 1, headlineAdvancePt: 20,
    headline: { x: 255.74, y: 260.84, width: 71.19, height: 7.1 }, utility: true },
];
export const SWADESH_PAGE4_PANEL_KEYS: Readonly<Record<number, readonly string[]>> = {
  1: [], 2: ["women", "equality", "crime", "corruption", "youth", "environment"],
  3: ["geography", "history"], 4: ["prizes", "crowd", "thanks"], 5: [],
  6: ["benefits", "environment", "scholarships"], 7: [],
};
export const PAGE4_PORTRAITS: Readonly<Record<string, Page4Rect>> = {
  women: { x: 135.92, y: 120.87, width: 21.09, height: 22.73 }, equality: { x: 87.17, y: 153.91, width: 21.08, height: 26.48 },
  crime: { x: 254.68, y: 146.97, width: 21.09, height: 22.86 }, corruption: { x: 170.7, y: 178.37, width: 19.3, height: 21.16 },
  youth: { x: 308.95, y: 74.3, width: 21.34, height: 26.46 }, environment: { x: 308.93, y: 151.2, width: 21.34, height: 26.54 },
};
export const PAGE4_ZODIAC = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"] as const;
export const PAGE4_SIGN_KEYS = ["aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces"] as const;
export const PAGE4_RAIL_ROWS = [317.03, 333.66, 349.93, 366.2, 382.65, 398.83, 414.93, 431.23, 447.53, 463.89, 480.16, 496.46, 513.14] as const;
export const SWADESH_PAGE4_TEMPLATE: TemplateDefinition = {
  id: SWADESH_PAGE4_ID, name: "Swadesh Jyoti — Page 4", storyCount: 7, columnCount: 8, measuredGeometry: true,
  slots: SWADESH_PAGE4_SLOTS.map(s => ({ storyNumber: s.number, row: s.number, columnStart: Math.min(8, Math.floor((s.x - 5) / 41.1) + 1),
    columnSpan: Math.min(8, Math.max(1, Math.round(s.width / 41.1))), priority: s.number === 2 ? "lead" : s.number === 6 ? "major" : "secondary" })),
};
export function resolveSwadeshPage4Layout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / mm(325.29), sy = input.contentHeight / mm(476.02);
  return { templateId: SWADESH_PAGE4_ID, storyCount: 7, slots: SWADESH_PAGE4_SLOTS.map((s, i) => ({ ...SWADESH_PAGE4_TEMPLATE.slots[i],
    x: input.contentX + mm(s.x - 5) * sx, y: input.contentY + mm(s.y - 37.5) * sy, width: mm(s.width) * sx, height: mm(s.height) * sy })) };
}
export const isSwadeshPage4 = (stories: readonly { compositionSettings?: { editorialTemplateId?: string } }[]) => stories.some(s => s.compositionSettings?.editorialTemplateId === SWADESH_PAGE4_ID);
