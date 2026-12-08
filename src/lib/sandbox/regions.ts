import type { ArticleBoxModel, ArticleLayout, ArticleLayoutTextBlock, ArticleTextStyle } from "@/types/editor";
import type { SandboxArticle } from "./types";
import {regionBlockBounds} from "./regionInk";

/** Article-local print points. No DOM pixels or story text in reusable geometry. */
export const regionKinds = ["headline", "subheadline", "byline", "body", "caption", "photoCredit", "source", "kicker", "strap", "bulletin"] as const;
export type RegionKind = typeof regionKinds[number];
export type RegionMode = "AUTO" | "MANUAL";
export type RegionStyle = {
  fontFamily: string; fontSize: number; fontWeight?: number; bold: boolean; italic: boolean; underline: boolean;
  lineSpacing: number; letterSpacing: number; wordSpacing: number | "auto"; textWidth: number;
  alignment: "left" | "center" | "right" | "justify";
  textColor: string; textOpacity: number; backgroundColor: string | "none"; backgroundOpacity: number;
};
export type SemanticRegion = ArticleBoxModel & {
  xMode: RegionMode; yMode: RegionMode; widthMode: RegionMode; heightMode: RegionMode;
  anchor: "TOP" | "CENTER" | "BOTTOM"; padding: number;
  contentInsets?: {top:number;right:number;bottom:number;left:number}; visible: boolean; autoFit: boolean;
  preferredLines: number | "auto"; maxLines: number | "auto"; style: RegionStyle;
  columns?: number; gutter?: number | "auto"; sentenceFit?: boolean; endSpace?: number; preserveTypography?: boolean; preservedGutter?: number; captionTypographyOrigin?: RegionStyle;
  orientation?: "vertical" | "horizontal" | "grid"; count?: number; gap?: number;
  bulletStyle?: "disc" | "square" | "diamond" | "dash" | "number" | "none"; borderColor?: string; borderWidth?: number;
  divider?: boolean; dividerColor?: string; dividerWidth?: number;
  cornerRadius?: number;
};
export type ArticleRegions = {
  bylineExplicit?: boolean;
  newspaperStyleVersion?: 1;
  semanticIndependent?: boolean;
  version: 1; referenceWidth: number; autoStack: boolean; pushBody: boolean;
  regions: Partial<Record<RegionKind, SemanticRegion>>;
  defaults?: Partial<Record<RegionKind, SemanticRegion>>; referenceImage?: ArticleBoxModel;
};
export type RegionIssue = { kind: "overlap" | "overflow" | "bounds"; region: RegionKind; other?: RegionKind; depth: number; message: string };
export function regionStyle(style?: ArticleTextStyle): RegionStyle {
  return { fontFamily: style?.fontFamily ?? "Arial", fontSize: style?.fontSize ?? 10,
    fontWeight:Number(style?.fontStyle?.match(/[1-9]00/)?.[0]??(/bold/.test(style?.fontStyle??"")?700:400)),
    bold: /bold|[6-9]00/.test(style?.fontStyle ?? ""), italic: /italic/.test(style?.fontStyle ?? ""), underline: style?.textDecoration === "underline",
    lineSpacing: style?.lineHeight ?? 1.2, letterSpacing: style?.letterSpacing ?? 0, wordSpacing: style?.wordSpacing ?? "auto", textWidth: 100,
    alignment: style?.align ?? "left", textColor: style?.fill ?? "#111111", textOpacity: (style?.opacity ?? 1) * 100,
    backgroundColor: style?.backgroundColor ?? "none", backgroundOpacity: 100 };
}
export function createRegion(bounds: ArticleBoxModel, style?: ArticleTextStyle): SemanticRegion {
  return { ...bounds, xMode: "AUTO", yMode: "AUTO", widthMode: "AUTO", heightMode: "AUTO", anchor: "TOP", padding: 0,
    visible: true, autoFit: true, preferredLines: "auto", maxLines: "auto", style: regionStyle(style) };
}
/** Lazy compatibility projection: selection alone never mutates a saved document. */
export function deriveTextRegion(block:ArticleLayoutTextBlock):SemanticRegion {
 const frame=block.frameBounds??block.containerBounds;
 const r=createRegion(frame??regionBlockBounds(block),block.style);
 const style=block.containerStyle;
 if(style&&frame){
  r.padding=Math.min(style.framePaddingTop,style.framePaddingRight,style.framePaddingBottom,style.framePaddingLeft);
  r.contentInsets={top:style.framePaddingTop,right:style.framePaddingRight,bottom:style.framePaddingBottom,left:style.framePaddingLeft};
  r.style={...r.style,backgroundColor:style.containerBackgroundColor==="transparent"?"none":style.containerBackgroundColor,backgroundOpacity:(style.containerOpacity??1)*100};
 }
 r.xMode=r.yMode=r.widthMode=r.heightMode="MANUAL";r.autoFit=false;
 return r;
}
export function deriveRegions(layout: ArticleLayout, width: number): ArticleRegions {
  const regions: ArticleRegions["regions"] = {};
  for (const key of ["headline", "subheadline", "byline"] as const) {
    const b = layout[key]; regions[key] = deriveTextRegion(b);
    if(b.containerStyle&&b.containerStyle.containerBackgroundColor!=="transparent")Object.assign(regions[key]!.style,{backgroundColor:b.containerStyle.containerBackgroundColor,backgroundOpacity:(b.containerStyle.containerOpacity??1)*100});
    regions[key]!.visible = Boolean(b.text);
  }
  const b = layout.body;
  regions.body = { ...createRegion({x:b.x,y:b.y,width:b.width,height:b.height},b.columns[0]?.lines[0]?.style), columns: Math.max(1,new Set(b.columns.map(c=>c.columnIndex)).size), gutter:"auto",sentenceFit:true,endSpace:2 };
  if(layout.body.fill)regions.body.style.backgroundColor=layout.body.fill;
  if (layout.caption) for (const [key, block] of [["caption",layout.caption.textBlock],["photoCredit",layout.caption.creditBlock],["source",layout.caption.sourceBlock]] as const) if(block) regions[key]=deriveTextRegion(block);
  for(const key of ["kicker","strap"] as const) if(layout[key]) {
   const label=layout[key]!,r=deriveTextRegion(label.textBlock);
   regions[key]={...r,x:label.x,y:label.y,width:label.width,height:label.height,contentInsets:{top:Math.max(0,(label.textBlock.layoutBounds?.y??label.textBlock.y)-label.y),left:Math.max(0,(label.textBlock.layoutBounds?.x??label.textBlock.x)-label.x),bottom:Math.max(0,label.y+label.height-(label.textBlock.y+label.textBlock.height)),right:Math.max(0,label.x+label.width-(label.textBlock.x+label.textBlock.width))},style:{...r.style,backgroundColor:label.fill&&label.fill!=="transparent"?label.fill:r.style.backgroundColor}};
  }
  if(layout.factBox){const b=layout.factBox;regions.bulletin={...createRegion(b,b.bullets[0]?.style),padding:b.padding,borderWidth:b.strokeWidth,borderColor:b.stroke,cornerRadius:b.borderRadius??0,count:Math.max(1,Math.min(4,b.bullets.length)),style:{...regionStyle(b.bullets[0]?.style),backgroundColor:b.fill==="transparent"?"none":b.fill,backgroundOpacity:(b.fillOpacity??1)*100}};}
  return {version:1,referenceWidth:width,autoStack:false,pushBody:false,regions,defaults:structuredClone(regions),referenceImage:layout.image?{x:layout.image.x,y:layout.image.y,width:layout.image.width,height:layout.image.height}:undefined};
}
export function resolveRegions(model: ArticleRegions, width: number): ArticleRegions {
  const scale=width/Math.max(1,model.referenceWidth);
  return {...model,referenceWidth:width,defaults:model.defaults?Object.fromEntries(Object.entries(model.defaults).map(([key,r])=>[key,{...r,x:r.x*scale,width:r.width*scale}])):undefined,referenceImage:model.referenceImage?{...model.referenceImage,x:model.referenceImage.x*scale,width:model.referenceImage.width*scale}:undefined,regions:Object.fromEntries(Object.entries(model.regions).map(([key,r])=>[key,{...r,x:key==="headline"||key==="body"||r.xMode==="AUTO"?r.x*scale:r.x,width:key==="headline"||key==="body"||r.widthMode==="AUTO"?r.width*scale:r.width}]))};
}
/** Resolve the linked vertical stack in print points, before composition or
 * persistence. Only positions propagate: each child's height remains its own.
 * A byline inside the first body column remains a native flow exclusion. */
/** Follow a changed semantic header without changing independently authored heights. */
export function followRegionHeight(model:ArticleRegions,previous:ArticleRegions,key:RegionKind):ArticleRegions {
 const old=previous.regions[key],next=model.regions[key];if(!old?.visible||!next?.visible)return model;
 const delta=next.y+next.height-old.y-old.height;if(Math.abs(delta)<.01)return model;
 let regions={...model.regions},referenceImage=model.referenceImage;
 for(const [kind,r]of Object.entries(regions)){
  if(kind===key||!r.visible||r.y<old.y+old.height-.01||r.x>=old.x+old.width||r.x+r.width<=old.x)continue;
  regions={...regions,[kind]:{...r,y:r.y+delta,...(kind==="body"?{height:Math.max(1,r.height-delta)}:{})}};
 }
 if(referenceImage&&referenceImage.y>=old.y+old.height-.01&&referenceImage.x<old.x+old.width&&referenceImage.x+referenceImage.width>old.x)referenceImage={...referenceImage,y:referenceImage.y+delta};
 return {...model,regions,referenceImage};
}
export function linkHeadlineBody(model:ArticleRegions, previous:ArticleRegions=model):ArticleRegions {
  if(model.semanticIndependent){
    if(previous===model)return model;
    for(const key of ["headline","subheadline"] as const)model=followRegionHeight(model,previous,key);
    return model;
  }
  const regions={...model.regions},old=previous.regions,defaults=model.defaults??old;
  const bottom=(r:SemanticRegion|undefined)=>r?.visible?r.y+r.height:0;
  const gap=(a:SemanticRegion|undefined,b:SemanticRegion|undefined)=>a&&b?Math.max(1,b.y-a.y-a.height):1;
  const headline=regions.headline,sub=regions.subheadline;
  if(headline?.visible&&sub?.visible){
    const delta=bottom(headline)-bottom(old.headline);
    regions.subheadline={...sub,y:Math.max(sub.yMode==="AUTO"?0:sub.y+delta,bottom(headline)+gap(defaults.headline,defaults.subheadline))};
  }
  const upper=(r:ArticleRegions["regions"])=>Math.max(bottom(r.headline),bottom(r.subheadline));
  const body=regions.body;
  if(body){
    let end=upper(regions),priorEnd=upper(old),defaultEnd=upper(defaults);
    // Only a byline deliberately placed above the body belongs to the stack.
    if(old.byline?.visible&&old.body&&bottom(old.byline)<=old.body.y+.01){end=Math.max(end,bottom(regions.byline));priorEnd=Math.max(priorEnd,bottom(old.byline));defaultEnd=Math.max(defaultEnd,bottom(defaults.byline));}
    const space=Math.max(1,(defaults.body?.y??defaultEnd+1)-defaultEnd);
    const y=Math.max(body.yMode==="AUTO"?0:body.y+end-priorEnd,end+space);
    regions.body={...body,y};
    const byline=regions.byline;
    if(byline?.yMode==="AUTO"&&old.body&&!(old.byline&&bottom(old.byline)<=old.body.y+.01))regions.byline={...byline,y:byline.y+y-old.body.y};
    const bulletin=regions.bulletin;
    if(bulletin?.yMode==="AUTO"&&old.body)regions.bulletin={...bulletin,y:bulletin.y+y-old.body.y};
  }
  return {...model,regions};
}
/** Logical owner bounds are the union of its visible semantic children. */
export function semanticBounds(model:ArticleRegions):ArticleBoxModel {
  const all=Object.values(model.regions).filter(r=>r.visible),x=Math.min(0,...all.map(r=>r.x)),y=Math.min(0,...all.map(r=>r.y));
  return {x,y,width:Math.max(0,...all.map(r=>r.x+r.width))-x,height:Math.max(0,...all.map(r=>r.y+r.height))-y};
}
/** Automatic photo labels follow their owner. A manually moved label stays put. */
export function attachRegionsToImage(model:ArticleRegions,image:ArticleBoxModel|null|undefined,byline?:ArticleBoxModel,labels?:Partial<Record<"caption"|"photoCredit"|"source",ArticleBoxModel>>):ArticleRegions {
 const prior=model.referenceImage;if(!prior&&!image)return model;
 const regions={...model.regions},defaults=model.defaults?{...model.defaults}:undefined;
 const dx=image&&prior?image.x-prior.x:0,dy=image&&prior?image.y+image.height-prior.y-prior.height:0;
 if(image&&prior&&Math.abs(dx)<.001&&Math.abs(dy)<.001&&Math.abs(image.width-prior.width)<.001)return model;
 for(const key of ["caption","photoCredit","source"] as const){const r=regions[key],b=labels?.[key];if(r&&image){regions[key]={...r,x:r.xMode==="AUTO"?b?.x??r.x+dx:r.x,y:r.yMode==="AUTO"?b?.y??r.y+dy:r.y,width:r.widthMode==="AUTO"?b?.width??Math.max(1,r.width+image.width-(prior?.width??image.width)):r.width,height:r.heightMode==="AUTO"?b?.height??r.height:r.height};if(defaults?.[key]&&b)defaults[key]={...defaults[key]!,x:b.x,y:b.y,width:b.width,height:b.height};}}
 const r=regions.byline;if(r&&byline&&r.yMode==="AUTO")regions.byline={...r,y:byline.y,x:r.xMode==="AUTO"?byline.x:r.x};
 if(defaults?.byline&&byline)defaults.byline={...defaults.byline,...byline};
 return {...model,regions,defaults,referenceImage:image?{x:image.x,y:image.y,width:image.width,height:image.height}:undefined};
}
export function editRegion(model: ArticleRegions, kind: RegionKind, patch: Partial<SemanticRegion>): ArticleRegions {
  const old=model.regions[kind]; if(!old) return model;
  const region={...old,...patch,...(patch.padding!==undefined?{contentInsets:undefined}:{}),style:patch.style?{...old.style,...patch.style}:old.style};
  for(const key of ["x","y","width","height"] as const) if(patch[key]!==undefined) region[`${key}Mode`]="MANUAL";
  if(patch.height!==undefined && patch.y===undefined){region.y=old.y+(old.height-region.height)*(old.anchor==="BOTTOM"?1:old.anchor==="CENTER"?.5:0);if(old.anchor!=="TOP")region.yMode="MANUAL";}
  const regions={...model.regions,[kind]:region};
  if(!model.semanticIndependent&&(kind==="headline"||kind==="body")){
    const other=kind==="headline"?"body":"headline",sibling=regions[other];
    if(sibling&&(patch.x!==undefined||patch.width!==undefined))regions[other]={...sibling,x:sibling.x+region.x-old.x,width:Math.max(1,sibling.width+region.width-old.width)};
  }
  return linkHeadlineBody({...model,regions},model);
}
export function regionIssues(model: ArticleRegions, article: ArticleBoxModel): RegionIssue[] {
  const issues:RegionIssue[]=[], entries=Object.entries(model.regions).filter(([,r])=>r.visible) as [RegionKind,SemanticRegion][];
  for(const [key,r] of entries) if(r.x<0||r.y<0||r.x+r.width>article.width+.5||r.y+r.height>article.height+.5) issues.push({kind:"bounds",region:key,depth:0,message:`${key} extends outside its Article Frame.`});
  for(let i=0;i<entries.length;i++) for(const [other,b] of entries.slice(i+1)) {
    const [key,a]=entries[i],dx=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x),dy=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
    // Byline/caption deliberately occupy exclusions within the body flow.
    if((key==="body"&&["byline","caption","photoCredit","source","bulletin"].includes(other))||(other==="body"&&["byline","caption","photoCredit","source","bulletin"].includes(key)))continue;
    if(dx>.5&&dy>.5) issues.push({kind:"overlap",region:key,other,depth:dy,message:`${key} overlaps ${other} by ${(dy*25.4/72).toFixed(1)} mm.`});
  }
  return issues;
}
export function validateRegions(value: ArticleRegions) {
  if(value.bylineExplicit!==undefined&&typeof value.bylineExplicit!=="boolean")throw Error("Invalid semantic byline ownership.");
  if(value.semanticIndependent!==undefined&&typeof value.semanticIndependent!=="boolean")throw Error("Invalid semantic region independence.");
  if(value.newspaperStyleVersion!==undefined&&value.newspaperStyleVersion!==1)throw Error("Unsupported newspaper styling version.");
  if(!value||value.version!==1||!Number.isFinite(value.referenceWidth)||value.referenceWidth<=0||typeof value.autoStack!=="boolean"||typeof value.pushBody!=="boolean"||!value.regions||Array.isArray(value.regions))throw Error("Invalid article regions.");
  if(value.referenceImage&&![value.referenceImage.x,value.referenceImage.y,value.referenceImage.width,value.referenceImage.height].every(Number.isFinite))throw Error("Invalid photo reference geometry.");
  for(const [key,r] of [...Object.entries(value.regions),...Object.entries(value.defaults??{})]) {
    if(!regionKinds.includes(key as RegionKind)||!r||![r.x,r.y,r.width,r.height,r.padding].every(Number.isFinite)||r.width<=0||r.height<=0||r.padding<0||r.padding>Math.min(r.width,r.height)/2||Math.max(Math.abs(r.x),Math.abs(r.y),r.width,r.height)>10000)throw Error("Invalid region geometry.");
    if(![r.xMode,r.yMode,r.widthMode,r.heightMode].every(m=>["AUTO","MANUAL"].includes(m))||!["TOP","CENTER","BOTTOM"].includes(r.anchor))throw Error("Invalid region modes.");
    if(![r.preferredLines,r.maxLines].every((n,i)=>n==="auto"||(Number.isInteger(n)&&n>=1&&n<=(i===0?4:6))))throw Error("Invalid region line limits.");
    if(r.captionTypographyOrigin!==undefined){if(r.preserveTypography!==true)throw Error("Invalid caption typography origin.");validateRegions({version:1,referenceWidth:value.referenceWidth,autoStack:false,pushBody:false,regions:{[key]:{...r,style:r.captionTypographyOrigin,captionTypographyOrigin:undefined,preserveTypography:undefined,preservedGutter:undefined}},defaults:value.defaults});}
    if(r.preservedGutter!==undefined&&(r.preserveTypography!==true||!Number.isFinite(r.preservedGutter)||r.preservedGutter<0||r.preservedGutter>100))throw Error("Invalid preserved body gutter.");
    if(r.preserveTypography!==undefined&&typeof r.preserveTypography!=="boolean")throw Error("Invalid body typography preservation.");
    if(![r.visible,r.autoFit].every(v=>typeof v==="boolean"))throw Error("Invalid region visibility or fitting.");
    if(r.orientation!==undefined&&!["vertical","horizontal","grid"].includes(r.orientation))throw Error("Invalid bulletin orientation.");
    if(r.bulletStyle!==undefined&&!["disc","square","diamond","dash","number","none"].includes(r.bulletStyle))throw Error("Invalid bullet style.");
    for(const c of [r.borderColor,r.dividerColor])if(c!==undefined&&!/^#[0-9a-f]{6}$/i.test(c))throw Error("Invalid bulletin colour.");
    const s=r.style;
    if(s?.fontWeight!==undefined&&(!Number.isInteger(s.fontWeight)||s.fontWeight<100||s.fontWeight>900))throw Error("Invalid region font weight.");
    const inheritedSpacing=(s?.letterSpacing===value.defaults?.[key as RegionKind]?.style.letterSpacing||key==="body"&&r.preserveTypography===true)&&Math.abs(s.letterSpacing)<=10;
    const inheritedSmallType=s?.fontSize===value.defaults?.[key as RegionKind]?.style.fontSize&&s.fontSize>=3;
    if(!s||typeof s.fontFamily!=="string"||s.fontFamily.length>160||!Number.isFinite(s.fontSize)||(!inheritedSmallType&&s.fontSize<6)||s.fontSize>144||!Number.isFinite(s.lineSpacing)||s.lineSpacing<.9||s.lineSpacing>3||!Number.isFinite(s.textWidth)||s.textWidth<(key==="body"?96:85)||s.textWidth>(key==="body"?104:115)||!Number.isFinite(s.letterSpacing)||(!inheritedSpacing&&Math.abs(s.letterSpacing)>2)||!(s.wordSpacing==="auto"||(Number.isFinite(s.wordSpacing)&&s.wordSpacing>=0&&s.wordSpacing<=5)))throw Error("Unsafe region typography.");
    if(!/^#[0-9a-f]{6}$/i.test(s.textColor)||!(s.backgroundColor==="none"||/^#[0-9a-f]{6}$/i.test(s.backgroundColor))||![s.textOpacity,s.backgroundOpacity].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||!["left","center","right","justify"].includes(s.alignment))throw Error("Invalid region colour or alignment.");
    if(r.contentInsets&&Object.values(r.contentInsets).some(n=>!Number.isFinite(n)||n<0||n>1000))throw Error("Invalid imported content insets.");
    if(r.columns!==undefined&&(!Number.isInteger(r.columns)||r.columns<1||r.columns>8))throw Error("Invalid body columns.");
    if(r.cornerRadius!==undefined&&(!Number.isFinite(r.cornerRadius)||r.cornerRadius<0||r.cornerRadius>300))throw Error("Invalid region corner radius.");
    if(r.count!==undefined&&(!Number.isInteger(r.count)||r.count<1||r.count>4))throw Error("Invalid bulletin count.");
    for(const n of [r.gutter,r.gap,r.endSpace,r.borderWidth,r.dividerWidth]) if(n!==undefined&&n!=="auto"&&(!Number.isFinite(n)||n<0||n>100))throw Error("Invalid region spacing.");
  }
}
/** Keep the established Properties controls authoritative for the same fields. */
export function articleForProperties(article:SandboxArticle):SandboxArticle {
 if(!article.regions)return article;
 const regions=article.regions.regions,next={...article,typography:{...article.typography},appearance:{...article.appearance}};
 if(typeof regions.headline?.maxLines==="number")next.headlineMaxLines=regions.headline.maxLines;
 for(const key of ["headline","subheadline","byline","caption"] as const)if(regions[key])next[key]=regions[key]!.visible;
 const body=regions.body;if(body){next.columns=body.columns??article.columns;next.gutter=body.gutter??article.gutter;next.endSpace=body.endSpace??article.endSpace;next.appearance.bodyAlignment=body.style.alignment;}
 for(const key of ["headline","subheadline","body"] as const)if(regions[key]){Object.assign(next.typography,{[`${key}FontSize`]:regions[key]!.style.fontSize,[`${key}LineHeight`]:regions[key]!.style.lineSpacing});}
 for(const [kind,key,field] of [["headline","headlineColor","textColor"],["headline","headlineBackgroundColor","backgroundColor"],["subheadline","subheadlineBackgroundColor","backgroundColor"],["body","bodyBackgroundColor","backgroundColor"],["byline","bylineFontSize","fontSize"],["caption","captionFontSize","fontSize"]] as const){const value=regions[kind]?.style[field];if(value!==undefined)Object.assign(next.appearance,{[key]:value==="none"?undefined:value});}
 return next;
}
export function syncArticleRegionControls(article:SandboxArticle,patch:Partial<SandboxArticle>):SandboxArticle {
 const next={...article,...patch,...(patch.appearance?{appearance:{...article.appearance,...patch.appearance}}:{})};if(!article.regions)return next;
 const model=structuredClone(article.regions),r=model.regions;
 for(const key of ["headline","subheadline","byline","caption"] as const)if(patch[key]!==undefined&&r[key])r[key]!.visible=patch[key]!;
 if(r.body){if(patch.columns!==undefined)r.body.columns=patch.columns;if(patch.gutter!==undefined)r.body.gutter=patch.gutter;if(patch.endSpace!==undefined)r.body.endSpace=patch.endSpace==="auto"?2:patch.endSpace;}
 if(r.headline&&patch.headlineMaxLines!==undefined)r.headline.maxLines=patch.headlineMaxLines;
 for(const key of ["headline","subheadline","body"] as const){const region=r[key];if(!region)continue;const fontKey=`${key}FontSize` as keyof SandboxArticle["typography"],lineKey=`${key}LineHeight` as keyof SandboxArticle["typography"];
   const size=patch.typography?.[fontKey],spacing=patch.typography?.[lineKey];if(patch.typography&&Object.hasOwn(patch.typography,fontKey))region.style.fontSize=typeof size==="number"?size:model.defaults?.[key]?.style.fontSize??region.style.fontSize;if(patch.typography&&Object.hasOwn(patch.typography,lineKey))region.style.lineSpacing=typeof spacing==="number"?spacing:model.defaults?.[key]?.style.lineSpacing??region.style.lineSpacing;
 }
 const appearance=patch.appearance;
 if(appearance){for(const [kind,key,field] of [["headline","headlineColor","textColor"],["headline","headlineBackgroundColor","backgroundColor"],["subheadline","subheadlineBackgroundColor","backgroundColor"],["body","bodyBackgroundColor","backgroundColor"],["body","bodyAlignment","alignment"],["byline","bylineFontSize","fontSize"],["caption","captionFontSize","fontSize"]] as const){if(r[kind]&&Object.hasOwn(appearance,key))Object.assign(r[kind]!.style,{[field]:appearance[key]??(field==="backgroundColor"?"none":model.defaults?.[kind]?.style[field]??r[kind]!.style[field])});}}
 // Keep the native import baseline stable. Region controls edit only their
 // semantic owner; changing a header must not re-import and move the photo/body.
 next.typography={...article.typography,...patch.typography};
 for(const key of ["headline","subheadline","body"] as const)if(r[key])for(const field of [`${key}FontSize`,`${key}LineHeight`] as (keyof SandboxArticle["typography"])[]){if(Object.hasOwn(article.typography,field))Object.assign(next.typography,{[field]:article.typography[field]});else delete next.typography[field];}
 next.appearance=Object.hasOwn(patch.appearance??{},"backgroundColor")?{...article.appearance,backgroundColor:patch.appearance!.backgroundColor}:article.appearance;
 for(const key of ["headline","subheadline","byline","caption"] as const)if(r[key])next[key]=article[key];
 if(r.body){next.columns=article.columns;next.gutter=article.gutter;next.endSpace=article.endSpace;}
 if(r.headline)next.headlineMaxLines=article.headlineMaxLines;
 return {...next,regions:model};
}
