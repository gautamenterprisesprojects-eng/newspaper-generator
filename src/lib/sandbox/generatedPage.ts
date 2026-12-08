import {sandboxPhotoSource} from "./liveNews";
import {isNewsLink,newsLinkPrintSlot} from "./newsLink";
import type {NewspaperDocument,NewspaperPageObject} from "@/types/document";
import type {ArticleLayout,StoryFrame} from "@/types/editor";
import type {SandboxDocument,SandboxElement,RuntimeSlot} from "./types";
import type {StoryBinding} from "./pageState";
import {createElement,createSandboxDocument,newId,geometry} from "./model";
import {createSemanticChild} from "./semanticChildren";
import {deriveRegions,deriveTextRegion,type RegionKind} from "./regions";
import {compileLayout} from "./compiler";
import {richTextToPlainText} from "@/engines/RichText/RichTextUtils";
import {resolvePageHeader} from "@/engines/HeaderSystem/HeaderResolver";
import type {PageMaster} from "@/types/page";
import type {SandboxPublisherHeader} from "./publisherHeader";

export type GeneratedPageOrigin={version:1;publisherId:string;sourceDocumentId:string;sourcePageId:string;sourceLayoutId?:string;sourceVersionId?:string;createdAt:string;elementIds?:string[]};
export type GeneratedHeaderSnapshot={metadata:NewspaperDocument["metadata"];headerSystem:NewspaperDocument["headerSystem"];page:NewspaperPageObject};
/** Lives inside the existing page-draft StoryBinding, never in a reusable layout. */
export type GeneratedArticleSnapshot={version:1;frame:StoryFrame;layout:ArticleLayout;baselineSlot:RuntimeSlot;initialEdits:StoryBinding["edits"];initialFormatting?:StoryBinding["headlineFormatting"]};
export type GeneratedPageCapture={document:NewspaperDocument;pageId:string;pageMaster:PageMaster;articles:{story:StoryFrame;layout:ArticleLayout;imageSource:string}[];publisherId:string;documentId?:string;editorPageId?:string;rules?:{points:number[];stroke:string;strokeWidth:number}[]};

/** Compare article-local capacity, so a frame move preserves its resolved lines. */
export function generatedSlotSignature(slot:RuntimeSlot):string {
 slot=newsLinkPrintSlot(slot);
 const {x,y,semanticHeightLimit:_limit,columnStart:_start,columnSpan:_span,storyNumber:_number,...rest}=slot;
 return JSON.stringify({...rest,settings:{...rest.settings,reservedRegions:rest.settings.reservedRegions?.map(r=>({...r,x:r.x-x,y:r.y-y}))}},(_key,value)=>typeof value==="number"?Math.round(value*1e6)/1e6:value);
}
function remapEditorReferences<T>(value:T,ids:Map<string,string>):T {
 if(Array.isArray(value))return value.map(v=>remapEditorReferences(v,ids)) as T;
 if(!value||typeof value!=="object")return value;
 return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,typeof v==="string"&&["id","ownerArticleId","parentArticleId","articleGroupId","groupId","slotId"].includes(key)?ids.get(v)??v:remapEditorReferences(v,ids)])) as T;
}
export function generatedPageHeader(document:NewspaperDocument,page:NewspaperPageObject,publisherId:string):SandboxPublisherHeader|undefined {
 const resolved=resolvePageHeader(document,page.id);if(!resolved)return;
 const set=document.headerSystem.headerSets[resolved.headerSetId],profile=document.headerSystem.publicationProfiles[resolved.profileId];
 if(!set||!profile)return;
 const rawDate=profile.date||document.editionDate,date=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)?rawDate:new Date(rawDate).toISOString().slice(0,10);
 return {publisherId,publicationName:profile.publicationName,city:profile.city||"",edition:profile.editionName,date,pageNumber:page.pageNumber,section:page.sectionName||"",frontUrl:set.front.headerImageUrl||"",insideUrl:set.inside.headerImageUrl||"",frontHeight:page.pageType==="front"?resolved.reservedHeight:set.front.height,insideHeight:page.pageType!=="front"?resolved.reservedHeight:set.inside.height,price:profile.price||"",year:profile.establishedText||"",volume:profile.volumeLabel||"",thought:profile.dailyThought||""};
}

/** Archive the currently displayed photograph at the Sandbox handoff only.
 * PNG/JPEG bytes stay intact. Browser-readable SVG/WebP/AVIF become portable
 * PNGs, so editing and saving never depend on a later proxy MIME response.
 * Native article copy, layout, crop and the underlying Wizard remain untouched. */
export async function prepareGeneratedPageCapture(input:GeneratedPageCapture):Promise<GeneratedPageCapture>{
 const portable=(source:string)=>!source||/^data:image\/(?:png|jpeg);base64,/.test(source);
 if(input.articles.every(a=>portable(a.imageSource)))return input;
 const images=new Map<string,Promise<string>>();
 const articles=await Promise.all(input.articles.map(async a=>{
  if(portable(a.imageSource))return a;
  const bounds=a.layout.image??a.story,key=a.imageSource+":"+bounds.width+":"+bounds.height;
  let prepared=images.get(key);
  if(!prepared){prepared=(async()=>{
   const response=await fetch(sandboxPhotoSource(a.imageSource),{credentials:"same-origin",signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error("The current generated photograph could not be archived.");
   const blob=await response.blob();if(blob.size>20*1024*1024)throw Error("The current generated photograph exceeds 20 MB.");
   const source=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("The current photograph could not be read."));reader.readAsDataURL(blob);});
   const image=new Image();image.src=source;await image.decode();
   if(!image.naturalWidth||!image.naturalHeight)throw Error("The current photograph has invalid dimensions.");
   if(["image/png","image/jpeg"].includes(blob.type.toLowerCase()))return source;
   const svg=blob.type.toLowerCase().startsWith("image/svg+xml"),scale=svg?Math.min(4096/Math.max(image.naturalWidth,image.naturalHeight),Math.max(bounds.width/image.naturalWidth,bounds.height/image.naturalHeight)*300/72):Math.min(1,4096/Math.max(image.naturalWidth,image.naturalHeight));
   const canvas=window.document.createElement("canvas");canvas.width=Math.max(1,Math.ceil(image.naturalWidth*scale));canvas.height=Math.max(1,Math.ceil(image.naturalHeight*scale));
   const context=canvas.getContext("2d");if(!context)throw Error("The generated photograph could not be prepared.");context.drawImage(image,0,0,canvas.width,canvas.height);
   return canvas.toDataURL("image/png");
  })();images.set(key,prepared);}
  try{return {...a,imageSource:await prepared};}
  catch(error){
   // A broken remote photo must not prevent opening the editable page. Retain
   // its original reference and frame so Replace image and later retries work.
   if(!a.imageSource.startsWith("data:"))return a;
   throw error;
  }
 }));
 return {...input,articles};
}

/** Clone the current resolved page. Never fetch, choose, rewrite or fit news here. */
export function cloneGeneratedPage(input:GeneratedPageCapture):SandboxDocument {
 const page=input.document.pages.find(p=>p.id===input.pageId);
 if(!page||!input.articles.length||!input.publisherId)throw Error("The current generated page is unavailable.");
 const d=createSandboxDocument();d.id=input.documentId??newId();d.name=`${input.document.publication||input.document.metadata.newspaperName||"Newspaper"} · Page ${page.pageNumber}`.slice(0,160);
 d.pageMaster=structuredClone(input.pageMaster);d.pageMaster.id=newId();d.pageKind=page.pageType==="front"?"front":page.pageType==="editorial"?"editorial":"inside";
 // Some native masters intentionally let their print area begin inside the
 // nominal header band. Adapt reservation metadata only; never shift content.
 d.pageMaster.headerHeight=Math.min(d.pageMaster.headerHeight,d.pageMaster.contentY);
 d.pageMaster.footerHeight=Math.min(d.pageMaster.footerHeight,Math.max(0,d.pageMaster.height-d.pageMaster.contentY-d.pageMaster.contentHeight));
 d.category=page.sectionName||"General";const headerHidden=input.articles.some(a=>a.story.compositionSettings.sandbox?.headerMode==="reserved");d.header=headerHidden?undefined:generatedPageHeader(input.document,page,input.publisherId);d.headerMode=d.header?"existing":"reserved";
 d.generatedOrigin={version:1,publisherId:input.publisherId,sourceDocumentId:input.document.id,sourcePageId:page.id,sourceLayoutId:input.articles.find(a=>a.story.compositionSettings.sandbox)?.story.compositionSettings.sandbox?.layoutId,sourceVersionId:input.articles.find(a=>a.story.compositionSettings.sandbox)?.story.compositionSettings.sandbox?.layoutVersionId,createdAt:d.createdAt};
 if(d.header){
  const headerSystem=structuredClone(input.document.headerSystem);
  for(const set of Object.values(headerSystem.headerSets)){const override=set.perPageOverrides[page.id];if(override){set.perPageOverrides[d.id]=override;delete set.perPageOverrides[page.id];}}
  d.generatedHeader={metadata:structuredClone(input.document.metadata),headerSystem,page:{...structuredClone(page),id:d.id,stories:[],frameIds:[],photos:[],advertisements:[]}};
 }
 const ids=new Map<string,string>();
 for(const {story}of input.articles){ids.set(story.id,newId());for(const c of story.compositionSettings.sandbox?.semanticFrame?.children??[])ids.set(c.id,newId());}
 const assignments:Record<string,StoryBinding>={},snapshots=new Map<string,{frame:StoryFrame;layout:ArticleLayout}>();
 for(const [index,{story:original,layout:originalLayout,imageSource}]of input.articles.entries()){
  if(original.imageEnabled&&originalLayout.image&&!imageSource)throw Error("The current generated photograph is not ready.");
  const frame=remapEditorReferences(structuredClone(original),ids),layout=remapEditorReferences(structuredClone(originalLayout),ids),id=ids.get(original.id)!;
  const e=createElement("article",geometry(frame),frame.priority==="lead"?"lead":frame.priority==="major"?"major":frame.priority==="brief"?"brief":"standard");e.id=id;e.name=frame.name||`Article ${index+1}`;e.hidden=!!frame.hidden;e.locked=false;
  const originalSpec=frame.compositionSettings.sandbox?.semanticFrame;
  if(originalSpec?.article.newsLink&&frame.compositionSettings.sandbox?.newsLinkBounds)e.bounds=structuredClone(frame.compositionSettings.sandbox.newsLinkBounds);
  if(frame.compositionSettings.sandbox)frame.compositionSettings={...frame.compositionSettings,sandbox:{...frame.compositionSettings.sandbox,layoutId:d.id,layoutVersionId:undefined,layoutVersionNumber:undefined,slotId:id}};
  const regions=deriveRegions(layout,frame.width);regions.regions={...structuredClone(originalSpec?.article.regions?.regions??{}),...regions.regions};regions.newspaperStyleVersion=1;regions.semanticIndependent=true;
  for(const r of Object.values(regions.regions)){if(r.width<=0||r.height<=0){r.visible=false;r.width=Math.max(1,r.width);r.height=Math.max(1,r.height);}r.xMode=r.yMode=r.widthMode=r.heightMode="MANUAL";r.autoFit=false;}
  const articleStyle=layout.containerStyles?.article;
  e.article={...e.article!,...(originalSpec?.article?structuredClone(originalSpec.article):{}),regions,columns:Math.max(1,frame.articleData.columnCount),readingOrder:index,headline:!!layout.headline.text,subheadline:!!layout.subheadline.text,byline:!!layout.byline.text,caption:!!layout.caption?.textBlock.text,padding:0,gutter:frame.compositionSettings.sandbox?.gutter??input.pageMaster.gutter*72,border:(articleStyle?.containerBorderWidth??0)>0,imagePreference:frame.imageEnabled&&layout.image?"optional":"none",typography:{headlineFontSize:frame.headlineFontSize,subheadlineFontSize:frame.subheadlineFontSize,bodyFontSize:frame.bodyFontSize,headlineLineHeight:frame.headlineLineHeight,subheadlineLineHeight:frame.subheadlineLineHeight,bodyLineHeight:frame.bodyLineHeight}};
  e.style={fill:articleStyle?.containerBackgroundColor&&/^#[0-9a-f]{3,8}$/i.test(articleStyle.containerBackgroundColor)?articleStyle.containerBackgroundColor:"#ffffff",border:articleStyle?.containerBorderColor&&/^#[0-9a-f]{3,8}$/i.test(articleStyle.containerBorderColor)?articleStyle.containerBorderColor:"#111111",borderWidth:articleStyle?.containerBorderWidth??0,radius:articleStyle?.containerBorderRadius??0};
  e.zIndex=frame.compositionSettings.sandbox?.zIndex??index;d.elements.push(e);
  const sourceId=original.compositionSettings.sandbox?.sourceStoryId||original.id,language=frame.contentLanguage??"hindi",data=frame.articleData;
  const headline=richTextToPlainText(data.headline),subheadline=richTextToPlainText(data.subheadline),body=richTextToPlainText(data.body),caption=richTextToPlainText(data.caption.text);
  assignments[id]={canonicalStoryId:sourceId,source:{id:sourceId,canonicalStoryId:sourceId,category:frame.category||"National",language,headline,subheadline,body,shortBody:body,mediumBody:body,longBody:body,summary:data.summaryBullets??(frame.compositionSettings.sandbox?.summaryText?[frame.compositionSettings.sandbox.summaryText]:[]),...(layout.factBox?{bulletins:layout.factBox.bullets.map(b=>b.text).slice(0,4)}:{}),caption,imageCaption:caption,imageUrl:imageSource,place:data.location||"",bylineName:data.author||"",sourceTitle:"Generated page snapshot",sourceUrl:"",publishedAt:null},language,variant:"body",edits:{newspaperName:d.header?.publicationName??data.author??"",author:data.author||"",location:data.location||"",agency:data.agency||"",byline:layout.byline.text,...(layout.kicker?{kicker:layout.kicker.textBlock.text}:{}),...(layout.strap?{strap:layout.strap.textBlock.text}:{}),...(layout.caption?.creditBlock?{photoCredit:layout.caption.creditBlock.text}:{}),...(layout.caption?.sourceBlock?{source:layout.caption.sourceBlock.text}:{})}};
  if(typeof data.headline!=="string")assignments[id].headlineFormatting=structuredClone(data.headline);
  const existing=originalSpec?.children??[];
  for(const child of existing){
   const c=createSemanticChild(child.role,{...child.bounds,x:frame.x+child.bounds.x,y:frame.y+child.bounds.y});c.id=child.id;c.style=structuredClone(child.style);c.shape=structuredClone(child.shape);c.semantic={version:1,role:child.role,...(child.sourceIndex!==undefined?{sourceIndex:child.sourceIndex}:{}),...(child.override!==undefined?{override:child.override}:{})};
   if(c.text&&child.region)c.text.region=structuredClone(child.region);
   if(c.image)c.image.ownerArticleId=id;else c.ownerArticleId=id;d.elements.push(c);
  }
  for(const role of ["headline","subheadline","byline","body","caption","kicker","strap","photoCredit","source","bulletin"] as const){
   const r=regions.regions[role];if(!r?.visible||r.width<=0||r.height<=0||existing.some(c=>c.role===role))continue;
   const c=createSemanticChild(role,{x:frame.x+r.x,y:frame.y+r.y,width:r.width,height:r.height});c.ownerArticleId=id;c.text!.region=structuredClone({...r,x:0,y:0});d.elements.push(c);
  }
  for(const [sourceIndex,block] of (layout.inlineSubheadline??[]).entries()){
   if(existing.some(c=>c.role==="inlineSubheading"&&c.sourceIndex===sourceIndex))continue;
   const r=deriveTextRegion(block);
   const indent=block.lineBoxes[0]?.segments?.some(s=>s.role==="byline-dot")?Math.max(0,block.lineBoxes[0].x-block.x):0;
   if(indent)r.contentInsets={top:0,left:indent,right:0,bottom:0};
   const c=createSemanticChild("inlineSubheading",{x:frame.x+r.x,y:frame.y+r.y,width:r.width,height:r.height});
   c.ownerArticleId=id;c.semantic={version:1,role:"inlineSubheading",sourceIndex};c.text!.region={...r,x:0,y:0};c.text!.copy=block.text;d.elements.push(c);
  }
  if(frame.imageEnabled&&layout.image&&!existing.some(c=>c.role==="image")){
   const c=createSemanticChild("image",{x:frame.x+layout.image.x,y:frame.y+layout.image.y,width:layout.image.width,height:layout.image.height});c.image!.ownerArticleId=id;c.image!.caption=false;c.image!.wrap=frame.imageWrapMode==="none"?"none":"newspaper";c.shape=structuredClone(layout.image.sandboxShape??(frame.imageShapeType==="ellipse"&&Math.abs(layout.image.width-layout.image.height)<.01?{mode:"circle"}:undefined));d.elements.push(c);
  }
  for(const obstacle of frame.compositionSettings.reservedRegions??[]){
   if(originalSpec?.article.newsLink&&existing.some(c=>c.role==="insideArticle"&&Math.abs(frame.x+c.bounds.x-3-obstacle.x)<.1&&Math.abs(frame.y+c.bounds.y-3-obstacle.y)<.1&&Math.abs(c.bounds.width+6-obstacle.width)<.1&&Math.abs(c.bounds.height+6-obstacle.height)<.1))continue;
   if(existing.some(c=>c.role==="exclusion"&&Math.abs(c.bounds.x+frame.x-obstacle.x)<.1&&Math.abs(c.bounds.y+frame.y-obstacle.y)<.1))continue;
   if(obstacle.x<frame.x||obstacle.y<frame.y||obstacle.x+obstacle.width>frame.x+frame.width+.1||obstacle.y+obstacle.height>frame.y+frame.height+.1)continue;
   const c=createSemanticChild("exclusion",geometry(obstacle));c.ownerArticleId=id;d.elements.push(c);
  }
  snapshots.set(id,{frame:{...frame,id},layout});
 }
 // Preserve authored nested Article Frames without retaining original node IDs.
 for(const e of d.elements.filter(e=>e.article&&!isNewsLink(e))){
  const owner=d.elements.filter(p=>p.article&&!isNewsLink(p)&&p.id!==e.id&&p.bounds.width*p.bounds.height>e.bounds.width*e.bounds.height&&p.bounds.x<=e.bounds.x&&p.bounds.y<=e.bounds.y&&p.bounds.x+p.bounds.width>=e.bounds.x+e.bounds.width&&p.bounds.y+p.bounds.height>=e.bounds.y+e.bounds.height).sort((a,b)=>a.bounds.width*a.bounds.height-b.bounds.width*b.bounds.height)[0];
  if(owner)e.article!.parentArticleId=owner.id;
 }
 // Preserve resolved page separators through the existing editable rule/panel
 // elements. These are structured vectors, independent of editorial copy.
 for(const rule of input.rules??[])for(let i=0;i+3<rule.points.length;i+=2){
  const [x1,y1,x2,y2]=rule.points.slice(i,i+4),w=rule.strokeWidth;
  if(![x1,y1,x2,y2,w].every(Number.isFinite)||w<=0||!/^#[0-9a-f]{3,8}$/i.test(rule.stroke))throw Error("Invalid generated page rule.");
  if(Math.abs(x1-x2)>.01&&Math.abs(y1-y2)>.01)throw Error("Unsupported generated page rule.");
  const vertical=Math.abs(x1-x2)<.01,b=vertical?{x:x1-w/2,y:Math.min(y1,y2),width:w,height:Math.max(.01,Math.abs(y2-y1))}:{x:Math.min(x1,x2),y:y1-Math.max(1,w)/2,width:Math.max(.01,Math.abs(x2-x1)),height:Math.max(1,w)};
  const e=createElement(vertical?"panel":"rule",b);e.name="Page division line";e.style={fill:rule.stroke,border:rule.stroke,borderWidth:vertical?0:w,radius:0};e.zIndex=input.articles.length+1;d.elements.push(e);
 }
 d.editorial={kind:"PAGE_DRAFT",schemaVersion:1,documentId:d.id,publisherId:input.publisherId,pageId:input.editorPageId??newId(),pageNumber:page.pageNumber,assignments,otherPages:[]};
 const runtime=compileLayout(d,undefined,{allowLayoutErrors:true});
 for(const slot of runtime.slots){const snap=snapshots.get(slot.id)!;assignments[slot.id].generatedSnapshot={version:1,...snap,baselineSlot:structuredClone(slot),initialEdits:structuredClone(assignments[slot.id].edits),initialFormatting:structuredClone(assignments[slot.id].headlineFormatting)};}
 d.generatedOrigin.elementIds=d.elements.map(e=>e.id);
 return d;
}

export function isPristineGeneratedPage(document:SandboxDocument):boolean {
 const origin=document.generatedOrigin,bindings=document.editorial?.assignments;
 if(!origin?.elementIds||!bindings||document.elements.length!==origin.elementIds.length||document.elements.some((e,i)=>e.id!==origin.elementIds![i]))return false;
 const slots=compileLayout(document,undefined,{allowLayoutErrors:true}).slots;
 return slots.length===Object.keys(bindings).length&&slots.every(slot=>{
  const b=bindings[slot.id],s=b?.generatedSnapshot;
  return s&&generatedSlotSignature(slot)===generatedSlotSignature(s.baselineSlot)&&JSON.stringify(b.edits)===JSON.stringify(s.initialEdits)&&JSON.stringify(b.headlineFormatting)===JSON.stringify(s.initialFormatting)&&!b.imageOverride&&!b.imageCrop&&!b.bulletinOverrides;
 });
}

export function validateGeneratedSnapshot(value:GeneratedArticleSnapshot|undefined){
 if(value===undefined)return;
 if(value.version!==1||!value.frame||!value.layout||!value.baselineSlot||!value.initialEdits||!value.frame.articleData||!value.layout.body||!Array.isArray(value.layout.headline?.lineBoxes)||!Array.isArray(value.layout.byline?.lineBoxes)||!Array.isArray(value.layout.body.columns))throw Error("Invalid generated article snapshot.");
 for(const b of [value.frame,value.baselineSlot])if(![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0)throw Error("Invalid generated article geometry.");
 // Snapshots contain data only; reject non-finite geometry anywhere in the tree.
 const visit=(v:unknown,depth=0)=>{if(depth>45)throw Error("Generated article nesting is excessive.");if(typeof v==="number"&&!Number.isFinite(v))throw Error("Invalid generated article number.");if(v&&typeof v==="object")for(const [k,x]of Object.entries(v)){if(["__proto__","constructor","prototype"].includes(k))throw Error("Invalid generated article key.");visit(x,depth+1);}};visit(value);
}
