import {newspaperRegions} from "../src/lib/sandbox/newspaperStyle";
import { fitHeadline, balanceHeadline, measureParagraph } from "@/engines/TypographyEngine/TypographyEngine";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { inspectArticleQuality } from "@/engines/EditorialLayoutQuality/LayoutQualityValidator";
import { defaultContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { createRichLinesFromWrappedLines } from "@/engines/RichText/RichTextTypographyEngine";
import {regionLinePositions,regionBlockBounds,regionTextInk} from "../src/lib/sandbox/regionInk";
import { deriveRegions, resolveRegions, attachRegionsToImage, linkHeadlineBody, semanticBounds, regionIssues, type ArticleRegions, type RegionKind, type SemanticRegion, type RegionStyle } from "../src/lib/sandbox/regions";
import { storyContent, availableVariants } from "../src/lib/sandbox/newsLibrary";
import type { ArticleLayout, ArticleLayoutTextBlock, ArticleLayoutTextLine, ArticleTextStyle, StoryFrame } from "@/types/editor";
import type { RuntimeSlot } from "../src/lib/sandbox/types";
import type { StoryBinding } from "../src/lib/sandbox/pageState";
import type { SandboxSample } from "../src/lib/sandbox/sample";

const parts = new Map<string, unknown>();
const photos = new Map<string, number>();
let photoSequence = 0;
/** Include every source field and variant without serialising portable photo
 * bytes on each formatting change. Identity is exact, never a lossy hash. */
function partKey(value: unknown) {
 return JSON.stringify(value,(key,value)=>{
  if(key!=="imageUrl"||typeof value!=="string"||!value.startsWith("data:"))return value;
  let id=photos.get(value);if(id===undefined){id=++photoSequence;photos.set(value,id);if(photos.size>100)photos.delete(photos.keys().next().value!);}
  return `portable-photo:${id}`;
 });
}
export const regionCompositionStats={headline:0,subheadline:0,body:0,other:0,hits:0};
function cached<T>(key:string,create:()=>T):T { if(parts.has(key)){regionCompositionStats.hits++;return structuredClone(parts.get(key) as T);}const value=create();parts.set(key,structuredClone(value));if(parts.size>100)parts.delete(parts.keys().next().value!);return value; }
export function printRegionStyle(s:RegionStyle):ArticleTextStyle {return {fontFamily:s.fontFamily,fontSize:s.fontSize,fontStyle:`${s.italic?"italic ":""}${s.bold?(s.fontWeight??700):400}`,lineHeight:s.lineSpacing,align:s.alignment,letterSpacing:s.letterSpacing,wordSpacing:s.wordSpacing==="auto"?0:s.wordSpacing,fill:s.textColor,opacity:s.textOpacity/100,textDecoration:s.underline?"underline":"",wrap:"word"};}
export function regionCopy(binding:StoryBinding,key:RegionKind):string {
  const source=storyContent(binding.source,binding.language)!;
  if(key==="byline")return binding.edits?.byline??[binding.edits?.newspaperName??"",binding.edits?.location??source.place??""].filter(Boolean).join(" • ");
  if(key==="body")return binding.edits?.body??availableVariants(binding.source,binding.language).find(v=>v.id===binding.variant)?.body??(source.longBody||source.body);
  if(key==="bulletin")return (binding.bulletinOverrides??source.bulletins??[]).join("\n");
  return binding.edits?.[key]??(key in source?String(source[key as keyof typeof source]??""):"");
}
function textRegion(kind:RegionKind,r:SemanticRegion,text:string):ArticleLayoutTextBlock {
 return cached(JSON.stringify([kind,r,text]),()=>{
  if(kind==="headline"||kind==="subheadline")regionCompositionStats[kind]++;else regionCompositionStats.other++;
  const style=printRegionStyle(r.style),width=Math.max(1,r.width-r.padding*2),height=Math.max(1,r.height-r.padding*2),scale=r.style.textWidth/100,maxLines=r.maxLines==="auto"?Math.max(1,Math.ceil(height/(style.fontSize*style.lineHeight))+1):r.maxLines;
  let result=measureParagraph({text:r.visible?text:"",...style,width:width/scale,maxLines});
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
    const x=r.x+r.padding+(style.align==="right"?width-line.width*lineScale:style.align==="center"?(width-line.width*lineScale)/2:0);
    return {x,y:r.y+r.padding+Math.max(0,offset)+ink.ys[index],width:line.width*lineScale,height:advance,text:line.text,style:{...style,align:"left"},scaleX:lineScale,sandboxTextScaleX:lineScale,measuredWidth:line.width,renderedWidth:line.width*lineScale};
  });
  // Keep the established newspaper • place circle as a separate red vector run.
  if(kind==="byline")for(const line of lines)if(line.text.includes("•")) {
    const [left,...rest]=line.text.split("•"),right=rest.join("•"),measure=(t:string)=>measureParagraph({text:t,...style,width:10000}).consumedWidth;
    const a=measure(left),dot=style.fontSize*.65;
    line.segments=[{...line,text:left,width:a,scaleX:1},{...line,x:line.x+a,text:"•",width:dot,role:"byline-dot",style:{...style,fill:"#b42318"},scaleX:1},{...line,x:line.x+a+dot,text:right,width:measure(right),scaleX:1}];
  }
  // Keep complete lines inside the semantic rectangle, including real Indic
  // glyph bounds. Preview and PDF both receive this same contained line list.
  const contained=lines.filter(line=>{const ink=regionTextInk(line.text,line.style);return line.width<=width+.01&&line.y+ink.top>=r.y+r.padding-.01&&line.y+ink.bottom<=r.y+r.height-r.padding+.01;});
  const block:ArticleLayoutTextBlock={x:r.x,y:r.y,width:r.width,height:r.height,text:r.visible?text:"",wrappedLines:result.wrappedLines,lineCount:contained.length,overflow:contained.length<lines.length||result.overflow||result.lines.some(l=>l.width*scale>width+.5)||ink.height>height+.5,style,lineBoxes:contained,layoutBounds:{x:r.x,y:r.y,width:r.width,height:r.height}};
  if(r.visible&&r.style.backgroundColor!=="none"){
    block.containerBounds={x:r.x,y:r.y,width:r.width,height:r.height};
    // Native frame layout aligns each line to its content bounds. Describe the
    // already-inset text rectangle so it preserves, rather than resets, padding.
    block.layoutBounds={x:r.x+r.padding,y:r.y+r.padding,width,height};
    block.containerStyle={...defaultContainerStyles.headline,mode:"frame",frameMode:"frame",frameBackgroundColor:r.style.backgroundColor,containerBackgroundColor:r.style.backgroundColor,frameOpacity:r.style.backgroundOpacity/100,containerOpacity:r.style.backgroundOpacity/100,frameBorderWidth:0,containerBorderWidth:0,frameRadius:0,containerBorderRadius:0,framePaddingTop:r.padding,framePaddingBottom:r.padding,framePaddingLeft:r.padding,framePaddingRight:r.padding,contentHorizontalAlignment:r.style.alignment,contentVerticalAlignment:"top",autoFrameHeight:false,minimumFrameWidth:0,minimumFrameHeight:0};
  }
  return block;
 });
}
function moveLine(line:ArticleLayoutTextLine,dx:number,dy:number,scale=1):ArticleLayoutTextLine{return {...line,x:dx+line.x*scale,y:dy+line.y,width:line.width*scale,scaleX:(line.scaleX??1)*scale,sandboxTextScaleX:scale,segments:line.segments?.map(s=>({...s,x:dx+s.x*scale,y:dy+s.y,width:s.width*scale,scaleX:(s.scaleX??1)*scale}))};}
/** Adapts semantic geometry to the existing compositor and sentence fitting.
 * A headline edit can reuse the exact previously composed body object. */
export function composeRegionArticle(slot:RuntimeSlot,binding:StoryBinding,composeBase:(slot:RuntimeSlot,binding:StoryBinding)=>SandboxSample):SandboxSample {
 const savedModel=slot.article.regions?resolveRegions(slot.article.regions,slot.width):undefined;const source=storyContent(binding.source,binding.language)!;
 const bare={...slot,article:{...slot.article,regions:undefined}},baseBinding={...binding,edits:{...binding.edits,headline:undefined,subheadline:undefined,byline:undefined,body:undefined},headlineFormatting:undefined};
 const base=cached(partKey(["base",bare,binding.canonicalStoryId,binding.language,binding.variant,binding.source,{imageUrl:binding.imageOverride?.dataUrl},baseBinding.edits]),()=>composeBase(bare,baseBinding));
 const original=deriveRegions(base.layout,slot.width);
 let model:ArticleRegions=attachRegionsToImage(savedModel??original,base.layout.image,regionBlockBounds(base.layout.byline),original.regions);
 const secondary=regionCopy(binding,"subheadline"),sub=model.regions.subheadline;
 if(secondary&&slot.article.subheadline&&sub&&!sub.visible&&!model.defaults?.subheadline?.visible&&model.newspaperStyleVersion!==1)model={...model,regions:{...model.regions,subheadline:{...sub,visible:true}}};
 model=newspaperRegions(model,slot.article);
 const bodyRegion=model.regions.body,bylineRegion=model.regions.byline,originalBody=original.regions.body;
 if(bodyRegion&&bylineRegion&&originalBody&&["columns","x","width","padding"].some(key=>bodyRegion[key as keyof SemanticRegion]!==originalBody[key as keyof SemanticRegion])){
   const scale=bodyRegion.style.textWidth/100,columns=bodyRegion.columns??slot.article.columns,gutter=typeof bodyRegion.gutter==="number"?bodyRegion.gutter:slot.settings.sandbox.gutter;
   const width=Math.max(1,(bodyRegion.width-bodyRegion.padding*2*scale-(columns-1)*gutter)/columns);
   model={...model,regions:{...model.regions,byline:{...bylineRegion,x:bylineRegion.xMode==="AUTO"?bodyRegion.x+bodyRegion.padding*scale:bylineRegion.x,width:bylineRegion.widthMode==="AUTO"?width:bylineRegion.width}}};
 }
 // Always pass headings through the semantic text adapter. A native full-width
 // last line may carry extreme horizontal scaling or obsolete frame insets.
 const unchanged=(key:RegionKind)=>key!=="headline"&&key!=="subheadline"&&JSON.stringify(model.regions[key])===JSON.stringify(original.regions[key])&&(key==="caption"||binding.edits?.[key]===undefined);
 const layout:ArticleLayout={...base.layout,decorativeDividers:undefined,inlineSubheadline:undefined,subheadlineBackground:null},issues:ReturnType<typeof regionIssues>=[];
 // AUTO header height follows measured ink; MANUAL height is never borrowed
 // from the body. Resolve the stack after each header so the next one starts
 // below its actual rectangle. No typography/composition algorithm is replaced.
 for(const key of ["headline","subheadline"] as const){
   let r=model.regions[key];if(!r||unchanged(key))continue;
   const copy=regionCopy(binding,key).replace(/[.।]+$/u,""),before=model;
   if(r.heightMode==="AUTO"&&r.visible){
     const style=printRegionStyle(r.style),maxLines=typeof r.maxLines==="number"?r.maxLines:typeof r.preferredLines==="number"?r.preferredLines:1000;
     const measured=measureParagraph({text:copy,...style,width:Math.max(1,r.width-2*r.padding)/(r.style.textWidth/100),maxLines});
     const height=Math.max(1,regionLinePositions(measured.wrappedLines,style).height+2*r.padding);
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
   layout[key]=block;
 }
 model=linkHeadlineBody(model);
 // The invariant may also repair an old saved model with overlapping rectangles.
 for(const key of ["headline","subheadline","byline"] as const){let r=model.regions[key];if(r&&!unchanged(key)){
   const copy=key==="byline"?regionCopy(binding,key):regionCopy(binding,key).replace(/[.।]+$/u,"");
   if(key==="byline"&&r.heightMode==="AUTO"){
     const style=printRegionStyle(r.style),m=measureParagraph({text:r.visible?copy:"",...style,width:Math.max(1,r.width-r.padding*2),maxLines:1});
     r={...r,height:Math.max(1,regionLinePositions(m.wrappedLines,style).height+r.padding*2)};model={...model,regions:{...model.regions,[key]:r}};
   }
   layout[key]=textRegion(key,r,copy);
 }}
 const richHeadline=binding.headlineFormatting?richTextToPlainText(binding.headlineFormatting):"";
 if(binding.headlineFormatting&&(richHeadline===layout.headline.text||richHeadline.replace(/[.।]+$/u,"")===layout.headline.text)){
   const rich=createRichLinesFromWrappedLines(binding.headlineFormatting,layout.headline.wrappedLines,layout.headline.style);
   layout.headline.lineBoxes=layout.headline.lineBoxes.map((line,i)=>{let x=line.x;return {...line,segments:rich[i]?.segments.map(segment=>{const result={x,y:line.y,width:segment.width,height:line.height,text:segment.text,style:segment.style,scaleX:line.scaleX??1};x+=result.width;return result;})};});
 }
 // The native image is clamped below its own headers. Semantic headers retain
 // their independent geometry, so apply the same clearance to their ink.
 if(layout.image){
   const image=layout.image,headers=([model.regions.headline,model.regions.subheadline].filter((b):b is SemanticRegion=>!!b&&b.visible)),bottom=Math.max(0,...headers.filter(b=>b.x<image.x+image.width&&b.x+b.width>image.x).map(b=>b.y+b.height));
   const authored=slot.settings.sandbox.imageBounds,target=authored&&authored.y<=bottom+1.5?bottom+1.5:Math.max(image.y,bottom+1.5);
   if(headers.length&&Math.abs(target-image.y)>.1){
     const dy=target-image.y;
     layout.image={...image,y:image.y+dy};
     if(layout.caption){const shift=(b:ArticleLayoutTextBlock|null)=>b?{...b,y:b.y+dy,lineBoxes:b.lineBoxes.map(l=>moveLine(l,0,dy))}:b;layout.caption={...layout.caption,y:layout.caption.y+dy,textBlock:shift(layout.caption.textBlock)!,creditBlock:shift(layout.caption.creditBlock),sourceBlock:shift(layout.caption.sourceBlock)};}
     model={...model,referenceImage:{x:image.x,y:target,width:image.width,height:image.height},regions:{...model.regions}};
     for(const key of ["caption","photoCredit","source"] as const){const r=model.regions[key];if(r?.yMode==="AUTO")model.regions[key]={...r,y:r.y+dy};}
   }
 }
 for(const key of ["caption","photoCredit","source"] as const){let r=model.regions[key];if(r&&layout.caption&&!unchanged(key)){
   if(r.yMode==="AUTO"&&key!=="caption"){
     const upper=key==="photoCredit"?layout.caption.textBlock:layout.caption.creditBlock?.text?layout.caption.creditBlock:layout.caption.textBlock;
     if(upper?.text){r={...r,y:Math.max(r.y,upper.y+upper.height+1)};model={...model,regions:{...model.regions,[key]:r}};}
   }const previous=key==="caption"?layout.caption.textBlock:key==="photoCredit"?layout.caption.creditBlock:layout.caption.sourceBlock;const copy=binding.edits?.[key]??previous?.text??regionCopy(binding,key);
   if(r.heightMode==="AUTO"&&r.maxLines==="auto"){
     const style=printRegionStyle(r.style),measured=measureParagraph({text:r.visible?copy:"",...style,width:Math.max(1,r.width-2*r.padding)/(r.style.textWidth/100),maxLines:10000});
     r={...r,height:Math.max(1,regionLinePositions(measured.wrappedLines,style).height+2*r.padding)};
     model={...model,regions:{...model.regions,[key]:r}};
   }
   const block=textRegion(key,r,copy);layout.caption={...layout.caption,...(key==="caption"?{...r,textBlock:block}:key==="photoCredit"?{creditBlock:block}:{sourceBlock:block})};}}
 // An automatic byline belongs immediately below the complete first-column
 // photo package, including a caption that rewrapped after a photo resize.
 const autoByline=model.regions.byline,image=layout.image;
 if(autoByline?.visible&&autoByline.yMode==="AUTO"&&image&&image.x<autoByline.x+autoByline.width&&image.x+image.width>autoByline.x&&(autoByline.y+autoByline.height>image.y||regionBlockBounds(base.layout.byline).y>=(base.layout.image?.y??image.y)+(base.layout.image?.height??image.height)-2)){
   const labels=[layout.caption?.textBlock,layout.caption?.creditBlock,layout.caption?.sourceBlock].filter((b):b is ArticleLayoutTextBlock=>!!b&&!!b.text).map(b=>{const ink=regionBlockBounds(b),y=Math.min(b.y,ink.y);return {x:b.x,y,width:b.width,height:Math.max(b.y+b.height,ink.y+ink.height)-y};}),bottom=Math.max(image.y+image.height,...labels.filter(b=>b.x<autoByline.x+autoByline.width&&b.x+b.width>autoByline.x).map(b=>b.y+b.height));
   const y=bottom+2;
   if(Math.abs(regionBlockBounds(layout.byline).y-y)>.1){const r={...autoByline,y};model={...model,regions:{...model.regions,byline:r}};layout.byline=textRegion("byline",r,regionCopy(binding,"byline"));}
 }
 for(const key of ["kicker","strap"] as const){const r=model.regions[key];if(r)layout[key]={...r,textBlock:textRegion(key,r,regionCopy(binding,key)),fill:"transparent",cornerRadius:0};}
 const bulletin=model.regions.bulletin;
 if(bulletin?.visible){
   const all=binding.bulletinOverrides??source.bulletins??[],items=all.slice(0,bulletin.count??4),gap=bulletin.gap??4,cols=bulletin.orientation==="horizontal"?Math.max(1,items.length):bulletin.orientation==="grid"?2:1,rows=Math.max(1,Math.ceil(items.length/cols)),w=(bulletin.width-bulletin.padding*2-(cols-1)*gap)/cols,h=(bulletin.height-bulletin.padding*2-(rows-1)*gap)/rows;
   const bulletStyle=bulletin.bulletStyle??"disc",symbol=["disc","square","diamond","dash"].includes(bulletStyle),indent=symbol?bulletin.style.fontSize*.85:0;
   const bullets=items.map((text,i)=>textRegion("bulletin",{...bulletin,x:bulletin.x+bulletin.padding+(i%cols)*(w+gap)+indent,y:bulletin.y+bulletin.padding+Math.floor(i/cols)*(h+gap),width:w-indent,height:h,padding:0,style:{...bulletin.style,backgroundColor:"none"}},`${bulletStyle==="number"?`${i+1}. `:""}${text}`));
   layout.factBox={...bulletin,headline:textRegion("bulletin",{...bulletin,visible:false},""),bullets,fill:bulletin.style.backgroundColor==="none"?"transparent":bulletin.style.backgroundColor,stroke:bulletin.borderColor??"#888888",strokeWidth:bulletin.borderWidth??.5};
   layout.factBox.sandboxBulletin=true;
   if(symbol)layout.factBox.bulletinMarks=bullets.map(block=>({shape:bulletStyle as "disc"|"square"|"diamond"|"dash",x:block.x-indent,y:block.y+block.style.fontSize*.35,size:block.style.fontSize*.35,color:bulletin.style.textColor,opacity:bulletin.style.textOpacity/100}));
   layout.factBox.fillOpacity=bulletin.style.backgroundOpacity/100;
   if(bulletin.divider&&cols>1){const thickness=bulletin.dividerWidth??.4,color=bulletin.dividerColor??"#aaaaaa";layout.factBox.dividers=[];for(let col=1;col<cols;col++)layout.factBox.dividers.push({x:bulletin.x+bulletin.padding+col*(w+gap)-gap/2,y:bulletin.y+bulletin.padding,width:thickness,height:bulletin.height-2*bulletin.padding,color});for(let row=1;row<rows;row++)layout.factBox.dividers.push({x:bulletin.x+bulletin.padding,y:bulletin.y+bulletin.padding+row*(h+gap)-gap/2,width:bulletin.width-2*bulletin.padding,height:thickness,color});}
   if(!items.length)issues.push({kind:"overflow",region:"bulletin",depth:0,message:"Bulletins unavailable for this story."});
   if(bullets.some(b=>b.overflow))issues.push({kind:"overflow",region:"bulletin",depth:0,message:`Bulletin box is too small for ${items.length} items.`});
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
 // A pure translation has identical body capacity and relative byline
 // exclusion. Keep the native sentence-fitted matter instead of fitting again.
 const originalBodyRegion=original.regions.body,dx=r&&originalBodyRegion?r.x-originalBodyRegion.x:0,dy=r&&originalBodyRegion?r.y-originalBodyRegion.y:0;
 const sameTranslated=(current:SemanticRegion|undefined,prior:SemanticRegion|undefined)=>!current&&!prior||!!current&&!!prior&&JSON.stringify({...current,x:current.x-dx,y:current.y-dy})===JSON.stringify(prior);
 const translateBody=!!r&&!!originalBodyRegion&&!layout.image&&!layout.caption&&!bulletin?.visible&&!base.layout.body.dropCap&&binding.edits?.body===undefined&&sameTranslated(r,originalBodyRegion)&&sameTranslated(model.regions.byline,original.regions.byline);
 if(r&&translateBody){
   layout.body={...base.layout.body,x:r.x,y:r.y,columns:base.layout.body.columns.map(c=>({...c,x:c.x+dx,y:c.y+dy,lines:c.lines.map(l=>moveLine(l,dx,dy))}))};
   layout.metrics={...layout.metrics,headlineLines:layout.headline.lineCount};
 }
 if(r&&!translateBody&&!(unchanged("body")&&unchanged("byline")&&unchanged("caption")&&unchanged("photoCredit")&&unchanged("source")&&!bulletin?.visible)){
   const scale=r.style.textWidth/100,obstacles=[layout.image,layout.caption?.textBlock,layout.caption?.creditBlock,layout.caption?.sourceBlock,layout.byline.text?regionBlockBounds(layout.byline):null,layout.factBox].filter((v):v is NonNullable<typeof v>=>!!v).map(b=>{const c=b===layout.image?slot.settings.sandbox.imageClearance:undefined,left=Math.max(2,c?.left??2),right=Math.max(2,c?.right??2),top=Math.max(1,c?.top??1),bottom=Math.max(binding.language==="hindi"?r.style.fontSize*.5:1.75,c?.bottom??0);return {x:slot.x+(b.x-r.x-left)/scale,y:slot.y+b.y-r.y-top,width:(b.width+left+right)/scale,height:b.height+top+bottom};});
   const bodyText=regionCopy(binding,"body"),bodySlot:RuntimeSlot={...bare,width:r.width/scale,height:r.height,article:{...bare.article,headline:false,subheadline:false,byline:false,caption:false,imagePreference:"none",columns:r.columns??slot.article.columns,gutter:typeof r.gutter==="number"?r.gutter/scale:slot.article.gutter,padding:r.padding,typography:{...bare.article.typography,bodyFontSize:r.style.fontSize,bodyLineHeight:r.style.lineSpacing}},settings:{...bare.settings,suppressByline:true,suppressSubheadline:true,reservedRegions:obstacles,articleEndBreathingSpaceMm:(r.endSpace??2)*25.4/72,sandbox:{...bare.settings.sandbox,imageBounds:undefined,bodyTextStyle:printRegionStyle(r.style),padding:r.padding,useHousePadding:false,gutter:typeof r.gutter==="number"?r.gutter/scale:bare.settings.sandbox.gutter/scale}}};
   const bodyKey=JSON.stringify(["body",bodySlot,bodyText,binding.language]);
   const composed=cached(bodyKey,()=>{
     regionCompositionStats.body++;
     const emptyHeading={...defaultContainerStyles.headline,mode:"none" as const,frameMode:"none" as const,framePaddingTop:0,framePaddingBottom:0};
     const data={...base.story.articleData,headline:"",subheadline:"",author:"",location:"",agency:"",columnCount:bodySlot.article.columns,body:bodyText,containerStyles:{...base.story.articleData.containerStyles,headline:emptyHeading,subheadline:emptyHeading},caption:{...base.story.articleData.caption,enabled:false},typography:{...base.story.articleData.typography,bodyAlignment:r.style.alignment,bodyLetterSpacing:r.style.letterSpacing,bodyTracking:0,wordSpacing:r.style.wordSpacing==="auto"?0:r.style.wordSpacing}};
     let story:StoryFrame={...base.story,width:bodySlot.width,height:bodySlot.height,imageEnabled:false,bodyFontSize:r.style.fontSize,bodyLineHeight:r.style.lineSpacing,bodyLineHeightMode:"exactly",bodyLeadingValue:r.style.fontSize*r.style.lineSpacing,fontSizeOverrides:{body:r.style.fontSize},articleData:data,compositionSettings:{...base.story.compositionSettings,...bodySlot.settings}};
     // The base import has already selected and prepared this story. Every
     // source tier here is the same page body override, so running import's
     // tier search again only composes identical copy repeatedly. Pass the
     // full selected copy to the unchanged native sentence-fitting compositor.
     const result=composeArticleBox(story,story.articleData,story.compositionSettings);
     return {body:result.body,metrics:result.metrics};
   });
   layout.body={...composed.body,x:r.x,y:r.y,width:r.width,height:r.height,fill:r.visible&&r.style.backgroundColor!=="none"?r.style.backgroundColor:undefined,fillOpacity:r.style.backgroundOpacity/100,columns:r.visible?composed.body.columns.map(c=>({...c,x:r.x+c.x*scale,y:r.y+c.y,width:c.width*scale,lines:c.lines.map(l=>moveLine(l,r.x,r.y,scale))})):[],dropCap:null};
   layout.metrics={...composed.metrics,headlineLines:layout.headline.lineCount};
   if(!r.visible){layout.body.overflow=false;layout.metrics={...layout.metrics,hiddenLines:0,overflow:false};}
 }
 if(r&&r.y>=limit){layout.body={...layout.body,columns:[],overflow:true};issues.push({kind:"overflow",region:"body",depth:0,message:"The upper regions leave no body space inside the page or next frame. Reduce their height or move the article."});}
 if(layout.image&&layout.image.y+layout.image.height>limit+.5)issues.push({kind:"bounds",region:"caption",depth:0,message:"The photo package extends beyond the available article space."});
 if(model.regions.subheadline?.visible&&layout.subheadline.text&&layout.headline.text&&layout.subheadline.style.fontSize>=layout.headline.style.fontSize)issues.push({kind:"overflow",region:"subheadline",depth:0,message:"The subheadline must be smaller than the headline. Increase the headline size."});
 issues.unshift(...regionIssues(model,{...slot,height:articleHeight}));
 for(const key of ["headline","subheadline","byline"] as const)if(layout[key].overflow)issues.push({kind:"overflow",region:key,depth:0,message:`${key} text does not fit. Increase height, reduce font safely, or edit text.`});
 for(const [key,block] of [["caption",layout.caption?.textBlock],["photoCredit",layout.caption?.creditBlock],["source",layout.caption?.sourceBlock],["kicker",layout.kicker?.textBlock],["strap",layout.strap?.textBlock]] as const)if(block?.overflow)issues.push({kind:"overflow",region:key,depth:0,message:`${key} text does not fit. Resize this region or edit text.`});
 const story={...base.story,height:articleHeight,articleData:{...base.story.articleData,headline:regionCopy(binding,"headline"),subheadline:regionCopy(binding,"subheadline"),body:regionCopy(binding,"body")}};
 return {...base,story,layout,regions:model,regionIssues:issues,overset:layout.body.overflow||layout.metrics.hiddenLines>0,quality:inspectArticleQuality(layout,story,story.articleData,story.compositionSettings)};
}
