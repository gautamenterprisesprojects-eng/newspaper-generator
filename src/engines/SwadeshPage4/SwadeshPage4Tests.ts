import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isFrontPageTemplate, isEditorialPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";
import { SWADESH_PAGE4_ID, SWADESH_PAGE4_MASTER as M, SWADESH_PAGE4_SLOTS, PAGE4_PORTRAITS, PAGE4_RAIL_ROWS, mm } from "./SwadeshPage4Geometry";
import { applyPage4Horoscope, createReferencePage4Rail } from "./SwadeshPage4Rail";
const assert = (v: unknown, message: string) => { if (!v) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SWADESH_PAGE4_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72, contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(layout.slots.length === 7 && SWADESH_PAGE4_SLOTS.filter(s => !s.utility).length === 6, "Six news packages plus an independent daily rail");
assert(!isFrontPageTemplate(SWADESH_PAGE4_ID) && !isEditorialPageTemplate(SWADESH_PAGE4_ID), "Inside-only selection");
assert(Math.abs(M.width * 25.4 - 335) < 1e-9 && Math.abs(M.height * 25.4 - 525) < 1e-9, "335 x 525 mm source sheet");
for (const [i,actual] of layout.slots.entries()) {
  const source = SWADESH_PAGE4_SLOTS[i];
  for (const key of ["x","y","width","height"] as const) assert(Math.abs(actual[key] - mm(source[key])) < 1e-6, `Measured article ${i+1} ${key}`);
  assert(actual.x >= mm(5) - .001 && actual.y >= mm(37.5) - .001 && actual.x + actual.width <= mm(330.3) && actual.y + actual.height <= mm(513.53), "Source page bounds");
  for (const other of layout.slots.slice(i+1)) assert(Math.min(actual.x+actual.width,other.x+other.width)-Math.max(actual.x,other.x)<.01 || Math.min(actual.y+actual.height,other.y+other.height)-Math.max(actual.y,other.y)<.01, "Non-overlapping packages");
}
assert(Object.keys(PAGE4_PORTRAITS).length === 6 && PAGE4_RAIL_ROWS.length === 13, "Six inset portraits and twelve bounded sign rows");
const reference = createReferencePage4Rail(), original = JSON.stringify(reference);
const current = applyPage4Horoscope(reference, { date: "2026-10-25T00:00:00.000Z", readings: Array.from({length:12},(_,i)=>`स्रोत से प्राप्त राशि ${i+1} का पूरा पाठ।`), sourceUrl: "https://api.thecliffnews.in/api/horoscope?language=HINDI" });
assert(JSON.stringify(reference) === original, "Feed updates must preserve the supplied source input");
assert(current.panchangDate === reference.panchangDate && current.horoscopeDate !== reference.horoscopeDate, "Updating horoscope must not relabel reference Panchang as current");
assert(applyPage4Horoscope(reference, { date: "2026-10-25", readings: ["incomplete"], sourceUrl: "" }) === reference, "Incomplete feeds must not mix current and fallback predictions");
console.log("Swadesh page 4: seven measured frames, six inset portraits, twelve horoscope rows, inside-only selection and dated feed isolation passed.");
