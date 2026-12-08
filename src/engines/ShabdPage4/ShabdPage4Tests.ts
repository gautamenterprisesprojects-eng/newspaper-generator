import { SHABD_PAGE4_ID, SHABD_PAGE4_MASTER as M, SHABD_PAGE4_SLOTS as S, SHABD_PAGE4_FURNITURE as F } from "./ShabdPage4Geometry";
import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isEditorialPageTemplate, isFrontPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";

const assert = (ok: unknown, message: string) => { if (!ok) throw Error(message); };
const layout = generateTemplateLayout({ templateId: SHABD_PAGE4_ID, pageWidth: M.width * 72,
  contentX: M.contentX * 72, contentY: M.contentY * 72, contentWidth: M.contentWidth * 72,
  contentHeight: M.contentHeight * 72, columnCount: 8, gutter: M.gutter * 72 });
assert(Math.abs(M.width * 72 - 935) < 1e-8 && Math.abs(M.height * 72 - 1502) < 1e-8, "Must use the Shabd PDF trim, not the Swadesh trim");
assert(!isFrontPageTemplate(SHABD_PAGE4_ID) && !isEditorialPageTemplate(SHABD_PAGE4_ID), "Page 4 is an inside layout");
assert(layout.storyCount === 4 && layout.slots.length === 4, "All four source packages must remain independent editable articles");
assert(S.filter(slot => slot.image).length === 3, "Exactly three source photo positions");
for (const [index, actual] of layout.slots.entries()) {
  const expected = S[index];
  for (const key of ["x", "y", "width", "height"] as const) assert(Math.abs(actual[key] - expected[key]) < 1e-7, `Slot ${actual.storyNumber}: ${key} moved`);
  assert(actual.x >= 14 && actual.y >= 79.37 - 1e-7 && actual.x + actual.width <= 921.27 && actual.y + actual.height <= 1476.72, `Slot ${actual.storyNumber} crosses reference bounds`);
  if (expected.image) {
    const image = expected.image;
    assert(image.x >= expected.x && image.y >= expected.y && image.x + image.width <= expected.x + expected.width + .01 && image.y + image.height <= expected.y + expected.height + .01, `Photo ${expected.number} crosses its own article`);
  }
}
assert(S.every(s => s.y + s.height < F.bottom.y), "Live articles must not overlap retained bottom furniture");
for (const a of layout.slots) for (const b of layout.slots) {
  if (a.storyNumber >= b.storyNumber) continue;
  assert(!(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > .01 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > .01), `Independent articles ${a.storyNumber}/${b.storyNumber} overlap`);
}
console.log("Shabd page 4: native trim, four independent frames, three photos and retained furniture, inside-only selection passed.");
