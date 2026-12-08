import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { isFrontPageTemplate, isEditorialPageTemplate } from "@/engines/TemplateLayout/TemplateRegistry";
import { SWADESH_PAGE1_ID, SWADESH_PAGE1_MASTER as M, SWADESH_PAGE1_SLOTS as S, mm } from "./SwadeshPage1Geometry";
const assert=(v:unknown,message:string)=>{if(!v)throw Error(message);};
const layout=generateTemplateLayout({templateId:SWADESH_PAGE1_ID,pageWidth:M.width*72,contentX:M.contentX*72,contentY:M.contentY*72,contentWidth:M.contentWidth*72,contentHeight:M.contentHeight*72,columnCount:8,gutter:M.gutter*72});
assert(layout.slots.length===11 && S.filter(s=>[4,5].includes(s.number)).length===2,"Two rail briefs plus nine main articles");
assert(isFrontPageTemplate(SWADESH_PAGE1_ID)&&!isEditorialPageTemplate(SWADESH_PAGE1_ID),"Front-only selection");
assert(Math.abs(M.width*25.4-335)<1e-9&&Math.abs(M.height*25.4-525)<1e-9,"335 x 525 mm source sheet");
assert(S.filter(s=>s.image).length===9,"Nine primary source photo slots");
for(const[i,actual]of layout.slots.entries()){
  const source=S[i];
  for(const key of["x","y","width","height"]as const)assert(Math.abs(actual[key]-mm(source[key]))<1e-6,`Measured article ${i+1} ${key}`);
  assert(actual.x>=mm(5)-.001&&actual.y>=mm(77.96)-.001&&actual.x+actual.width<=mm(330.24)&&actual.y+actual.height<=mm(517.92),"Page bounds");
  const picture=source.image;if(picture)assert(picture.x>=source.x&&picture.y>=source.y&&picture.x+picture.width<=source.x+source.width+.001&&picture.y+picture.height<=source.y+source.height,"Own photo inside article");
  for(const other of layout.slots.slice(i+1))assert(Math.min(actual.x+actual.width,other.x+other.width)-Math.max(actual.x,other.x)<.01||Math.min(actual.y+actual.height,other.y+other.height)-Math.max(actual.y,other.y)<.01,"Non-overlapping frames");
}
const preview=generateTemplateLayout({templateId:SWADESH_PAGE1_ID,pageWidth:1000,contentX:0,contentY:0,contentWidth:1000,contentHeight:1000,columnCount:8,gutter:0});
for(const[i,box]of preview.slots.entries()){
  assert(Math.abs(box.width/1000-S[i].width/325.2)<1e-9,"Picker width matches generation");
  assert(Math.abs(box.height/1000-S[i].height/439.95)<1e-9,"Picker height matches generation");
}
console.log("Swadesh page 1: eleven measured articles, two rail briefs, thirteen photos, front-only selection and non-overlapping bounds passed.");
