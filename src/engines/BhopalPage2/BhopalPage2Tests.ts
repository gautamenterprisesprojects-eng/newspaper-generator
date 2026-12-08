import { BHOPAL_PAGE2_ID, BHOPAL_PAGE2_MASTER as M, BHOPAL_PAGE2_SLOTS, mm } from "./BhopalPage2Geometry";
import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isFrontPageTemplate, isEditorialPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";

const assert = (condition: unknown, message: string) => { if (!condition) throw Error(message); };
export function runBhopalGeometryTests() {
  const layout = generateTemplateLayout({ templateId: BHOPAL_PAGE2_ID, pageWidth: M.width*72,
    contentX:M.contentX*72,contentY:M.contentY*72,contentWidth:M.contentWidth*72,contentHeight:M.contentHeight*72,columnCount:8,gutter:M.gutter*72 });
  assert(Math.abs(M.width*25.4-335)<1e-9 && Math.abs(M.height*25.4-525)<1e-9,"Reference trim must remain 335 x 525 mm");
  assert(!isFrontPageTemplate(BHOPAL_PAGE2_ID) && !isEditorialPageTemplate(BHOPAL_PAGE2_ID),"New layout belongs only to Inside Pages");
  assert(layout.slots.length===16,"Every independent article and all three former ad positions need editable slots");
  for(const [i,actual] of layout.slots.entries()) {
    const expected=BHOPAL_PAGE2_SLOTS[i];
    for(const key of ["x","y","width","height"] as const) assert(Math.abs(actual[key]-mm(expected[key]))<1e-6,`Slot ${actual.storyNumber} ${key} differs from the measured PDF`);
    assert(actual.x>=0 && actual.y>=mm(33.16)-1e-6 && actual.x+actual.width<=mm(330.21) && actual.y+actual.height<=mm(514.01),`Slot ${actual.storyNumber} must stay inside the reference page`);
  }
  const replacements=BHOPAL_PAGE2_SLOTS.filter(s=>s.replacementAd);
  assert(replacements.length===3,"Two small ads and the large bottom ad must all be replaced");
  for(const a of layout.slots)for(const b of layout.slots) {
    if(a.storyNumber>=b.storyNumber || [a.storyNumber,b.storyNumber].includes(5) && [a.storyNumber,b.storyNumber].some(n=>[6,7].includes(n)))continue;
    const overlap=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>0.1 && Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>0.1;
    assert(!overlap,`Independent stories ${a.storyNumber}/${b.storyNumber} overlap`);
  }
  console.log("Bhopal page 2: 16 measured frames, three ad replacements, inside-only selection and page bounds passed.");
  return layout;
}
runBhopalGeometryTests();
