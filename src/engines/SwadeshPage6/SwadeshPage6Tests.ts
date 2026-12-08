import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isFrontPageTemplate, isEditorialPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";
import { SWADESH_PAGE6_ID, SWADESH_PAGE6_MASTER as M, SWADESH_PAGE6_SLOTS as S, PAGE6_PORTRAITS, mm } from "./SwadeshPage6Geometry";
const assert = (v: unknown, message: string) => { if (!v) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SWADESH_PAGE6_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72, contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(layout.slots.length === 6, "Six opinion sections, no ads or notice replacements");
assert(!isFrontPageTemplate(SWADESH_PAGE6_ID) && !isEditorialPageTemplate(SWADESH_PAGE6_ID), "Template selectable under Inside Pages");
assert(Math.abs(M.width * 25.4 - 335) < 1e-9 && Math.abs(M.height * 25.4 - 525) < 1e-9, "335 x 525 mm source sheet");
assert(S.filter(s => s.image).length === 3 && Object.keys(PAGE6_PORTRAITS).length === 3, "Three independent illustration slots and author portraits");
for (const [i,actual] of layout.slots.entries()) {
  const source = S[i];
  for (const key of ["x","y","width","height"] as const) assert(Math.abs(actual[key] - mm(source[key])) < 1e-6, `Measured section ${i+1} ${key}`);
  assert(actual.x >= mm(4.94)-.001 && actual.y >= mm(29.77)-.001 && actual.x+actual.width <= mm(330.77) && actual.y+actual.height <= mm(513.01), "Page bounds");
  for (const picture of [source.image, PAGE6_PORTRAITS[source.number]].filter(Boolean)) if (picture) assert(picture.x >= source.x && picture.y >= source.y && picture.x+picture.width <= source.x+source.width+.001 && picture.y+picture.height <= source.y+source.height, "Photo/portrait inside own article");
  for (const other of layout.slots.slice(i+1)) assert(Math.min(actual.x+actual.width,other.x+other.width)-Math.max(actual.x,other.x)<.01 || Math.min(actual.y+actual.height,other.y+other.height)-Math.max(actual.y,other.y)<.01, "Non-overlapping sections");
}
const preview = generateTemplateLayout({ templateId: SWADESH_PAGE6_ID, pageWidth: 1000, contentX: 0, contentY: 0, contentWidth: 1000, contentHeight: 1000, columnCount: 8, gutter: 0 });
for (const [i,box] of preview.slots.entries()) {
  assert(Math.abs(box.width/1000-S[i].width/325.82)<1e-9, "Picker width matches generation");
  assert(Math.abs(box.height/1000-S[i].height/483.23)<1e-9, "Picker height matches generation");
}
console.log("Swadesh page 6: six measured opinion sections, three illustrations/portraits, inside-only picker and non-overlapping bounds passed.");
