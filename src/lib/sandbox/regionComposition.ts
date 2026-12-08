import {directRegionDefaults} from "./directRegions";
import {withSandboxLineMemo} from "@/engines/NewspaperComposition/NewspaperCompositionEngine";
import {croppedObjectShape,shapeFlowBands} from "./shapeGeometry";
import {fitGeneratedBody} from "./generatedBodyFit";
import {regionContent} from "./regionContent";
import {resolveSandboxBackgrounds} from "./backgroundGeometry";
import {paintRegionBlock,regionGeometrySignature} from "./regionPaint";
import {semanticFlowReservations} from "./semanticFlowReservations";
import {composeSemanticInsets} from "./semanticInsets";
import {layoutSandboxBulletin} from './bulletinLayout';
import {inlineBulletMetrics,recoverPhotoBulletStack} from './inlineBulletins';
import {newspaperRegions} from "./newspaperStyle";
import {joinedStackBackgrounds,extendTextBackground} from "./joinedBackgrounds";
import {flowSandboxHeading,type ArtworkFlowBlock} from "./artworkFlow";
import { fitHeadline, balanceHeadline, measureParagraph } from "@/engines/TypographyEngine/TypographyEngine";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { inspectArticleQuality } from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import { defaultContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { createRichLinesFromWrappedLines } from "@/engines/RichText/RichTextTypographyEngine";
import {regionLinePositions,regionBlockBounds,regionTextInk} from "./regionInk";
import { deriveRegions, deriveTextRegion, resolveRegions, attachRegionsToImage, linkHeadlineBody, followRegionHeight, semanticBounds, regionIssues, type ArticleRegions, type RegionKind, type SemanticRegion, type RegionStyle } from "./regions";
import { storyContent, availableVariants } from "./newsLibrary";
import type { ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryFrame } from "@/types/editor";
import type { RuntimeSlot } from "./types";
import type { StoryBinding } from "./pageState";
import type { SandboxSample } from "./sample";

const parts = new Map<string, unknown>();
const photos = new Map<string, number>();
let photoSequence = 0;
/** Include every source field and variant without serialising portable photo
 * bytes on each formatting change. Identity is exact, never a lossy hash. */
export function partKey(value: unknown) {
 return JSON.stringify(value,(key,value)=>{
  if(key!=="imageUrl"||typeof value!=="string"||!value.startsWith("data:"))return value;
  let id=photos.get(value);if(id===undefined){id=++photoSequence;photos.set(value,id);if(photos.size>100)photos.delete(photos.keys().next().value!);}
  return `portable-photo:${id}`;
 });
}
export const regionCompositionStats={headline:0,subheadline:0,body:0,other:0,hits:0};
function cached<T>(key:string,create:()=>T):T { if(parts.has(key)){regionCompositionStats.hits++;return structuredClone(parts.get(key) as T);}const value=create();parts.set(key,structuredClone(value));if(parts.size>100)parts.delete(parts.keys().next().value!);return value; }
export function printRegionStyle(s:RegionStyle):ArticleTextStyle {return {fontFamily:s.fontFamily,fontSize:s.fontSize,fontStyle:`${s.italic?"italic ":""}${s.bold?(s.fontWeight??700):400}`,lineHeight:s.lineSpacing,align:s.alignment,letterSpacing:s.letterSpacing,wordSpacing:s.wordSpacing==="auto"?0:s.wordSpacing,fill:s.textColor,opacity:s.textOpacity/100,textDecoration:s.underline?"underline":"",wrap:"word"};}
/** Match print punctuation directly without depending on source-file encoding. */
export const trimSandboxHeading=(text:string)=>text.replace(/[.\u0964\u0965]+$/u,"");
export function regionCopy(binding:StoryBinding,key:RegionKind):string {
  const source=storyContent(binding.source,binding.language)!;
  if(key==="byline")return binding.edits?.byline??[binding.edits?.newspaperName??"",binding.edits?.location??source.place??""].filter(Boolean).join(" \u2022 ");
  if(key==="body")return binding.edits?.body??availableVariants(binding.source,binding.language).find(v=>v.id===binding.variant)?.body??(source.longBody||source.body);
  if(key==="bulletin")return (binding.bulletinOverrides??source.bulletins??[]).join("\n");
  return binding.edits?.[key]??(key in source?String(source[key as keyof typeof source]??""):"");
}
export function textRegion(kind:RegionKind,r:SemanticRegion,text:string):ArticleLayoutTextBlock {
 const measured=cached(regionGeometrySignature([kind,r,text]),()=>{
  if(kind==="headline"||kind==="subheadline")regionCompositionStats[kind]++;else regionCompositionStats.other++;
  const area=regionContent(r),style=printRegionStyle(r.style),width=area.width,height=area.height,scale=r.style.textWidth/100,maxLines=r.maxLines==="auto"?Math.max(1,Math.ceil(height/(style.fontSize*style.lineHeight))+1):r.maxLines;
  let result=measureParagraph({text:r.visible?text:"",...style,width:width/scale,maxLines});
  if(r.visible&&kind==="byline"&&r.heightMode==="AUTO"&&r.maxLines===1&&result.overflow){
    const requested=style.fontSize;
    for(let fontSize=requested-.25;fontSize>=Math.min(requested,6);fontSize-=.25){
      const candidate=measureParagraph({text,...style,fontSize,width:width/scale,maxLines:1});
      if(!candidate.overflow){style.fontSize=fontSize;result=candidate;break;}
    }
  }
  if(r.visible&&r.autoFit&&kind==="bulletin"&&(result.overflow||regionLinePositions(result.wrappedLines,style).height>height+.5)){
    const requested=style.fontSize,floor=Math.min(requested,Math.max(8,requested*.85));
    for(const ratio of [.95,.9,.85]){const fontSize=Math.max(floor,requested*ratio),candidate=measureParagraph({text,...style,fontSize,width:width/scale,maxLines});if(!candidate.overflow&&regionLinePositions(candidate.wrappedLines,{...style,fontSize}).height<=height+.5){style.fontSize=fontSize;result=candidate;break;}}
  }
  if(r.visible&&r.autoFit&&(kind==="headline"||kind==="subheadline")) {
    const min=Math.min(style.fontSize,kind==="subheadline"?Math.max(8,style.fontSize*.85):Math.max(10,style.fontSize*.8));
    const fit=fitHeadline({text,width:width/scale,maxLines:r.preferredLines==="auto"?maxLines:Math.min(r.preferredLines,maxLines),fontFamily:style.fontFamily,fontStyle:style.fontStyle,maxFontSize:style.fontSize/1.05,minFontSize:min,lineHeight:style.lineHeight,autoBalance:true,forceFullWidth:kind==="headline",headlineLayoutMode:"newspaper-fill"});
    if(fit.fontSize>=min-.01&&fit.fontSize<=style.fontSize+.01&&regionLinePositions(fit.wrappedLines,{...style,fontSize:fit.fontSize}).height<=height+.5){style.fontSize=fit.fontSize;result=fit;}
  }
  if(r.visible&&r.autoFit&&(kind==="headline"||kind==="subheadline")&&r.preferredLines!=="auto"&&r.preferredLines<=maxLines){
    const balanced=balanceHeadline({headline:text,availableWidth:width/scale,fontSize:style.fontSize,maxLines:r.preferredLines,fontFamily:style.fontFamily,fontStyle:style.fontStyle,autoBalance:true,headlineLayoutMode:"newspaper-fill"});
    const candidate=balanced.candidateLayouts.find(lines=>lines.length===r.preferredLines&&lines.every(t=>measureParagraph({text:t,...style,width:10000}).consumedWidth*scale<=width+.1));
    if(candidate&&regionLinePositions(candidate,style).height<=height+.1){let offset=0;result={...result,lines:candidate.map(text=>{const start=offset;offset+=text.length+1;return {text,start,end:offset-1,width:measureParagraph({text,...style,width:10000}).consumedWidth};}),wrappedLines:candidate,lineCount:candidate.length,fullLineCount:candidate.length,consumedHeight:candidate.length*style.fontSize*style.lineHeight,overflow:false};}
  }
  const ink=regionLinePositions(result.wrappedLines,style),advance=style.fontSize*style.lineHeight,offset=r.anchor==="BOTTOM"?height-ink.height:r.anchor==="CENTER"?(height-ink.height)/2:0;
  const lines:ArticleLayoutTextLine[]=result.lines.map((line,index)=>{
    const lineScale=kind==="headline"&&r.autoFit&&width/line.width>=.85&&width/line.width<=1.15?width/line.width:scale;
    const x=area.x+(style.align==="right"?width-line.width*lineScale:style.align==="center"?(width-line.width*lineScale)/2:0);
    return {x,y:area.y+Math.max(0,offset)+ink.ys[index],width:line.width*lineScale,height:advance,text:line.text,style:{...style,align:"left"},scaleX:lineScale,sandboxTextScaleX:lineScale,measuredWidth:line.width,renderedWidth:line.width*lineScale};
  });
  // Keep the established newspaper \u2022 place circle as a separate red vector run.
  if(kind==="byline")for(const line of lines)if(line.text.includes("\u2022")) {
    const [left,...rest]=line.text.split("\u2022"),right=rest.join("\u2022"),measure=(t:string)=>measureParagraph({text:t,...style,width:10000}).consumedWidth;
    const a=measure(left),dot=style.fontSize*.65;
    line.segments=[{...line,text:left,width:a,scaleX:1},{...line,x:line.x+a,text:"\u2022",width:dot,role:"byline-dot",style:{...style,fill:"#b42318"},scaleX:1},{...line,x:line.x+a+dot,text:right,width:measure(right),scaleX:1}];
  }
  // Keep complete lines inside the semantic rectangle, including real Indic
  // glyph bounds. Preview and PDF both receive this same contained line list.
  const contained=lines.filter(line=>{const ink=regionTextInk(line.text,line.style);return line.y+ink.top>=area.y-.01&&line.y+ink.bottom<=area.y+height+.01;});
  const block:ArticleLayoutTextBlock={x:r.x,y:r.y,width:r.width,height:r.height,text:r.visible?text:"",wrappedLines:result.wrappedLines,lineCount:contained.length,overflow:contained.length<lines.length||result.overflow||result.lines.some(l=>l.width*scale>width+.5)||ink.height>height+.5,style,lineBoxes:contained,layoutBounds:{x:r.x,y:r.y,width:r.width,height:r.height}};
  return block;
 });
 return paintRegionBlock(measured,r);
}
function moveLine(line:ArticleLayoutTextLine,dx:number,dy:number,scale=1):ArticleLayoutTextLine{return {...line,x:dx+line.x*scale,y:dy+line.y,width:line.width*scale,scaleX:(line.scaleX??1)*scale,sandboxTextScaleX:scale,segments:line.segments?.map(s=>({...s,x:dx+s.x*scale,y:dy+s.y,width:s.width*scale,scaleX:(s.scaleX??1)*scale}))};}
/** Adapts semantic geometry to the existing compositor and sentence fitting.
 * A headline edit can reuse the exact previously composed body object. */
export function composeRegionArticle(slot:RuntimeSlot,binding:StoryBinding,composeBase:(slot:RuntimeSlot,binding:StoryBinding)=>SandboxSample):SandboxSample {
 // Commit the photo's crop to both its contour and flow reservations before
 // any base/semantic body pass. Never decode or mutate the stored source mask.
 const imageShape=slot.settings.sandbox.imageShape,imageBounds=slot.settings.sandbox.imageBounds,imageCrop=binding.imageCrop??binding.generatedSnapshot?.frame.imageCrop;
 if(imageShape?.contour&&imageBounds&&imageCrop){
  const cropped=croppedObjectShape(imageShape,imageBounds,imageCrop);
  if(cropped!==imageShape){
   const absolute={...imageBounds,x:slot.x+imageBounds.x,y:slot.y+imageBounds.y},body=slot.article.regions?.regions.body,lineHeight=(body?.style.fontSize??slot.article.typography.bodyFontSize??11)*(body?.style.lineSpacing??slot.article.typography.bodyLineHeight??1.25),origin=slot.y+(body?.y??0),old=shapeFlowBands(absolute,imageShape,lineHeight,origin);
   const reserved=slot.settings.reservedRegions?.filter(r=>!old.some(b=>(["x","y","width","height"] as const).every(k=>Math.abs(r[k]-b[k])<.00001)))??[];
   slot={...slot,settings:{...slot.settings,sandbox:{...slot.settings.sandbox,imageShape:cropped},...(slot.settings.sandbox.imageFlowBands?{reservedRegions:[...reserved,...shapeFlowBands(absolute,cropped,lineHeight,origin)]}:{})}};
  }
 }
 const childEdits=Object.fromEntries((slot.settings.sandbox.semanticFrame?.children??[]).filter(c=>c.override!==undefined&&["headline","subheadline","byline","body","caption","kicker","strap","photoCredit","source"].includes(c.role)).map(c=>[c.role,c.override]));
 if(Object.keys(childEdits).length)binding={...binding,edits:{...binding.edits,...childEdits}};
 const bulletinCopy=slot.settings.sandbox.semanticFrame?.children.find(c=>c.role==="bulletin")?.override;
 if(bulletinCopy!==undefined)binding={...binding,bulletinOverrides:bulletinCopy.split(/\n/).filter(Boolean).slice(0,4)};
 const savedModel=slot.article.regions?resolveRegions(slot.article.regions,slot.width):undefined;const source=storyContent(binding.source,binding.language)!;
 const bare={...slot,article:{...slot.article,regions:undefined,border:undefined},settings:{...slot.settings,sandbox:{...slot.settings.sandbox,articleBorder:undefined,semanticPass:true}}},baseBinding={...binding,edits:{...binding.edits,headline:undefined,subheadline:undefined,byline:undefined,body:undefined},headlineFormatting:undefined};
 const base=cached(regionGeometrySignature(JSON.parse(partKey(["base",bare,binding.canonicalStoryId,binding.language,binding.variant,binding.source,{imageUrl:binding.imageOverride?.dataUrl},baseBinding.edits]))),()=>composeBase(bare,baseBinding));
 const original=deriveRegions(base.layout,slot.width);
 const merged=savedModel?.semanticIndependent?{...savedModel,defaults:original.regions,regions:{...original.regions,...savedModel.regions}}:savedModel;
 const captured=binding.generatedSnapshot,resizedGenerated=!!captured&&(Math.abs(slot.width-captured.baselineSlot.width)>.00001||Math.abs(slot.height-captured.baselineSlot.height)>.00001);
 const authoredImage=resizedGenerated&&savedModel?.semanticIndependent&&base.layout.image&&slot.settings.sandbox.imageBounds?{...base.layout.image,...slot.settings.sandbox.imageBounds}:base.layout.image;
 let model:ArticleRegions=attachRegionsToImage(captured?merged??original:directRegionDefaults(merged??original),authoredImage,regionBlockBounds(base.layout.byline),original.regions);
 // Flow deltas start at the actual authored photo, rather than the archived
 // native rectangle or a previously resolved header position.
 const flowImage=resizedGenerated?model.referenceImage:savedModel?.referenceImage;
 const secondary=regionCopy(binding,"subheadline"),sub=model.regions.subheadline;
 if(secondary&&slot.article.subheadline&&sub&&!sub.visible&&!model.defaults?.subheadline?.visible&&model.newspaperStyleVersion!==1)model={...model,regions:{...model.regions,subheadline:{...sub,visible:true}}};
 model=newspaperRegions(model,slot.article);
 // Captured semantic fields are the editable content, not a second overlay.
 // Deleting or hiding the last box for a captured role must not resurrect its
 // archived native text. Existing layouts without captured children are kept.
 const currentChildren=slot.settings.sandbox.semanticFrame?.children;
 const missingCapturedRoles=new Set((captured?.baselineSlot.settings.sandbox.semanticFrame?.children??[]).filter(c=>!currentChildren?.some(next=>next.role===c.role)).map(c=>c.role));
 if(missingCapturedRoles.size)model={...model,regions:Object.fromEntries(Object.entries(model.regions).map(([key,r])=>[key,missingCapturedRoles.has(key as import("./semanticChildren").SemanticRole)?{...r,visible:false}:r]))};
 const parentStroke=(slot.settings.sandbox.articleBorder?.width??0)/2;
 if(parentStroke>0)model={...model,regions:Object.fromEntries(Object.entries(model.regions).map(([key,r])=>{
  const old=r.contentInsets??{top:r.padding,right:r.padding,bottom:r.padding,left:r.padding};
  const insets={left:Math.max(old.left,parentStroke-r.x),top:Math.max(old.top,parentStroke-r.y),right:Math.max(old.right,r.x+r.width-slot.width+parentStroke),bottom:Math.max(old.bottom,r.y+r.height-slot.height+parentStroke)};
  return [key,Object.entries(insets).some(([k,v])=>v!==old[k as keyof typeof old])?{...r,contentInsets:insets}:r];
 }))};
 // Imported parent resizing opts labels into measured height. Resolve them
 // before headings/body, so wrapped kicker/strap text cannot collide below.
 if(binding.generatedSnapshot&&model.semanticIndependent)for(const key of ["kicker","strap"] as const){
  const r=model.regions[key];if(!r?.visible||r.heightMode!=="AUTO")continue;
  const area=regionContent(r),style=printRegionStyle(r.style),copy=regionCopy(binding,key),measured=measureParagraph({text:copy,...style,width:area.width/(r.style.textWidth/100),maxLines:1000});
  const height=Math.max(1,regionLinePositions(measured.wrappedLines,style).height+r.height-area.height);
  model=followRegionHeight({...model,regions:{...model.regions,[key]:{...r,height}}},model,key);
 }
 const bodyRegion=model.regions.body,bylineRegion=model.regions.byline,originalBody=original.regions.body;
 if(bodyRegion&&bylineRegion&&originalBody&&["columns","x","width","padding"].some(key=>bodyRegion[key as keyof SemanticRegion]!==originalBody[key as keyof SemanticRegion])){
   const columns=bodyRegion.columns??slot.article.columns,gutter=typeof bodyRegion.gutter==="number"?bodyRegion.gutter:slot.settings.sandbox.gutter;
   const area=regionContent(bodyRegion),width=Math.max(1,(area.width-(columns-1)*gutter)/columns);
   model={...model,regions:{...model.regions,byline:{...bylineRegion,x:bylineRegion.xMode==="AUTO"?area.x:bylineRegion.x,width:bylineRegion.widthMode==="AUTO"?width:bylineRegion.width}}};
 }
 // Always pass headings through the semantic text adapter. A native full-width
 // last line may carry extreme horizontal scaling or obsolete frame insets.
 const unchanged=(key:RegionKind)=>(!!captured||!["byline","caption","photoCredit","source"].includes(key))&&key!=="headline"&&key!=="subheadline"&&JSON.stringify(model.regions[key])===JSON.stringify(original.regions[key])&&(key==="caption"||binding.edits?.[key]===undefined);
 const layout:ArticleLayout={...base.layout,subheadlineBackground:null},issues:ReturnType<typeof regionIssues>=[];
 if(model.semanticIndependent&&layout.image&&slot.settings.sandbox.imageBounds)layout.image={...layout.image,...slot.settings.sandbox.imageBounds};
 if(missingCapturedRoles.has("image"))layout.image=null;
 if(missingCapturedRoles.has("inlineSubheading"))layout.inlineSubheadline=[];
 if(missingCapturedRoles.has("bulletin"))layout.factBox=null;
 // AUTO header height follows measured ink; MANUAL height is never borrowed
 // from the body. Resolve the stack after each header so the next one starts
 // below its actual rectangle. No typography/composition algorithm is replaced.
 for(const key of ["headline","subheadline"] as const){
   let r=model.regions[key];if(!r||unchanged(key))continue;
   const copy=trimSandboxHeading(regionCopy(binding,key)),before=model;
   if(r.heightMode==="AUTO"&&r.visible){
     const style=printRegionStyle(r.style),maxLines=typeof r.maxLines==="number"?r.maxLines:typeof r.preferredLines==="number"?r.preferredLines:1000;
     const area=regionContent(r),measured=measureParagraph({text:copy,...style,width:area.width/(r.style.textWidth/100),maxLines});
     const height=Math.max(1,regionLinePositions(measured.wrappedLines,style).height+r.height-area.height);
     r={...r,height};
   }
   model=linkHeadlineBody({...model,regions:{...model.regions,[key]:r}},before);
   let block=textRegion(key,model.regions[key]!,copy);
   const resolved=model.regions[key]!;
   if(resolved.heightMode==="AUTO"&&resolved.visible&&resolved.anchor==="TOP"&&!block.overflow){
     // Auto-fitting may choose fewer rows or a smaller face than the initial
     // measurement. The automatic rectangle follows the final fitted ink.
     const ink=regionBlockBounds(block),height=Math.max(1,ink.y+ink.height-resolved.y+resolved.padding);
     if(height<resolved.height-.1){const prior=model;model=linkHeadlineBody({...model,regions:{...model.regions,[key]:{...resolved,height}}},prior);block=textRegion(key,model.regions[key]!,copy);}
   }
   const flow=flowSandboxHeading(model.regions[key]!,copy,block,slot.settings.sandbox.artworkBounds??[],Math.max(model.regions[key]!.y+1,(slot.semanticHeightLimit??slot.height)-20));
   if(flow.region.height!==model.regions[key]!.height){const prior=model;model=linkHeadlineBody({...model,regions:{...model.regions,[key]:flow.region}},prior);}
   layout[key]=flow.block;
 }
 model=linkHeadlineBody(model);
 if(model.semanticIndependent&&layout.image&&model.referenceImage&&flowImage){const dy=model.referenceImage.y-flowImage.y;if(Math.abs(dy)>.01)layout.image={...layout.image,y:layout.image.y+dy};}
 // Native body windows can begin slightly inside a headline's original
 // measured frame. Once an imported parent is resized, reserve the complete
 // rewrapped header before composing its body, retaining the body's bottom.
 if(captured&&model.semanticIndependent&&(Math.abs(slot.width-captured.baselineSlot.width)>.00001||Math.abs(slot.height-captured.baselineSlot.height)>.00001)){
  const r=model.regions.body,headers=[model.regions.headline,model.regions.subheadline].filter((h):h is SemanticRegion=>!!h&&h.visible);
  if(r){const top=Math.max(r.y,...headers.filter(h=>h.x<r.x+r.width&&h.x+h.width>r.x).map(h=>h.y+h.height+1));
   if(top>r.y)model={...model,regions:{...model.regions,body:{...r,y:top,height:Math.max(1,r.y+r.height-top)}}};
  }
 }
 // The invariant may also repair an old saved model with overlapping rectangles.
 for(const key of ["headline","subheadline","byline"] as const){let r=model.regions[key];if(r&&!unchanged(key)){
   const copy=key==="byline"?regionCopy(binding,key):trimSandboxHeading(regionCopy(binding,key));
   if(key==="byline"&&r.heightMode==="AUTO"){
     const style=printRegionStyle(r.style),m=measureParagraph({text:r.visible?copy:"",...style,width:Math.max(1,r.width-r.padding*2),maxLines:1});
     r={...r,height:Math.max(1,regionLinePositions(m.wrappedLines,style).height+r.padding*2)};model={...model,regions:{...model.regions,[key]:r}};
   }
   if(key==="headline"||key==="subheadline"){
     if(!(layout[key] as ArtworkFlowBlock).sandboxObstacleFlow)layout[key]=textRegion(key,r,copy);
   }else layout[key]=textRegion(key,r,copy);
 }}
 const richHeadline=binding.headlineFormatting?richTextToPlainText(binding.headlineFormatting):"";
 if(binding.headlineFormatting&&(richHeadline===layout.headline.text||trimSandboxHeading(richHeadline)===layout.headline.text)){
   if((layout.headline as ArtworkFlowBlock).sandboxObstacleFlow){
     const fragments=layout.headline.lineBoxes.flatMap(l=>l.segments??[]),rich=createRichLinesFromWrappedLines(binding.headlineFormatting,fragments.map(f=>f.text),layout.headline.style);let index=0;
     layout.headline.lineBoxes=layout.headline.lineBoxes.map(line=>({...line,segments:line.segments?.flatMap(fragment=>{const run=rich[index++];let x=fragment.x;return run?.segments.map(segment=>{const next={...fragment,x,text:segment.text,width:segment.width,style:segment.style};x+=segment.width;return next;})??[fragment];})}));
   }else{
     const rich=createRichLinesFromWrappedLines(binding.headlineFormatting,layout.headline.wrappedLines,layout.headline.style);
     layout.headline.lineBoxes=layout.headline.lineBoxes.map((line,i)=>{let x=line.x;return {...line,segments:rich[i]?.segments.map(segment=>{const result={x,y:line.y,width:segment.width,height:line.height,text:segment.text,style:segment.style,scaleX:line.scaleX??1};x+=result.width;return result;})};});
   }
 }
 // The native image is clamped below its own headers. Semantic headers retain
 // their independent geometry, so apply the same clearance to their ink.
 const baselinePhoto=captured?.baselineSlot.settings.sandbox.imageBounds??captured?.layout.image;
 const carriedPhotoY=resizedGenerated&&baselinePhoto&&slot.settings.sandbox.imageBounds&&Math.abs(slot.settings.sandbox.imageBounds.y-baselinePhoto.y*slot.height/captured!.baselineSlot.height)<.02;
 const originalHeaders=captured?[captured.layout.headline,captured.layout.subheadline].filter(b=>b.lineBoxes.length).map(regionBlockBounds):[];
 const resizedLinkedPhoto=!!(model.semanticIndependent&&carriedPhotoY&&baselinePhoto&&!originalHeaders.some(b=>b.x<baselinePhoto.x+baselinePhoto.width&&b.x+b.width>baselinePhoto.x&&b.y<baselinePhoto.y+baselinePhoto.height&&b.y+b.height>baselinePhoto.y+.5));
 if(layout.image&&(!model.semanticIndependent||resizedLinkedPhoto)){
   const image=layout.image,headers=resizedLinkedPhoto?[layout.headline,layout.subheadline].filter(b=>b.lineBoxes.length).map(regionBlockBounds):([model.regions.headline,model.regions.subheadline].filter((b):b is SemanticRegion=>!!b&&b.visible)),bottom=Math.max(0,...headers.filter(b=>b.x<image.x+image.width&&b.x+b.width>image.x).map(b=>b.y+b.height));
   const authored=slot.settings.sandbox.imageBounds,target=!resizedLinkedPhoto&&authored&&authored.y<=bottom+1.5?bottom+1.5:Math.max(image.y,bottom+1.5);
   if(headers.length&&Math.abs(target-image.y)>.1){
     const dy=target-image.y;
     layout.image={...image,y:image.y+dy};
     if(layout.caption){const shift=(b:ArticleLayoutTextBlock|null)=>b?{...b,y:b.y+dy,lineBoxes:b.lineBoxes.map(l=>moveLine(l,0,dy))}:b;layout.caption={...layout.caption,y:layout.caption.y+dy,textBlock:shift(layout.caption.textBlock)!,creditBlock:shift(layout.caption.creditBlock),sourceBlock:shift(layout.caption.sourceBlock)};}
     model={...model,referenceImage:{x:image.x,y:target,width:image.width,height:image.height},regions:{...model.regions}};
     for(const key of ["caption","photoCredit","source"] as const){const r=model.regions[key];if(r&&(resizedLinkedPhoto||r.yMode==="AUTO"))model.regions[key]={...r,y:r.y+dy};}
   }
 }
 if(model.semanticIndependent&&model.regions.caption?.visible&&!layout.caption){const r=model.regions.caption,copy=regionCopy(binding,"caption");layout.caption={...r,textBlock:textRegion("caption",r,copy),creditBlock:null,sourceBlock:null,position:"below-image",creditPosition:"below-caption"};}
 for(const key of ["caption","photoCredit","source"] as const){let r=model.regions[key];if(r&&layout.caption&&!unchanged(key)){
   if(r.yMode==="AUTO"&&key!=="caption"){
     const upper=key==="photoCredit"?layout.caption.textBlock:layout.caption.creditBlock?.text?layout.caption.creditBlock:layout.caption.textBlock;
     if(upper?.text){r={...r,y:Math.max(r.y,upper.y+upper.height+1)};model={...model,regions:{...model.regions,[key]:r}};}
   }const previous=key==="caption"?layout.caption.textBlock:key==="photoCredit"?layout.caption.creditBlock:layout.caption.sourceBlock;const copy=binding.edits?.[key]??previous?.text??regionCopy(binding,key);
   if(r.heightMode==="AUTO"&&r.maxLines==="auto"){
     const style=printRegionStyle(r.style),area=regionContent(r),measured=measureParagraph({text:r.visible?copy:"",...style,width:area.width/(r.style.textWidth/100),maxLines:10000});
     const height=Math.max(1,regionLinePositions(measured.wrappedLines,style).height+r.height-area.height);
     r={...r,height,...(r.anchor==="BOTTOM"?{y:r.y+r.height-height}:{})};
     model={...model,regions:{...model.regions,[key]:r}};
   }
   const flow=flowSandboxHeading(r,copy,textRegion(key,r,copy),slot.settings.sandbox.artworkBounds??[],slot.semanticHeightLimit??slot.height);r=flow.region;model={...model,regions:{...model.regions,[key]:r}};const block=flow.block;layout.caption={...layout.caption,...(key==="caption"?{...r,textBlock:block}:key==="photoCredit"?{creditBlock:block}:{sourceBlock:block})};}}
 // An automatic byline belongs immediately below the complete first-column
 // photo package, including a caption that rewrapped after a photo resize.
 const autoByline=model.regions.byline,image=layout.image;
 if(autoByline?.visible&&autoByline.yMode==="AUTO"&&image&&image.x<autoByline.x+autoByline.width&&image.x+image.width>autoByline.x&&(autoByline.y+autoByline.height>image.y||regionBlockBounds(base.layout.byline).y>=(base.layout.image?.y??image.y)+(base.layout.image?.height??image.height)-2)){
   const labels=[layout.caption?.textBlock,layout.caption?.creditBlock,layout.caption?.sourceBlock].filter((b):b is ArticleLayoutTextBlock=>!!b&&!!b.text).map(b=>{const ink=regionBlockBounds(b),y=Math.min(b.y,ink.y);return {x:b.x,y,width:b.width,height:Math.max(b.y+b.height,ink.y+ink.height)-y};}),bottom=Math.max(image.y+image.height,...labels.filter(b=>b.x<autoByline.x+autoByline.width&&b.x+b.width>autoByline.x).map(b=>b.y+b.height));
   const y=bottom+2;
   if(Math.abs(regionBlockBounds(layout.byline).y-y)>.1){const r={...autoByline,y};model={...model,regions:{...model.regions,byline:r}};layout.byline=textRegion("byline",r,regionCopy(binding,"byline"));}
 }
 // A photo carried proportionally by a resized imported parent must leave
 // room for its rewrapped caption/byline. Explicit photo edits stay manual.
 if(captured&&layout.image&&slot.settings.sandbox.imageBounds&&!slot.settings.sandbox.imageFlowBands){
  const old=captured.baselineSlot,source=old.settings.sandbox.imageBounds??captured.layout.image,current=slot.settings.sandbox.imageBounds,sx=slot.width/old.width,sy=slot.height/old.height;
  const carried=source&&(["x","y","width","height"] as const).every(k=>Math.abs(current[k]-source[k]*(k==="x"||k==="width"?sx:sy))<.02)||savedModel?.referenceImage&&(["x","y","width","height"] as const).every(k=>Math.abs(current[k]-savedModel.referenceImage![k])<.02);
  if(carried&&(Math.abs(sx-1)>.00001||Math.abs(sy-1)>.00001)){
   const photo=layout.image,keys=(["caption","photoCredit","source","byline"] as const).filter(key=>{const r=model.regions[key];return r?.visible&&r.y>=photo.y&&r.x<photo.x+photo.width&&r.x+r.width>photo.x;});
   const bottom=Math.max(photo.y+photo.height,...keys.map(key=>model.regions[key]!.y+model.regions[key]!.height));
   const reserve=keys.includes("byline")?(model.regions.body?.style.fontSize??11)*(model.regions.body?.style.lineSpacing??1.2)+2:1;
   const delta=Math.min(Math.max(0,photo.height-16),Math.max(0,bottom-(slot.height-reserve)));
   if(delta>.01){
    layout.image={...photo,height:photo.height-delta};model={...model,referenceImage:layout.image,regions:{...model.regions}};
    for(const key of keys){const r={...model.regions[key]!,y:model.regions[key]!.y-delta};model.regions[key]=r;const previous=key==="byline"?layout.byline:key==="caption"?layout.caption?.textBlock:key==="photoCredit"?layout.caption?.creditBlock:layout.caption?.sourceBlock;
     const block=textRegion(key,r,binding.edits?.[key]??previous?.text??regionCopy(binding,key));
     if(key==="byline")layout.byline=block;else if(layout.caption)layout.caption={...layout.caption,...(key==="caption"?{...r,textBlock:block}:key==="photoCredit"?{creditBlock:block}:{sourceBlock:block})};
    }
   }
  }
 }
 // A top-of-first-column artwork package receives the same automatic byline
 // clearance as a photograph. Other columns retain their original flow.
 const artwork=slot.settings.sandbox.artworkBounds??[],artByline=model.regions.byline;
 if(artByline?.visible&&artByline.yMode==="AUTO"){
   let y=artByline.y;for(let pass=0;pass<=artwork.length;pass++)for(const o of artwork)if(o.x<artByline.x+artByline.width&&o.x+o.width>artByline.x&&o.y<y+artByline.height&&o.y+o.height>y)y=Math.max(y,o.y+o.height+2);
   if(y!==artByline.y){const next={...artByline,y};model={...model,regions:{...model.regions,byline:next}};layout.byline=textRegion("byline",next,regionCopy(binding,"byline"));}
 }
 if(layout.image&&artwork.some(o=>o.x<layout.image!.x+layout.image!.width-.5&&o.x+o.width>layout.image!.x+.5&&o.y<layout.image!.y+layout.image!.height-.5&&o.y+o.height>layout.image!.y+.5))issues.push({kind:"overlap",region:"caption",depth:0,message:"Layout artwork overlaps the story photo. Move or resize one of the images."});
 for(const key of ["kicker","strap"] as const){const r=model.regions[key];if(r&&!unchanged(key))layout[key]={...r,textBlock:textRegion(key,r,regionCopy(binding,key)),fill:"transparent",cornerRadius:0};}
 const inlineChildren=slot.settings.sandbox.semanticFrame?.children.filter(c=>c.role==="inlineSubheading"&&c.region)??[];
 if(inlineChildren.length)layout.inlineSubheadline=inlineChildren.map(c=>{
  const original=binding.generatedSnapshot?.layout.inlineSubheadline?.[c.sourceIndex??0],dy=(model.regions.body?.y??0)-(savedModel?.regions.body?.y??model.regions.body?.y??0),r={...c.region!,y:c.region!.y+dy},prior=binding.generatedSnapshot?.baselineSlot.settings.sandbox.semanticFrame?.children.find(b=>b.id===c.id),copy=c.override??original?.text??(Array.isArray(binding.source.summary)?binding.source.summary[c.sourceIndex??0]:"")??"";
  let block:ArticleLayoutTextBlock;
  if(original&&prior?.region&&copy===original.text&&regionGeometrySignature({...r,x:0,y:0})===regionGeometrySignature({...prior.region,x:0,y:0})){
   const dx=r.x-prior.bounds.x,dy=r.y-prior.bounds.y;block={...structuredClone(original),x:original.x+dx,y:original.y+dy,lineBoxes:original.lineBoxes.map(l=>moveLine(l,dx,dy))};
   if(JSON.stringify(r.style)!==JSON.stringify(prior.region.style))block=paintRegionBlock(block,r);
  }else{
   // An imported inline label starts with its native ink rectangle. New copy
   // or font metrics may need a taller rectangle even at the same font size
   // (for example Latin descenders). Follow that measured height while the
   // original height is untouched; an explicitly resized box keeps its size.
   if(prior?.region&&Math.abs(r.height-prior.region.height)<.01){
    const area=regionContent(r),style=printRegionStyle(r.style),measured=measureParagraph({text:r.visible?copy:"",...style,width:area.width/(r.style.textWidth/100),maxLines:typeof r.maxLines==="number"?r.maxLines:1000});
    r.height=Math.max(r.height,regionLinePositions(measured.wrappedLines,style).height+r.height-area.height);
   }
   const dot=original?.lineBoxes[0]?.segments?.find(s=>s.role==="byline-dot");
   if(dot){
    const metrics=inlineBulletMetrics(r,copy,dot),indent=metrics.indent;
    if(r.heightMode==="AUTO")r.height=metrics.height;
    block=textRegion("strap",{...r,x:r.x+indent,width:Math.max(1,r.width-indent)},copy);
    const first=block.lineBoxes[0];
    if(first){const ratio=r.style.fontSize/dot.style.fontSize;block={...block,x:r.x,width:r.width,lineBoxes:[{...first,segments:[{...dot,x:r.x,y:first.y,width:dot.width*ratio,height:first.height,style:{...dot.style,fontSize:r.style.fontSize}},{x:first.x,y:first.y,width:first.width,height:first.height,text:first.text,style:first.style}]},...block.lineBoxes.slice(1)]};}
   }else block=textRegion("strap",r,copy);
  }
  return {...block,sandboxSemanticId:c.id};
 });
 // The body/header delta is not a photo anchor. Imported summary points
 // originally below a photo must stay below its complete caption package.
 if(captured&&layout.image&&layout.inlineSubheadline?.length&&inlineChildren.length>0&&inlineChildren.every(c=>c.region?.heightMode==="AUTO")){
  const nativePhoto=captured.layout.image,nativeFirst=captured.layout.inlineSubheadline?.[0],authoredPhoto=slot.settings.sandbox.imageBounds,first=inlineChildren[0];
  if(nativePhoto&&nativeFirst&&authoredPhoto&&nativeFirst.y>=nativePhoto.y+nativePhoto.height-.5){
   const labels=[layout.caption?.textBlock,layout.caption?.creditBlock,layout.caption?.sourceBlock].filter((b):b is ArticleLayoutTextBlock=>!!b&&!!b.text&&b.x<layout.image!.x+layout.image!.width&&b.x+b.width>layout.image!.x);
   // A resized automatic group is already linked in authored coordinates.
   // Header reflow can add a different body delta to the points than to the
   // byline. Anchor their measured ink together at the actual photo package,
   // including when that delta introduced a gap rather than a photo collision.
   const bylineChild=slot.settings.sandbox.semanticFrame?.children.find(c=>c.role==="byline");
   const attached=!bylineChild||bylineChild.region?.heightMode==="AUTO";
   const recovered=recoverPhotoBulletStack(layout.inlineSubheadline,layout.image,nativePhoto,nativeFirst.y,Math.max(0,...labels.map(b=>b.y+b.height)),attached);
   if(recovered){
    layout.inlineSubheadline=recovered.blocks;
    const r=model.regions.byline;if(r?.visible){const byline={...r,y:recovered.bylineY};model={...model,regions:{...model.regions,byline}};layout.byline=textRegion("byline",byline,regionCopy(binding,"byline"));}
   }
  }
 }
 // Deleted caption ink must not leave its former exclusion rectangle behind.
 if(missingCapturedRoles.has("caption")&&!model.regions.photoCredit?.visible&&!model.regions.source?.visible)layout.caption=null;
 const bulletin=model.regions.bulletin;
 if(bulletin?.visible){
   const nativeTitle=base.layout.factBox?.headline,area=regionContent(bulletin);
   let title:ArticleLayoutTextBlock|undefined,titleHeight=0;
   if(nativeTitle?.text){
    const r={...deriveTextRegion(nativeTitle),x:area.x,y:area.y,width:area.width,padding:0,contentInsets:undefined,borderWidth:0,anchor:"TOP" as const};
    const style=printRegionStyle(r.style),measured=measureParagraph({text:nativeTitle.text,...style,width:r.width/(r.style.textWidth/100),maxLines:1000});
    r.height=Math.max(1,regionLinePositions(measured.wrappedLines,style).height);title=textRegion("strap",r,nativeTitle.text);titleHeight=r.height+(bulletin.gap??4);
   }
   const inner=titleHeight?{...bulletin,y:bulletin.y+titleHeight,height:Math.max(1,bulletin.height-titleHeight)}:bulletin;
   const fitted=layoutSandboxBulletin(inner,binding.bulletinOverrides??source.bulletins??[],Math.max(1,(slot.semanticHeightLimit??slot.height)-inner.y),(region,text)=>textRegion("bulletin",region,text));
   const region=titleHeight?{...fitted.region,y:bulletin.y,height:fitted.region.height+titleHeight}:fitted.region;
   model={...model,regions:{...model.regions,bulletin:region}};
   layout.factBox={...fitted.box,y:region.y,height:region.height,...(title?{headline:title}:{})};
   if(fitted.overflow)issues.push({kind:"overflow",region:"bulletin",depth:0,message:"Bulletin text does not fit. Use Fit bulletin height to text, enlarge the box, reduce its font or edit the points."});
 }
 // Grow the logical group to its children where free page space permits.
 // The existing parent/page boundary is the only reason to reduce body capacity.
 const limit=slot.semanticHeightLimit??slot.height,requestedBody=model.regions.body;
 if(requestedBody&&requestedBody.y+requestedBody.height>limit){
   model={...model,regions:{...model.regions,body:{...requestedBody,height:Math.max(1,limit-requestedBody.y)}}};
 }
 const visual=semanticBounds(model),articleHeight=Math.max(slot.height,Math.min(limit,Math.max(visual.y+visual.height,layout.image?layout.image.y+layout.image.height:0)));
 const r=model.regions.body;
 const leadingBulletin=layout.factBox,flowByline=model.regions.byline;
 if(r&&leadingBulletin&&flowByline?.visible&&flowByline.yMode==="AUTO"&&leadingBulletin.x<flowByline.x+flowByline.width&&leadingBulletin.x+leadingBulletin.width>flowByline.x&&leadingBulletin.y<=flowByline.y+flowByline.height+r.style.fontSize*r.style.lineSpacing&&leadingBulletin.y+leadingBulletin.height>flowByline.y){
   const next={...flowByline,y:leadingBulletin.y+leadingBulletin.height+2};
   model={...model,regions:{...model.regions,byline:next}};layout.byline=textRegion("byline",next,regionCopy(binding,"byline"));
 }
 // Native byline/caption rules share the label's movement. Keep these
 // vector decorations out of the recomposed body instead of leaving a stale
 // rule across the first text row after an independent label edit.
 const oldByline=regionBlockBounds(base.layout.byline),newByline=regionBlockBounds(layout.byline);
 const intersectsX=(a:{x:number;width:number},b:{x:number;width:number})=>a.x<b.x+b.width&&a.x+a.width>b.x;
 layout.decorativeDividers=base.layout.decorativeDividers?.filter(rule=>{
  const gap=rule.y-oldByline.y-oldByline.height,caption=base.layout.caption?.textBlock;
  if(missingCapturedRoles.has("byline")&&base.layout.byline.text&&rule.style==="dotted"&&gap>=-1&&gap<=8&&intersectsX(rule,oldByline))return false;
  if(missingCapturedRoles.has("caption")&&caption&&rule.style==="solid"&&Math.abs(rule.y-caption.y-caption.height)<=3&&intersectsX(rule,caption))return false;
  return true;
 }).map(rule=>{
  const gap=rule.y-oldByline.y-oldByline.height;
  if(base.layout.byline.text&&rule.style==="dotted"&&gap>=-1&&gap<=8&&intersectsX(rule,oldByline))return {...rule,x:newByline.x,y:newByline.y+newByline.height+Math.max(.15,gap),width:newByline.width};
  const old=base.layout.caption?.textBlock,next=layout.caption?.textBlock;
  if(old&&next&&rule.style==="solid"&&Math.abs(rule.y-(old.y+old.height))<=3&&intersectsX(rule,old))return {...rule,x:next.x,y:next.y+next.height+(rule.y-old.y-old.height),width:next.width};
  return rule;
 });
 // A pure translation has identical body capacity and relative byline
 // exclusion. Keep the native sentence-fitted matter instead of fitting again.
 const originalBodyRegion=original.regions.body,dx=r&&originalBodyRegion?r.x-originalBodyRegion.x:0,dy=r&&originalBodyRegion?r.y-originalBodyRegion.y:0;
 const sameTranslated=(current:SemanticRegion|undefined,prior:SemanticRegion|undefined)=>!current&&!prior||!!current&&!!prior&&JSON.stringify({...current,x:current.x-dx,y:current.y-dy})===JSON.stringify(prior);
 const translateBody=!bare.settings.reservedRegions?.length&&!!r&&!!originalBodyRegion&&!layout.image&&!layout.caption&&!bulletin?.visible&&!base.layout.body.dropCap&&binding.edits?.body===undefined&&sameTranslated(r,originalBodyRegion)&&sameTranslated(model.regions.byline,original.regions.byline);
 if(r?.visible&&translateBody){
   layout.body={...base.layout.body,x:r.x,y:r.y,columns:base.layout.body.columns.map(c=>({...c,x:c.x+dx,y:c.y+dy,lines:c.lines.map(l=>moveLine(l,dx,dy))}))};
   layout.metrics={...layout.metrics,headlineLines:layout.headline.lineCount};
 }
 if(r?.visible&&!translateBody&&(!bare.settings.reservedRegions?.length?!(unchanged("body")&&unchanged("byline")&&unchanged("caption")&&unchanged("photoCredit")&&unchanged("source")&&!bulletin?.visible):true)){
   const scale=r.style.textWidth/100,area=regionContent(r),reserved=semanticFlowReservations(slot,r,base.layout,regionCopy(binding,"body")).map(o=>({x:slot.x+(o.x-slot.x-area.x)/scale,y:o.y-area.y,width:o.width/scale,height:o.height})),obstacles=[...reserved,...[slot.settings.sandbox.imageFlowBands?null:layout.image,layout.caption?.textBlock.text?layout.caption.textBlock:null,layout.caption?.creditBlock?.text?layout.caption.creditBlock:null,layout.caption?.sourceBlock?.text?layout.caption.sourceBlock:null,layout.byline.text?regionBlockBounds(layout.byline):null,layout.factBox,...(layout.decorativeDividers??[]).map(rule=>({x:rule.x,y:rule.y-Math.max(rule.strokeWidth,rule.dotSize)/2,width:rule.width,height:Math.max(rule.strokeWidth,rule.dotSize)})),...(layout.inlineSubheadline??[]),layout.kicker?.textBlock,layout.strap?.textBlock].filter((v):v is NonNullable<typeof v>=>!!v).map(b=>{const c=b===layout.image?slot.settings.sandbox.imageClearance:undefined,left=Math.max(2,c?.left??2),right=Math.max(2,c?.right??2),top=Math.max(1,c?.top??1),bottom=Math.max(binding.language==="hindi"?r.style.fontSize*.5:1.75,c?.bottom??0);return {x:slot.x+(b.x-area.x-left)/scale,y:slot.y+b.y-area.y-top,width:(b.width+left+right)/scale,height:b.height+top+bottom};})];
   // A native first-column byline precedes its first body row. Its scaled
   // position must not leave a newly available row above it after resizing.
   if(captured&&layout.byline.text){
     const native=captured.layout,first=native.body.columns.filter(c=>c.columnIndex===0).flatMap(c=>c.lines),label=regionBlockBounds(native.byline),current=regionBlockBounds(layout.byline);
     if(first.length&&label.x<=native.body.x+2&&Math.min(...first.map(l=>l.y+regionTextInk(l.text,l.style).top))>=label.y+label.height-.5&&current.x<=area.x+2&&current.y+current.height>area.y){
       obstacles.push({x:slot.x+(current.x-area.x)/scale,y:slot.y,width:current.width/scale,height:current.y+current.height-area.y+2});
     }
   }
   const pinnedGutter=r.preserveTypography?r.preservedGutter:undefined,bodyText=regionCopy(binding,"body"),bodySlot:RuntimeSlot={...bare,width:area.width/scale,height:area.height,article:{...bare.article,headline:false,subheadline:false,byline:false,caption:false,imagePreference:"none",columns:r.columns??slot.article.columns,gutter:pinnedGutter!==undefined?pinnedGutter/scale:typeof r.gutter==="number"?r.gutter/scale:slot.article.gutter,padding:0,typography:{...bare.article.typography,bodyFontSize:r.style.fontSize,bodyLineHeight:r.style.lineSpacing}},settings:{...bare.settings,suppressByline:true,suppressSubheadline:true,suppressInlineSubheadings:true,enableFactBox:false,enablePullQuote:false,reservedRegions:obstacles,articleEndBreathingSpaceMm:(r.endSpace??2)*25.4/72,sandbox:{...bare.settings.sandbox,preserveBodyTypography:r.preserveTypography,continuousBodyFlow:!!layout.image&&!slot.settings.sandbox.imageFlowBands,imageBounds:undefined,bodyTextStyle:{...printRegionStyle(r.style),...(r.preserveTypography?{fontStyle:`${r.style.italic?"italic ":""}${r.style.fontWeight??(r.style.bold?700:400)}`}:{})},padding:0,useHousePadding:false,gutter:pinnedGutter!==undefined?pinnedGutter/scale:typeof r.gutter==="number"?r.gutter/scale:bare.settings.sandbox.gutter/scale}}};
   const snap=binding.generatedSnapshot,bodyKey=regionGeometrySignature(["body",bodySlot,bodyText,binding.language,snap?[snap.baselineSlot.width,snap.baselineSlot.height,snap.baselineSlot.article.regions?.regions.body?.style.fontSize]:null]);
   const composed=cached(bodyKey,()=>{
     regionCompositionStats.body++;
     const emptyHeading={...defaultContainerStyles.headline,mode:"none" as const,frameMode:"none" as const,framePaddingTop:0,framePaddingBottom:0};
     const data={...base.story.articleData,headline:"",subheadline:"",author:"",location:"",agency:"",columnCount:bodySlot.article.columns,body:bodyText,containerStyles:{...base.story.articleData.containerStyles,headline:emptyHeading,subheadline:emptyHeading},caption:{...base.story.articleData.caption,enabled:false},kicker:{...base.story.articleData.kicker,enabled:false},strap:{...base.story.articleData.strap,enabled:false},typography:{...base.story.articleData.typography,bodyAlignment:r.style.alignment,bodyLetterSpacing:r.style.letterSpacing,bodyTracking:0,wordSpacing:r.style.wordSpacing==="auto"?0:r.style.wordSpacing}};
     let story:StoryFrame={...base.story,width:bodySlot.width,height:bodySlot.height,imageEnabled:false,bodyFontSize:r.style.fontSize,bodyLineHeight:r.style.lineSpacing,bodyLineHeightMode:"exactly",bodyLeadingValue:r.style.fontSize*r.style.lineSpacing,fontSizeOverrides:{body:r.style.fontSize},articleData:data,compositionSettings:{...base.story.compositionSettings,...bodySlot.settings}};
     // The base import has already selected and prepared this story. Every
     // source tier here is the same page body override, so running import's
     // tier search again only composes identical copy repeatedly. Pass the
     // full selected copy to the unchanged native sentence-fitting compositor.
     const initial=withSandboxLineMemo(()=>composeArticleBox(story,story.articleData,story.compositionSettings));
     const result=r.preserveTypography?initial:fitGeneratedBody(slot,binding,r,bodyText,initial,fontSize=>{
       const settings={...story.compositionSettings,sandbox:{...story.compositionSettings.sandbox!,bodyTextStyle:{...printRegionStyle(r.style),fontSize}}};
       const resized={...story,bodyFontSize:fontSize,bodyLeadingValue:fontSize*r.style.lineSpacing,fontSizeOverrides:{...story.fontSizeOverrides,body:fontSize},compositionSettings:settings};
       return withSandboxLineMemo(()=>composeArticleBox(resized,resized.articleData,settings));
     });
     return {body:result.body,metrics:result.metrics,fittedFont:result===initial?r.style.fontSize:result.body.columns.flatMap(c=>c.lines)[0]?.style.fontSize??r.style.fontSize};
   });
   if(composed.fittedFont!==r.style.fontSize)model={...model,regions:{...model.regions,body:{...r,style:{...r.style,fontSize:composed.fittedFont}}}};
   layout.body={...composed.body,x:r.x,y:r.y,width:r.width,height:r.height,fill:r.visible&&r.style.backgroundColor!=="none"?r.style.backgroundColor:undefined,fillOpacity:r.style.backgroundOpacity/100,columns:r.visible?composed.body.columns.map(c=>({...c,x:area.x+c.x*scale,y:area.y+c.y,width:c.width*scale,lines:c.lines.map(l=>moveLine({...l,style:{...l.style,fill:r.style.textColor,opacity:r.style.textOpacity/100}},area.x,area.y,scale))})):[],dropCap:null};
   layout.metrics={...composed.metrics,headlineLines:layout.headline.lineCount};
   if(!r.visible){layout.body.overflow=false;layout.metrics={...layout.metrics,hiddenLines:0,overflow:false};}
 }
 if(r&&!r.visible){layout.body={...layout.body,columns:[],width:0,height:0,overflow:false,dropCap:null,fill:undefined};layout.sandboxBodyBackground=undefined;layout.metrics={...layout.metrics,hiddenLines:0,overflow:false};}
 if(r?.visible&&r.y>=limit){layout.body={...layout.body,columns:[],overflow:true};issues.push({kind:"overflow",region:"body",depth:0,message:"The upper regions leave no body space inside the page or next frame. Reduce their height or move the article."});}
 if(layout.image&&layout.image.y+layout.image.height>limit+.5)issues.push({kind:"bounds",region:"caption",depth:0,message:"The photo package extends beyond the available article space."});
 if(model.regions.subheadline?.visible&&layout.subheadline.text&&layout.headline.text&&layout.subheadline.style.fontSize>=layout.headline.style.fontSize)issues.push({kind:"overflow",region:"subheadline",depth:0,message:"The subheadline must be smaller than the headline. Increase the headline size."});
 issues.unshift(...regionIssues(model,{...slot,height:articleHeight}));
 for(const key of ["headline","subheadline","byline"] as const)if(layout[key].overflow)issues.push({kind:"overflow",region:key,depth:0,message:`${key} text does not fit. Increase height, reduce font safely, or edit text.`});
 for(const [key,block] of [["caption",layout.caption?.textBlock],["photoCredit",layout.caption?.creditBlock],["source",layout.caption?.sourceBlock],["kicker",layout.kicker?.textBlock],["strap",layout.strap?.textBlock]] as const)if(block?.overflow)issues.push({kind:"overflow",region:key,depth:0,message:`${key} text does not fit. Resize this region or edit text.`});
 const photoCaption=layout.caption?.position==="below-image"?layout.caption.textBlock:undefined;
 const captionPhotoCollision=!!(layout.image&&photoCaption?.text&&photoCaption.x<layout.image.x+layout.image.width-.5&&photoCaption.x+photoCaption.width>layout.image.x+.5&&photoCaption.y<layout.image.y+layout.image.height-.5&&photoCaption.y+photoCaption.height>layout.image.y+.5);
 if(captionPhotoCollision)issues.push({kind:"overlap",region:"caption",depth:Math.min(photoCaption!.y+photoCaption!.height,layout.image!.y+layout.image!.height)-Math.max(photoCaption!.y,layout.image!.y),message:"The below-image caption overlaps its photo. Move the caption below the photo or restore automatic position."});
 const border=slot.settings.sandbox.articleBorder;
 if(border)layout.containerStyles={...(layout.containerStyles??defaultContainerStyles),article:{...(layout.containerStyles?.article??defaultContainerStyles.article??defaultContainerStyles.headline),containerBorderWidth:border.width,containerBorderColor:border.color,containerBorderRadius:border.radius??0}};
 if(slot.article.appearance?.backgroundColor)layout.containerStyles={...(layout.containerStyles??defaultContainerStyles),article:{...defaultContainerStyles.article!,...layout.containerStyles?.article,containerBackgroundColor:slot.article.appearance.backgroundColor}};
 const story={...base.story,height:articleHeight,articleData:{...base.story.articleData,headline:regionCopy(binding,"headline"),subheadline:regionCopy(binding,"subheadline"),body:regionCopy(binding,"body")}};
 if(slot.settings.sandbox.semanticFrame){
  layout.semanticInsets=composeSemanticInsets(slot,binding,story,composeArticleBox);
  layout.semanticOutlines=slot.settings.sandbox.semanticFrame.children.filter(c=>c.role!=="insideArticle"&&c.role!=="image"&&c.role!=="exclusion"&&c.style.borderWidth>0).map(c=>({...c.bounds,stroke:c.style.border,strokeWidth:c.style.borderWidth,cornerRadius:c.style.radius}));
  for(const inset of layout.semanticInsets)if(inset.missingSummary)issues.push({kind:"overflow",region:"body",depth:0,message:"Inside Article has no canonical summary yet. Process the source story or enter a manual summary."});
 }
 if(layout.image&&slot.settings.sandbox.imageBorder)layout.image={...layout.image,stroke:slot.settings.sandbox.imageBorder.color,strokeWidth:slot.settings.sandbox.imageBorder.width};
 if(layout.image&&slot.settings.sandbox.imageShape)layout.image={...layout.image,sandboxShape:slot.settings.sandbox.imageShape};
 if(slot.article.newsLink){layout.semanticTransparentPaper=true;layout.containerStyles={...defaultContainerStyles,...layout.containerStyles,article:{...defaultContainerStyles.article!,containerBackgroundColor:"transparent",containerBorderWidth:0}};}
  const nativeQuality=inspectArticleQuality(layout,story,story.articleData,story.compositionSettings);
 const flags=new Set<import("./sample").SandboxQualityFlag>(nativeQuality.flags);
 if(captionPhotoCollision)flags.add("IMAGE_COLLISION");
 for(const issue of issues)flags.add(issue.kind==="overflow"?(issue.region==="headline"?"HEADLINE_OVERFLOW":"REGION_OVERFLOW"):issue.kind==="overlap"?"REGION_COLLISION":"REGION_BOUNDS");
 const quality={...nativeQuality,flags:[...flags],passed:nativeQuality.passed&&!issues.length,headlineOverflow:nativeQuality.headlineOverflow||layout.headline.overflow,imageCollision:nativeQuality.imageCollision||captionPhotoCollision,qualityScore:issues.length?Math.min(nativeQuality.qualityScore,60):nativeQuality.qualityScore};
 const backgrounds=joinedStackBackgrounds([
  ...(["headline","subheadline"] as const).filter(kind=>model.regions[kind]?.visible).map(kind=>({id:kind,kind,bounds:layout[kind].sandboxBackground?.bounds??layout[kind].frameBounds??layout[kind].containerBounds??layout[kind],painted:!!(layout[kind].sandboxBackground||layout[kind].containerStyle)&&model.regions[kind]!.style.backgroundColor!=="none"&&model.regions[kind]!.style.backgroundOpacity>0})),
  {id:"body",kind:"body",bounds:layout.body,painted:!!layout.body.fill&&(layout.body.fillOpacity??1)>0}
 ]);
 for(const kind of ["headline","subheadline"] as const){const bottom=backgrounds.extensions.get(kind);if(bottom!==undefined)layout[kind]=extendTextBackground(layout[kind],bottom);}
 if(layout.body.fill)layout.sandboxBodyBackground={bounds:{x:layout.body.x,y:layout.body.y,width:layout.body.width,height:layout.body.height},fill:layout.body.fill,opacity:layout.body.fillOpacity??1,radius:model.regions.body?.cornerRadius??0};
 return {...base,story,layout:resolveSandboxBackgrounds(story,layout),regions:model,regionIssues:issues,overset:layout.body.overflow||layout.metrics.hiddenLines>0,quality};
}
