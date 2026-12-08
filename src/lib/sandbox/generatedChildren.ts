import {createSemanticChild,semanticOwner,semanticFrameChildren,semanticArticleRegions,type SemanticRole} from "./semanticChildren";
import {deriveRegions,deriveTextRegion,type RegionKind} from "./regions";
import type {SandboxDocument} from "./types";

/** Add missing editor identities to older imported drafts. No source requests,
 * native recomposition or copy replacement. Baseline metadata receives the same
 * identities, so an untouched saved page still opens its exact native snapshot. */
export function upgradeGeneratedChildren(input:SandboxDocument):SandboxDocument {
 let doc=input;
 for(const parent of input.elements.filter(e=>e.article)){
  const binding=input.editorial?.assignments[parent.id],snap=binding?.generatedSnapshot;
  if(!snap)continue;
  const derived=deriveRegions(snap.layout,snap.frame.width),added=[] as SandboxDocument["elements"],baseline=[] as SandboxDocument["elements"];
  const add=(role:SemanticRole,index?:number)=>{
   if(doc.elements.some(e=>semanticOwner(e)===parent.id&&e.semantic?.role===role&&(index===undefined||e.semantic.sourceIndex===index)))return;
   const block=index===undefined?undefined:snap.layout.inlineSubheadline?.[index];
   const original=block?deriveTextRegion(block):derived.regions[role as RegionKind];
   // A recorded editor identity that is now absent was intentionally deleted.
   // Only older snapshots that never captured this role need migration.
   if(snap.baselineSlot.settings.sandbox.semanticFrame?.children.some(c=>c.role===role&&(index===undefined||c.sourceIndex===index)))return;
   if(!original?.visible)return;
   if(block?.lineBoxes[0]?.segments?.some(s=>s.role==="byline-dot"))original.contentInsets={top:0,left:Math.max(0,block.lineBoxes[0].x-block.x),right:0,bottom:0};
   const old=snap.baselineSlot.article.regions?.regions[role as RegionKind],authored=parent.article?.regions?.regions[role as RegionKind];
   const r=authored&&JSON.stringify(authored)!==JSON.stringify(old)?authored:original;
   const create=(region:typeof r,base:typeof parent.bounds)=>{
    const c=createSemanticChild(role,{x:base.x+region.x,y:base.y+region.y,width:region.width,height:region.height});c.id=`${parent.id}:${role}${index===undefined?"":":"+index}`;c.ownerArticleId=parent.id;c.semantic={version:1,role,...(index===undefined?{}:{sourceIndex:index})};c.text!.region={...structuredClone(region),x:0,y:0};c.text!.copy=block?.text??"";c.style={...c.style,borderWidth:region.borderWidth??0,border:region.borderColor??c.style.border,radius:region.cornerRadius??0};return c;
   };
   added.push(create(r,parent.bounds));baseline.push(create(original,snap.baselineSlot));
  };
  for(const role of ["kicker","strap","photoCredit","source","bulletin"] as const)add(role);
  for(let i=0;i<(snap.layout.inlineSubheadline?.length??0);i++)add("inlineSubheading",i);
  if(!added.length)continue;
  if(doc===input)doc=structuredClone(input);
  doc.elements.push(...added);
  if(doc.generatedOrigin?.elementIds)doc.generatedOrigin={...doc.generatedOrigin,elementIds:[...doc.generatedOrigin.elementIds,...added.map(e=>e.id)]};
  const current=doc.elements.find(e=>e.id===parent.id)!;
  current.article=semanticArticleRegions(current.article!,semanticFrameChildren(doc,current),current.bounds.width);
  const target=doc.editorial!.assignments[parent.id].generatedSnapshot!,slot=target.baselineSlot,oldSpec=slot.settings.sandbox.semanticFrame;
  const baselineParent={...parent,bounds:{x:slot.x,y:slot.y,width:slot.width,height:slot.height},article:slot.article},baselineDoc={...doc,elements:[baselineParent,...baseline]};
  const children=[...(oldSpec?.children??[]),...semanticFrameChildren(baselineDoc,baselineParent)];
  slot.article=semanticArticleRegions(slot.article,children,slot.width);
  slot.settings.sandbox={...slot.settings.sandbox,semanticFrame:{version:1,article:slot.article,children}};
 }
 return doc;
}
