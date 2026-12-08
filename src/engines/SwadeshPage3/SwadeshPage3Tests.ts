import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isEditorialPageTemplate, isFrontPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";
import { SWADESH_PAGE3_ID, SWADESH_PAGE3_MASTER as M, SWADESH_PAGE3_SLOTS, mm } from "./SwadeshPage3Geometry";

const assert = (value: unknown, message: string) => { if (!value) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SWADESH_PAGE3_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72, contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(layout.slots.length === 6, "The reference contains six news packages, with related inset panels, and no advertisements");
assert(M.width * 25.4 === 335 && M.height * 25.4 === 525, "Reference sheet dimensions");
assert(!isFrontPageTemplate(SWADESH_PAGE3_ID) && !isEditorialPageTemplate(SWADESH_PAGE3_ID), "Inside-only template");
for (const [i, actual] of layout.slots.entries()) {
  const source = SWADESH_PAGE3_SLOTS[i];
  for (const key of ["x", "y", "width", "height"] as const) assert(Math.abs(actual[key] - mm(source[key])) < 1e-6, `Measured article ${i + 1} ${key}`);
  assert(actual.x >= 0 && actual.y >= mm(37.6) - 1e-6 && actual.x + actual.width <= mm(330.41) && actual.y + actual.height <= mm(513.01), `Page bounds for ${i + 1}`);
  assert(source.image.x >= source.x && source.image.y >= source.y && source.image.x + source.image.width <= source.x + source.width + .001 && source.image.y + source.image.height <= source.y + source.height, `Own photo inside article ${i + 1}`);
  for (const other of layout.slots.slice(i + 1)) {
    const overlapX = Math.min(actual.x + actual.width, other.x + other.width) - Math.max(actual.x, other.x);
    const overlapY = Math.min(actual.y + actual.height, other.y + other.height) - Math.max(actual.y, other.y);
    assert(overlapX < .01 || overlapY < .01, `Article overlap ${i + 1}/${other.storyNumber}`);
  }
}
// Normalized wizard preview must retain the exact same proportions.
const preview = generateTemplateLayout({ templateId: SWADESH_PAGE3_ID, pageWidth: 1000, contentX: 0, contentY: 0, contentWidth: 1000, contentHeight: 1000, columnCount: 8, gutter: 0 });
for (const [i, box] of preview.slots.entries()) {
  assert(Math.abs(box.width / 1000 - SWADESH_PAGE3_SLOTS[i].width / 325.5) < 1e-9, "Picker width matches generation");
  assert(Math.abs(box.height / 1000 - SWADESH_PAGE3_SLOTS[i].height / 475.4) < 1e-9, "Picker height matches generation");
}
console.log("Swadesh page 3: six measured packages, original photo rectangles, preview proportions, inside-only selection and non-overlapping page bounds passed.");
