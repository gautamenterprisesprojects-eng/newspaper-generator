import type { ArticleBoxModel, ArticleCompositionSettings, ArticleLayout } from "@/types/editor";
import type { ReferenceImagePart } from "./ReferenceEditingTypes";
import { SWADESH_PAGE1_SLOTS } from "@/engines/SwadeshPage1/SwadeshPage1Geometry";
import { SWADESH_PAGE3_SLOTS } from "@/engines/SwadeshPage3/SwadeshPage3Geometry";
import { SWADESH_PAGE4_SLOTS, SWADESH_PAGE4_COLORS } from "@/engines/SwadeshPage4/SwadeshPage4Geometry";
import { SWADESH_PAGE6_SLOTS } from "@/engines/SwadeshPage6/SwadeshPage6Geometry";
import { SWADESH_PAGE7_SLOTS } from "@/engines/SwadeshPage7/SwadeshPage7Geometry";
import { SHABD_PAGE4_SLOTS } from "@/engines/ShabdPage4/ShabdPage4Geometry";
import { BHOPAL_PAGE2_SLOTS } from "@/engines/BhopalPage2/BhopalPage2Geometry";

type Piece = { owner: number; key: string; file: string; label: string; rect: readonly number[]; page?: boolean; local?: boolean; fill?: string };
const mm = (v: number) => v * 72 / 25.4;
const slots: Record<string, readonly { number: number; x: number; y: number; width: number; height: number }[]> = {
  SwadeshJyotiPage1: SWADESH_PAGE1_SLOTS, SwadeshJyotiPage3: SWADESH_PAGE3_SLOTS,
  SwadeshJyotiPage4: SWADESH_PAGE4_SLOTS, SwadeshJyotiPage6: SWADESH_PAGE6_SLOTS,
  SwadeshJyotiPage7: SWADESH_PAGE7_SLOTS, ShabdTodayPage4: SHABD_PAGE4_SLOTS, BhopalCityPage2: BHOPAL_PAGE2_SLOTS,
};
const pieces: Record<string, Piece[]> = {};
const add = (id: string, owner: number, key: string, file: string, label: string, rect: readonly number[], page = false, local = false, fill?: string) =>
  (pieces[id] ??= []).push({ owner, key, file, label, rect, page, local, fill });

// Keep the native raster and geometry until a publisher explicitly replaces it.
// Page furniture is owned by box 1 and uses page coordinates, even if that box
// is moved. Publisher mastheads retain their existing header controls.
for (let n = 1; n <= 8; n++) add(`ShabdTodayPage${n}`, 1, "footer", `/shabd-today-page${n}/footer.png`, "Page footer strip",
  [14.173228, n === 1 ? 1480.92 : 1480.98, 907.08, n === 1 ? 7.32 : 7.21], true);
for (const [n, rect] of [[1,[15.51139,193,163.261422,22.867]], [5,[14.93,82.377,164.195,20.870]], [7,[16.538,82.057,163.812,19.961]], [8,[15.916,80.612,163.977,20.676]]] as const)
  add(`ShabdTodayPage${n}`, 1, "brief", `/shabd-today-page${n}/brief-label.png`, "Briefs label strip", rect, true);
add("ShabdTodayPage4", 1, "thought", "/shabd-today-page4/thought-label.png", "Thought label", [24.387,90.654,208.979,52.085]);
add("ShabdTodayPage4", 1, "bottom", "/shabd-today-page4/bottom-features.png", "Page bottom feature image", [14.17,1069.8,907.09,408.1], true);
add("ShabdTodayPage7", 1, "print", "/shabd-today-page7/print-bar.png", "Page print strip", [16.538,1434.456,903.442,6.648], true);
for (const [id, folder, rect] of [
  ["BhopalCityPage2","bhopal-city-page2",[5.09,515.36,325.09,4.35]],
  ["SwadeshJyotiPage3","swadesh-jyoti-page3",[4.97,515.77,325.09,4.23]],
  ["SwadeshJyotiPage4","swadesh-jyoti-page4",[5,516.08,325.1,3.88]],
  ["SwadeshJyotiPage5","swadesh-jyoti-page5",[5,515.77,325.1,4.23]],
  ["SwadeshJyotiPage6","swadesh-jyoti-page6",[4.9,514.8,325.2,5.4]],
  ["SwadeshJyotiPage8","swadesh-jyoti-page8",[5,515.77,325.1,4.23]],
] as const) add(id, 1, "footer", `/${folder}/${id === "SwadeshJyotiPage8" ? "footer.png" : "press-strip.png"}`, "Page footer strip", rect, true);
for (const [n,rect] of [[1,[8.89,264.76,29.97,9.08]], [7,[14.69,33.69,30.48,8.7]], [8,[9.39,33.35,38.63,11]]] as const)
  add(`SwadeshJyotiPage${n}`, 1, "rail", `/swadesh-jyoti-page${n}/rail-label.png`, "Rail label strip", rect, true);
add("SwadeshJyotiPage1", 1, "left", "/swadesh-jyoti-page1/left-marks.png", "Left page strip", [0,0,5,525], true);
add("SwadeshJyotiPage1", 1, "right", "/swadesh-jyoti-page1/right-marks.png", "Right page strip", [330.3,0,4.7,525], true);
add("SwadeshJyotiPage1", 11, "ribbon", "/swadesh-jyoti-page1/ribbon.png", "Feature ribbon", [139.96,423.55,190.24,7.93]);
add("SwadeshJyotiPage3", 6, "ribbon", "/swadesh-jyoti-page3/ribbon.png", "Feature ribbon", [87.25,341.5,242.05,10.09]);
add("SwadeshJyotiPage3", 3, "badge", "/swadesh-jyoti-page3/special-badge.png", "Feature badge", [22.39,229.58,19.81,19.63]);
add("SwadeshJyotiPage7", 14, "ribbon", "/swadesh-jyoti-page7/report-ribbon.png", "Report ribbon", [57.75,423.41,190.24,7.94]);
add("SwadeshJyotiPage4", 1, "legal", "/swadesh-jyoti-page4/legal-label.png", "Legal label image", [5.65,37.92,24.72,28.32]);
add("SwadeshJyotiPage4", 1, "badge", "/swadesh-jyoti-page4/special-badge.png", "Feature badge", [32.84,134.13,20.09,19.97]);
add("SwadeshJyotiPage4", 7, "sun", "/swadesh-jyoti-page4/sun-moon.png", "Sun and moon image", [265,308,10.2,8.4]);
const zodiac = [[252.57,317.74,11.71,10.69],[253.39,334.26,10.95,10.82],[253.37,350.29,10.44,9.94],
  [253.17,366.92,11.2,9.88],[253,382.69,11.21,11.33],[253.16,398.92,11.58,11.07],
  [252.87,415.18,10.95,10.69],[253.18,432.22,11.21,10.25],[252.28,447.33,11.47,12.16],
  [252.58,464.23,11.46,11.02],[253.01,480.43,10.95,10.69],[252.39,496.93,11.71,10.32]];
zodiac.forEach((rect, i) => add("SwadeshJyotiPage4", 7, `zodiac${i}`, `/swadesh-jyoti-page4/zodiac-${i+1}.png`, `Zodiac image ${i+1}`, rect, false, false, SWADESH_PAGE4_COLORS.zodiac));
for (const [owner,key,file,label,rect] of [
  [1,"flame","flame.png","Flame image",[5.83,29.85,7.27,10.22]],
  [1,"editorial","editorial-label.png","Editorial label strip",[4.94,42.58,78.23,10.54]],
  [1,"quote","quote-rule.png","Quote strip",[5.11,148.59,36.61,6.12]],
  [5,"kalash","kalash.png","Kalash image",[5.97,345.37,17.02,19.46]],
  [6,"bodh","bodh.png","Bodh image",[5.07,450.19,19.33,19.1]],
] as const) add("SwadeshJyotiPage6", owner, key, `/swadesh-jyoti-page6/${file}`, label, rect);
add("BhopalCityPage2", 1, "devotional", "/bhopal-city-page2/devotional.png", "Devotional image", [-.18,18.79,41.72,41.61], false, true);
add("BhopalCityPage2", 2, "agenda", "/bhopal-city-page2/day-events.png", "Agenda image", [.45,0,40.13,25.71], false, true);

export function referenceArtworkParts(box: ArticleBoxModel, settings: ArticleCompositionSettings, layout: ArticleLayout): ReferenceImagePart[] {
  const id = settings.editorialTemplateId ?? "";
  const payload = layout.bhopalPage2 || layout.swadeshPage1 || layout.swadeshPage3 || layout.swadeshPage4 || layout.swadeshPage5 || layout.swadeshPage6 || layout.swadeshPage7 || layout.swadeshPage8 || layout.shabdPage1 || layout.shabdPage2 || layout.shabdPage3 || layout.shabdPage4 || layout.shabdPage5 || layout.shabdPage6 || layout.shabdPage7 || layout.shabdPage8;
  if (!payload) return [];
  const pt = id.startsWith("Shabd") ? (v: number) => v : mm;
  const slot = slots[id]?.find(s => s.number === payload.slotNumber);
  return (pieces[id] ?? []).filter(piece => piece.owner === payload.slotNumber).flatMap(piece => {
    if (!piece.page && !slot) return [];
    const [x,y,width,height] = piece.rect.map(pt);
    const sx = piece.page ? 1 : box.width / pt(slot!.width), sy = piece.page ? 1 : box.height / pt(slot!.height);
    const frame = { x: piece.page ? x - box.x : (x - (piece.local ? 0 : pt(slot!.x))) * sx,
      y: piece.page ? y - box.y : (y - (piece.local ? 0 : pt(slot!.y))) * sy,
      width: width * sx, height: height * sy, fill: "transparent" };
    return [{ key: `artwork:${piece.key}`, label: piece.label, source: piece.file, frame, artwork: true, pageArtwork: piece.page,
      eraseFrame: { ...frame, fill: piece.fill ?? "#FFFFFF" } }];
  });
}
