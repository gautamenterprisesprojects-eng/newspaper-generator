import type {SandboxSample} from "@/lib/sandbox/sample";
import {semanticOwner} from "@/lib/sandbox/semanticChildren";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";
import type {RegionKind} from "@/lib/sandbox/regions";
import {ensurePageSession} from "@/lib/sandbox/pageState";
import {compileSandboxPreview} from "@/lib/sandbox/preview";
import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";

/** Hit the printed ink, not the enclosing Article Frame or an empty column. */
export function previewTextAt(item:SandboxSample,x:number,y:number):RegionKind|null {
 const l=item.layout,blocks:[RegionKind,{lineBoxes:typeof l.headline.lineBoxes}|null|undefined][]=[
  ["byline",l.byline],["caption",l.caption?.textBlock],["photoCredit",l.caption?.creditBlock],["source",l.caption?.sourceBlock],
  ["kicker",l.kicker?.textBlock],["strap",l.strap?.textBlock],
  ["subheadline",l.subheadline],["headline",l.headline],
  ["bulletin",l.factBox?{lineBoxes:l.factBox.bullets.flatMap(b=>b.lineBoxes)}:undefined],
  ["body",{lineBoxes:l.body.columns.flatMap(c=>c.lines)}]];
 for(const [kind,block]of blocks){if(item.regions?.regions[kind]?.visible===false)continue;
  for(const line of block?.lineBoxes??[]){const fragments=line.segments?.length?line.segments:[line];
   if(fragments.some(f=>x>=line.x+(f.x-line.x)*(line.scaleX??1)&&x<=line.x+(f.x-line.x+f.width)*(line.scaleX??1)&&y>=line.y&&y<=line.y+line.height))return kind;}}
 return null;
}
/** Copy editing needs an editorial session. Freeze the visible preview only on
 * an explicit Edit text action, preserving frames, lines, photos and siblings. */
export async function editablePreviewPage(document:SandboxDocument,items:SandboxSample[],publisherId:string):Promise<SandboxDocument> {
 const d=ensurePageSession(document,publisherId),runtime=compileSandboxPreview(d).runtime;
 if(!runtime)throw Error("The current preview is not ready for text editing.");
 const assignments={...d.editorial!.assignments};
 for(const item of items){const slot=runtime.slots.find(s=>s.id===item.story.id);if(!slot)continue;
  let imageSource=item.imageSource;
  if(/^data:image\/svg\+xml[;,]/i.test(imageSource)){const image=new Image();image.src=imageSource;await image.decode();const canvas=window.document.createElement("canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;if(!canvas.width||!canvas.height||canvas.width*canvas.height>20_000_000)throw Error("Preview photograph dimensions are invalid.");const context=canvas.getContext("2d");if(!context)throw Error("Preview photograph could not be prepared.");context.drawImage(image,0,0);imageSource=canvas.toDataURL("image/png");}
  const data=item.story.articleData,language=item.story.contentLanguage==="hindi"?"hindi":"english",id=`preview:${item.story.id}`;
  const headline=richTextToPlainText(data.headline),subheadline=richTextToPlainText(data.subheadline),body=richTextToPlainText(data.body),caption=richTextToPlainText(data.caption.text);
  const edits={newspaperName:d.header?.publicationName??data.author??"",author:data.author??"",location:data.location??"",agency:data.agency??"",byline:item.layout.byline.text,...(item.layout.kicker?{kicker:item.layout.kicker.textBlock.text}:{}),...(item.layout.strap?{strap:item.layout.strap.textBlock.text}:{}),...(item.layout.caption?.creditBlock?{photoCredit:item.layout.caption.creditBlock.text}:{}),...(item.layout.caption?.sourceBlock?{source:item.layout.caption.sourceBlock.text}:{})};
  assignments[item.story.id]={canonicalStoryId:id,source:{id,canonicalStoryId:id,category:item.story.category||"National",language,headline,subheadline,body,shortBody:body,mediumBody:body,longBody:body,caption,imageCaption:caption,imageUrl:imageSource,summary:data.summaryBullets??[],...(item.layout.factBox?.sandboxBulletin?{bulletins:item.layout.factBox.bullets.map(b=>b.text).slice(0,4)}:{}),place:data.location??"",bylineName:data.author??"",sourceTitle:"Sandbox preview",sourceUrl:"",publishedAt:null},language,variant:"body",edits,generatedSnapshot:{version:1,frame:structuredClone(item.story),layout:structuredClone(item.layout),baselineSlot:structuredClone(slot),initialEdits:structuredClone(edits)}};
 }
 return {...d,editorial:{...d.editorial!,assignments}};
}

/** Resolve printed fields before enclosing hit rectangles. Body regions may
 * contain the photograph/byline; an imported parent's z-order must not swallow
 * those children. This changes selection only, never print order or geometry. */
export function previewEditTarget(document:SandboxDocument,items:SandboxSample[],id:string,point:{x:number;y:number}):{id:string;kind?:RegionKind} {
 const element=document.elements.find(e=>e.id===id);if(!element||element.locked)return {id};
 const owner=element.article?element.id:semanticOwner(element),item=items.find(a=>a.story.id===owner);
 if(!item)return {id};
 const x=point.x-item.story.x,y=point.y-item.story.y;
 const inline=document.elements.find(e=>{
  if(e.semantic?.role!=="inlineSubheading"||semanticOwner(e)!==owner||e.hidden||e.locked)return false;
  const block=item.layout.inlineSubheadline?.find(b=>b.sandboxSemanticId===e.id),b=block?{...block,x:item.story.x+block.x,y:item.story.y+block.y}:e.bounds;
  return point.x>=b.x&&point.x<=b.x+b.width&&point.y>=b.y&&point.y<=b.y+b.height;
 });
 if(inline)return {id:inline.id};
 const kind=previewTextAt(item,x,y);
 if(kind){const child=document.elements.find(e=>!e.hidden&&!e.locked&&semanticOwner(e)===owner&&e.semantic?.role===kind);return {id:child?.id??owner!,kind};}
 const image=item.layout.image;
 if(image&&x>=image.x&&x<=image.x+image.width&&y>=image.y&&y<=image.y+image.height){const child=document.elements.find(e=>!e.hidden&&!e.locked&&e.image?.ownerArticleId===owner);if(child)return {id:child.id};}
 // Blank inter-word/line space still belongs to its text field. Prefer
 // specific labels before the broad body window, and photographs before both.
 for(const regionKind of ["headline","subheadline","byline","caption","photoCredit","source","kicker","strap","bulletin","body"] as RegionKind[]){
  const r=item.regions?.regions[regionKind];if(!r?.visible||x<r.x||x>r.x+r.width||y<r.y||y>r.y+r.height)continue;
  const child=document.elements.find(e=>!e.hidden&&!e.locked&&semanticOwner(e)===owner&&e.semantic?.role===regionKind);
  return {id:child?.id??owner!,kind:regionKind};
 }
 return {id};
}

/** Only invisible editor handles use this order. The native print layer keeps
 * its original z-index. Children receive events over their containing frame;
 * photographs/labels receive events over the broad body text window. */
export function previewInteractionOrder(document:SandboxDocument,elements:SandboxElement[]):SandboxElement[] {
 const byId=new Map(document.elements.map(e=>[e.id,e]));
 const rank=(e:SandboxElement)=>{const owner=byId.get(semanticOwner(e)??""),z=owner?.article?owner.zIndex:e.zIndex,role=e.semantic?.role;
  const detail=e.article?0:role==="body"?10:e.image?20:role==="headline"?30:role==="subheadline"?40:role==="byline"||role==="caption"?60:50;
  return z*100+(owner?.locked?-detail:detail);
 };
 return [...elements].sort((a,b)=>rank(a)-rank(b));
}
