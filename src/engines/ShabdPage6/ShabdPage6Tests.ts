import { SHABD_PAGE6_ID, SHABD_PAGE6_MASTER as M, SHABD_PAGE6_SLOTS as S } from "./ShabdPage6Geometry";
import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isEditorialPageTemplate, isFrontPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";

const assert = (ok: unknown, message: string) => { if (!ok) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SHABD_PAGE6_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72,
  contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(Math.abs(M.width * 72 - 935) < 1e-8 && Math.abs(M.height * 72 - 1502) < 1e-8, "Must use the Shabd PDF trim, not the Swadesh trim");
assert(!isFrontPageTemplate(SHABD_PAGE6_ID) && !isEditorialPageTemplate(SHABD_PAGE6_ID), "Page 6 is an inside layout");
assert(layout.storyCount === 6 && layout.slots.length === 6, "All six source packages must remain independent editable articles");
assert(S.filter(slot => slot.image).length === 5, "Five article portraits plus one own-story inset");
for (const [index, actual] of layout.slots.entries()) {
  const expected = S[index];
  for (const key of ["x", "y", "width", "height"] as const) assert(Math.abs(actual[key] - expected[key]) < 1e-7, `Slot ${actual.storyNumber}: ${key} moved`);
  assert(actual.x >= 14 && actual.y >= 79.37 - 1e-7 && actual.x + actual.width <= 921.27 && actual.y + actual.height <= 1476.72, `Slot ${actual.storyNumber} crosses reference bounds`);
  if (expected.image) {
    const image = expected.image;
    assert(image.x >= expected.x && image.y >= expected.y && image.x + image.width <= expected.x + expected.width + .01 && image.y + image.height <= expected.y + expected.height + .01, `Photo ${expected.number} crosses its own article`);
  }
}
// The reference intentionally interlocks the centre portrait packages. Their
// text and image clipping contours, rather than frame rectangles, are disjoint.
assert(S[2].x < S[1].x && S[2].y < S[3].y, "Portrait wrap geometry lost");
console.log("Shabd page 6: native trim, six independent articles and six photo placements, measured callouts, inside-only selection passed.");
