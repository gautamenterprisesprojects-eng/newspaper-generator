import {resolveSandboxBackgrounds,sandboxBackgroundClip} from "./backgroundGeometry";
import {composeArticleBox} from "@/engines/ArticleComposer/composeArticleBox";
import {createStoryFrame} from "@/store/editorStore";
import {prototypeArticle} from "@/data/prototypeArticle";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import {findCutoffIndexInFullText} from "@/engines/TypographyEngine/SentenceBoundaryEngine";
import {retainLiteralBodyEnding} from "./literalBodyCopy";
import {artworkData} from "./runtime";
import {normaliseTextBoxNews,textBoxColumnAvailable,textBoxPartName,textBoxRectUnion,type TextBoxPart} from "./textBoxModel";
import {textRegion,printRegionStyle} from "./regionComposition";
import {regionTextInk} from "./regionInk";
import {contains,overlaps} from "./model";
import {composePhotoTextLayers} from "./photoText";
import {joinedStackBackgrounds,extendTextBackground,type StackBackground} from "./joinedBackgrounds";
import type {SemanticRegion,RegionKind} from "./regions";
import type {SandboxElement} from "./types";
import type {ArticleLayout,StoryFrame,ArticleBoxModel} from "@/types/editor";

export type TextBoxLayer={id:string;kind:string;story:StoryFrame;layout:ArticleLayout;imageSource?:string;clip?:ArticleBoxModel};
export type TextBoxResolvedPart={id:string;kind:string;region:SemanticRegion;part?:TextBoxPart;caption?:boolean};
type PlainComposer=(e:SandboxElement)=>{story:StoryFrame;layout:ArticleLayout;overflow:boolean;requiredHeight?:number};
function emptyCopy(e:SandboxElement,compose:PlainComposer){
 const result=compose({...e,style:{...e.style,borderWidth:0},text:{copy:"",region:{...e.text!.region,style:{...e.text!.region.style,backgroundColor:"none"}}}});
 result.layout.body={...result.layout.body,columns:[],lineCount:0,overflow:false,dropCap:null};
 return result;
}
function measured(kind:RegionKind,r:SemanticRegion,copy:string,autoHeight:boolean){
 const probe=autoHeight?{...r,height:Math.max(r.height,1000)}:r;
 const block=textRegion(kind,probe,copy);
 if(!autoHeight)return {region:r,block};
 const bottom=block.lineBoxes.length?Math.max(...block.lineBoxes.map(l=>l.y+regionTextInk(l.text,l.style).bottom)):r.y+r.style.fontSize;
 const region={...r,height:Math.max(r.padding*2+2,bottom-r.y+r.padding)};
 return {region,block:textRegion(kind,region,copy)};
}
/** One text-box owner, many native vector-text/image layers. Body composition
 * receives all image, caption and fact exclusions together, so it never flows
 * through another component. The ordinary article compositor is unchanged. */
export function composeRichTextBox(e:SandboxElement,composePlain:PlainComposer){
 const n=normaliseTextBoxNews(e),p=Math.max(e.text!.region.padding,e.style.borderWidth/2),w=e.bounds.width,h=e.bounds.height;
 const main=emptyCopy(e,composePlain),parts:TextBoxLayer[]=[],resolved:TextBoxResolvedPart[]=[],issues:string[]=[];
 main.layout.containerStyles={...defaultContainerStyles,...main.layout.containerStyles,article:{...defaultContainerStyles.article!,containerBackgroundColor:n.backgroundColor==="none"?"transparent":n.backgroundColor,containerBorderColor:e.style.border,containerBorderWidth:e.style.borderWidth,containerBorderRadius:e.style.radius}};
 const frame=(r:SemanticRegion)=>({...e.bounds,x:e.bounds.x+r.x,y:e.bounds.y+r.y,width:r.width,height:r.height});
 const measureParagraphPart=(r:SemanticRegion,copy:string)=>{
  if(r.heightMode!=="AUTO")return r;
  const probe=composePlain({...e,bounds:{...frame(r),height:4000},text:{copy,region:{...r,x:0,y:0,height:4000}}});
  const lines=probe.layout.headline.lineBoxes,bottom=lines.length?Math.max(...lines.map(l=>l.y+regionTextInk(l.text,l.style).bottom)):r.style.fontSize+r.padding;
  return {...r,height:Math.max(r.padding*2+2,probe.requiredHeight??bottom+r.padding)};
 };
 const addText=(id:string,kind:string,r:SemanticRegion,copy:string,part?:TextBoxPart,caption=false)=>{
  const text=emptyCopy({...e,bounds:frame(r)},composePlain),local={...r,x:0,y:0};
  const key:RegionKind=kind==="headline"?"headline":kind==="subheadline"?"subheadline":kind==="byline"?"byline":"strap";
  text.layout.headline=textRegion(key,local,copy);
  if(copy.includes("\n")&&!["headline","subheadline","byline"].includes(kind)){
   text.layout.headline=composePlain({...e,style:{...e.style,borderWidth:0},bounds:frame(r),text:{copy,region:local}}).layout.headline;
  }
  text.story.id=e.id+":"+id;
  parts.push({id,kind,story:text.story,layout:text.layout});resolved.push({id,kind,region:r,part,caption});
  if(text.layout.headline.overflow)issues.push(`${kind}: text exceeds its box. Increase its height or reduce its font.`);
 };
 let top=p,headlineSize=24;
 for(const kind of ["headline","subheadline"] as const){
  const part=n.parts.find(x=>x.kind===kind);if(!part||!part.region.visible)continue;
  const inset=p;
  let r={...part.region,padding:part.region.padding,x:part.region.xMode==="AUTO"?inset:part.region.x,y:top===p?inset:top,width:part.region.widthMode==="AUTO"?Math.max(1,w-2*inset):part.region.width};
  if(kind==="subheadline")r={...r,maxLines:1,preferredLines:1,style:{...r.style,fontSize:Math.min(r.style.fontSize,Math.max(6,headlineSize*.7))}};
  else headlineSize=r.style.fontSize;
  r=measured(kind,r,part.copy,r.heightMode==="AUTO").region;
  addText(part.id,kind,r,part.copy,part);top=r.y+r.height+2;
 }
 const bodyTop=top,bodyRegion:SemanticRegion={...e.text!.region,x:p,y:bodyTop,width:Math.max(1,w-2*p),height:Math.max(1,h-bodyTop-p),padding:0};
 const printedHeadline=parts.find(p=>p.kind==="headline"),printedSubheadline=parts.find(p=>p.kind==="subheadline");
 if(printedHeadline&&printedSubheadline&&printedSubheadline.layout.headline.style.fontSize>=printedHeadline.layout.headline.style.fontSize)issues.push("The subheadline must be smaller than the headline. Increase the headline font size.");
 resolved.push({id:"body",kind:"body",region:bodyRegion});
 const obstacles:ArticleBoxModel[]=[],packages:{id:string;name:string;bounds:ArticleBoxModel}[]=[];
 for(const part of n.parts.filter(x=>["image","fact"].includes(x.kind)&&x.region.visible)){
  const firstLayer=parts.length,firstResolved=resolved.length;
  const r=part.kind==="fact"?measureParagraphPart({...part.region,y:bodyTop+part.region.y},part.copy):{...part.region,y:bodyTop+part.region.y};let bounds:ArticleBoxModel=r;
  if(part.image){
   const source=part.image.dataUrl,story=createStoryFrame({id:e.id+":"+part.id,...frame(r),imageEnabled:true,imageHeightMode:"fixed",imageHeight:r.height,articleData:artworkData(structuredClone(prototypeArticle),source)});
   story.role="advertisement" as StoryFrame["role"];
   const layout=composeArticleBox(story,story.articleData,story.compositionSettings);if(layout.image)layout.image.label=undefined;
   parts.push({id:part.id,kind:"image",story,layout,imageSource:source});resolved.push({id:part.id,kind:"image",region:r,part});
   if(part.image.captionEnabled){
    let caption={...part.image.captionRegion,x:r.x,y:r.y+r.height+1.5,width:r.width};
    if(part.image.caption.trim()){
     caption=measureParagraphPart(caption,part.image.caption);
     addText(part.id+":caption","caption",caption,part.image.caption,part,true);bounds=textBoxRectUnion(r,caption);
    }else resolved.push({id:part.id+":caption",kind:"caption",region:caption,part,caption:true});
   }
  }else addText(part.id,"fact",r,part.copy,part);
  // Automatically placed components follow growing facts/captions. A manual
  // move opts out, preserving the editor's chosen placement and reporting a
  // collision rather than silently moving it somewhere else.
  if(part.region.yMode==="AUTO"){
   const originalY=bounds.y;let moving=true,pass=0;
   while(moving&&pass++<=packages.length){moving=false;for(const prior of packages){const padded={...prior.bounds,x:prior.bounds.x-2,y:prior.bounds.y-2,width:prior.bounds.width+4,height:prior.bounds.height+4};if(overlaps(bounds,padded)){bounds={...bounds,y:prior.bounds.y+prior.bounds.height+3};moving=true;}}}
   const delta=bounds.y-originalY;if(delta){for(const layer of parts.slice(firstLayer))layer.story={...layer.story,y:layer.story.y+delta};for(let i=firstResolved;i<resolved.length;i++)resolved[i]={...resolved[i],region:{...resolved[i].region,y:resolved[i].region.y+delta}};}
  }
  packages.push({id:part.id,name:textBoxPartName(part),bounds});
  obstacles.push({x:e.bounds.x+bounds.x-3,y:e.bounds.y+bounds.y-2,width:bounds.width+6,height:bounds.height+4});
 }
 for(const part of n.parts.filter(p=>p.image?.textOverlays?.length&&p.region.visible)){
  const photo=resolved.find(r=>r.id===part.id);if(!photo)continue;
  const bounds=frame(photo.region);
  for(const layer of composePhotoTextLayers(part.image!.textOverlays,bounds,e.id+":"+part.id,composePlain)){
   parts.push(layer);issues.push(...layer.issues);
  }
 }
 const byline=n.parts.find(x=>x.kind==="byline"&&x.region.visible);
 if(byline){
  const column=(bodyRegion.width-(n.columns-1)*n.gutter)/n.columns;
  let r={...byline.region,x:p,width:Math.max(1,column),y:bodyTop};
  for(const box of packages.map(x=>x.bounds).sort((a,b)=>a.y-b.y))if(box.x<r.x+r.width&&box.x+box.width>r.x&&box.y<r.y+Math.max(18,r.height))r={...r,y:Math.max(r.y,box.y+box.height+2)};
  r=measured("byline",r,byline.copy,r.heightMode==="AUTO").region;
  addText(byline.id,"byline",r,byline.copy,byline);obstacles.push({...frame(r),height:r.height+2});
 }
 if(!textBoxColumnAvailable(e,n.columns,n.gutter))issues.push("Body columns are too narrow. Reduce the column count or widen the text box.");
 const data={...artworkData(structuredClone(prototypeArticle),""),author:"",location:"",agency:"",body:e.text!.copy,columnCount:n.columns,typography:{...prototypeArticle.typography,bodyAlignment:bodyRegion.style.alignment,bodyLetterSpacing:bodyRegion.style.letterSpacing,bodyTracking:0,wordSpacing:bodyRegion.style.wordSpacing==="auto"?0:bodyRegion.style.wordSpacing},containerStyles:{...defaultContainerStyles,headline:{...defaultContainerStyles.headline!,mode:"none" as const,frameMode:"none" as const,framePaddingTop:0,framePaddingBottom:0},subheadline:{...defaultContainerStyles.subheadline!,mode:"none" as const,frameMode:"none" as const,framePaddingTop:0,framePaddingBottom:0}}};
 const body=createStoryFrame({id:e.id+":body",...frame(bodyRegion),imageEnabled:false,articleData:data});
 body.contentLanguage=/[\u0900-\u097f]/u.test(e.text!.copy)?"hindi":"english";
 body.bodyFontSize=bodyRegion.style.fontSize;body.bodyLineHeight=bodyRegion.style.lineSpacing;body.bodyLineHeightMode="exactly";body.bodyLeadingValue=bodyRegion.style.fontSize*bodyRegion.style.lineSpacing;body.fontSizeOverrides={body:bodyRegion.style.fontSize};
 body.compositionSettings={...body.compositionSettings,suppressByline:true,suppressSubheadline:true,suppressInlineSubheadings:true,suppressArticleContainerBorder:true,suppressColumnRules:true,enableFactBox:false,enablePullQuote:false,baselineGridSize:1,articleEndBreathingSpaceEnabled:false,reservedRegions:obstacles,sandbox:{version:1,layoutId:e.id,slotId:e.id,padding:0,gutter:n.gutter,useHousePadding:false,bodyTextStyle:printRegionStyle(bodyRegion.style)}};
 if(!bodyRegion.visible)data.body="";
 const bodyLayout=composeArticleBox(body,data,body.compositionSettings),bodyPainted=bodyRegion.visible&&bodyRegion.style.backgroundColor!=="none";
 // Paint the entire semantic body, including its first-column byline. Native
 // line leading/end breathing space must not become uncoloured inner padding.
 // Column/line coordinates retain the compositor's original text placement.
 bodyLayout.body={...bodyLayout.body,...(bodyPainted?{x:0,y:0,width:bodyRegion.width,height:bodyRegion.height}:{}),fill:bodyPainted?bodyRegion.style.backgroundColor:undefined,fillOpacity:bodyRegion.style.backgroundOpacity/100};
 retainLiteralBodyEnding(bodyLayout.body,bodyRegion.visible?e.text!.copy:"");
 parts.unshift({id:"body",kind:"body",story:body,layout:bodyLayout});
 const visibleBody=bodyLayout.body.columns.flatMap(c=>c.lines).map(l=>l.text),cutoff=findCutoffIndexInFullText(visibleBody,bodyRegion.visible?e.text!.copy:"",true);
 const omittedCopy=bodyRegion.visible&&e.text!.copy.slice(Math.max(0,cutoff+1)).trim().length>0;
 // Native news fitting may stop at a complete sentence and clear its overflow
 // flag. A manually typed story must still report any omitted source suffix.
 if(bodyLayout.body.overflow||bodyLayout.metrics.overflow||bodyLayout.metrics.hiddenLines>0||omittedCopy)issues.push("Body text exceeds this box. Enlarge the text box, reduce the font or edit the copy. The full text is retained.");
 const area={x:0,y:0,width:w,height:h};
 for(const r of resolved)if(!(r.caption&&!r.part?.image?.caption)&&!contains(area,r.region))issues.push(`${r.kind}: keep this component inside the text box.`);
 for(const [i,a]of packages.entries())for(const b of packages.slice(i+1))if(overlaps(a.bounds,b.bounds))issues.push(`${a.name} overlaps ${b.name}. Move or resize the components.`);
 if(top>=h-p)issues.push("The headings leave no room for body text. Increase the text box height.");
 const stack:StackBackground[]=parts.filter(layer=>["headline","subheadline","body"].includes(layer.kind)).map(layer=>{
  const b=layer.kind==="body"?layer.layout.body:layer.layout.headline.sandboxBackground?.bounds??layer.layout.headline.frameBounds??layer.layout.headline.containerBounds??layer.layout.headline;
  const region=resolved.find(r=>r.id===layer.id)!.region;
  return {id:layer.id,kind:layer.kind as StackBackground["kind"],bounds:{x:layer.story.x+b.x,y:layer.story.y+b.y,width:b.width,height:b.height},painted:region.visible&&region.style.backgroundColor!=="none"&&region.style.backgroundOpacity>0};
 });
 const backgrounds=joinedStackBackgrounds(stack);
 for(const layer of parts){
  const bottom=backgrounds.extensions.get(layer.id);
  if(bottom!==undefined){layer.layout.headline=extendTextBackground(layer.layout.headline,bottom-layer.story.y);layer.story={...layer.story,height:Math.max(layer.story.height,bottom-layer.story.y)};}
 }
 const parentClip=sandboxBackgroundClip(e.bounds,main.layout);
 main.layout=resolveSandboxBackgrounds(e.bounds,main.layout);
 for(const layer of parts)layer.layout=resolveSandboxBackgrounds(layer.story,layer.layout,{...parentClip,x:parentClip.x+e.bounds.x-layer.story.x,y:parentClip.y+e.bounds.y-layer.story.y});
 return {...main,parts,resolved,bodyTop,issues:[...new Set(issues)],overflow:issues.length>0};
}
