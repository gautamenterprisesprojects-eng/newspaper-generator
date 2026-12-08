import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isFrontPageTemplate, isEditorialPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";
import { SWADESH_PAGE5_ID, SWADESH_PAGE5_MASTER as M, SWADESH_PAGE5_SLOTS as S, mm } from "./SwadeshPage5Geometry";
const assert = (v: unknown, message: string) => { if (!v) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SWADESH_PAGE5_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72, contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(layout.slots.length === 11 && S.filter(s => s.replacement).length === 3, "Eight original news items plus three independent ad/notice replacements");
assert(!isFrontPageTemplate(SWADESH_PAGE5_ID) && !isEditorialPageTemplate(SWADESH_PAGE5_ID), "Inside-only selection");
assert(Math.abs(M.width * 25.4 - 335) < 1e-9 && Math.abs(M.height * 25.4 - 525) < 1e-9, "335 x 525 mm source sheet");
let interlocks = 0;
for (const [i, actual] of layout.slots.entries()) {
  const source = S[i];
  for (const key of ["x","y","width","height"] as const) assert(Math.abs(actual[key] - mm(source[key])) < 1e-6, `Measured article ${i+1} ${key}`);
  assert(actual.x >= mm(4.8) && actual.y >= mm(33.78) - .001 && actual.x + actual.width <= mm(330.12) && actual.y + actual.height <= mm(513.01), "Source page bounds");
  if (source.image) assert(source.image.x >= source.x && source.image.y >= source.y && source.image.x + source.image.width <= source.x + source.width + .001 && source.image.y + source.image.height <= source.y + source.height, "Own photo stays inside its frame");
  for (const other of layout.slots.slice(i+1)) {
    const intersects = Math.min(actual.x+actual.width,other.x+other.width)-Math.max(actual.x,other.x)>.01 && Math.min(actual.y+actual.height,other.y+other.height)-Math.max(actual.y,other.y)>.01;
    if (intersects) { assert(actual.storyNumber === 2 && other.storyNumber === 3, "Only the source's explicit 2/3 interlock is permitted"); interlocks++; }
  }
}
assert(interlocks === 1 && S.filter(s => s.image).length === 4, "One measured headline interlock and four source photo positions");
const preview = generateTemplateLayout({ templateId: SWADESH_PAGE5_ID, pageWidth: 1000, contentX: 0, contentY: 0, contentWidth: 1000, contentHeight: 1000, columnCount: 8, gutter: 0 });
for (const [i, box] of preview.slots.entries()) {
  assert(Math.abs(box.width / 1000 - S[i].width / 325.3) < 1e-9, "Picker width matches generation");
  assert(Math.abs(box.height / 1000 - S[i].height / 479.22) < 1e-9, "Picker height matches generation");
}
console.log("Swadesh page 5: eleven measured articles, three ad replacements, four photos, source headline interlock and inside-only selection passed.");
