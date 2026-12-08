import type {ArticleLayout,ArticleLayoutTextBlock,ArticleLayoutTextLine} from "@/types/editor";
import type {ArticleRegions,SemanticRegion} from "./regions";

/** A frame's paint must not participate in line layout. Keep the existing
 * line/frame geometry and attach resolved background paint independently. */
export function paintRegionBlock(block:ArticleLayoutTextBlock,r:SemanticRegion):ArticleLayoutTextBlock {
 const line=(l:ArticleLayoutTextLine):ArticleLayoutTextLine=>({...l,style:{...l.style,fill:r.style.textColor,opacity:r.style.textOpacity/100},segments:l.segments?.map(s=>({...s,style:{...s.style,...(s.role==="byline-dot"?{}:{fill:r.style.textColor}),opacity:r.style.textOpacity/100}}))});
 const bounds={x:r.x,y:r.y,width:r.width,height:r.height};
 return {...block,lineBoxes:block.lineBoxes.map(line),style:{...block.style,fill:r.style.textColor,opacity:r.style.textOpacity/100},
  ...(block.containerStyle?{containerStyle:{...block.containerStyle,containerBackgroundColor:"transparent",frameBackgroundColor:"transparent"}}:{}),
  sandboxBackground:r.visible&&r.style.backgroundColor!=="none"?{bounds,fill:r.style.backgroundColor,opacity:r.style.backgroundOpacity/100,radius:r.cornerRadius??0}:undefined};
}

/** Only remove paint properties. Dimensions, insets, border thickness, copy,
 * font metrics and every flow constraint remain part of the capacity key. */
export function regionGeometrySignature(value:unknown):string {
 const ignore=new Set(["backgroundColor","backgroundOpacity","textColor","textOpacity","headlineColor","headlineBackgroundColor","subheadlineBackgroundColor","bodyBackgroundColor","cornerRadius","borderColor","color","radius","fill","border"]);
 const strip=(v:unknown):unknown=>{
  if(Array.isArray(v))return v.map(strip);
  if(!v||typeof v!=="object")return v;
  const entries=Object.entries(v).filter(([k])=>!ignore.has(k)).map(([k,v])=>[k,strip(v)]).filter(([,v])=>v!==undefined);
  return entries.length?Object.fromEntries(entries):undefined;
 };
 return JSON.stringify(strip(value));
}

export function paintArticleRegions(layout:ArticleLayout,model:ArticleRegions,previous:ArticleRegions):ArticleLayout {
 const result={...layout};
 for(const key of ["headline","subheadline","byline"] as const){const r=model.regions[key];if(r&&JSON.stringify([r.style,r.cornerRadius])!==JSON.stringify([previous.regions[key]?.style,previous.regions[key]?.cornerRadius]))result[key]=paintRegionBlock(layout[key],r);}
 for(const key of ["kicker","strap"] as const){const r=model.regions[key],label=layout[key];if(r&&label&&JSON.stringify([r.style,r.cornerRadius])!==JSON.stringify([previous.regions[key]?.style,previous.regions[key]?.cornerRadius]))result[key]={...label,fill:"transparent",textBlock:paintRegionBlock(label.textBlock,r)};}
 if(layout.caption){result.caption={...layout.caption};for(const [key,field] of [["caption","textBlock"],["photoCredit","creditBlock"],["source","sourceBlock"]] as const){const r=model.regions[key],block=layout.caption[field];if(r&&block&&JSON.stringify([r.style,r.cornerRadius])!==JSON.stringify([previous.regions[key]?.style,previous.regions[key]?.cornerRadius]))result.caption[field]=paintRegionBlock(block,r);}}
 const body=model.regions.body,old=previous.regions.body;
 if(body&&JSON.stringify(body.style)!==JSON.stringify(old?.style))result.body={...layout.body,fill:body.style.backgroundColor==="none"?undefined:body.style.backgroundColor,fillOpacity:body.style.backgroundOpacity/100,columns:layout.body.columns.map(c=>({...c,lines:c.lines.map(l=>({...l,style:{...l.style,fill:body.style.textColor,opacity:body.style.textOpacity/100}}))}))};
 if(body&&result.body.fill)result.sandboxBodyBackground={bounds:{x:result.body.x,y:result.body.y,width:result.body.width,height:result.body.height},fill:result.body.fill,opacity:result.body.fillOpacity??1,radius:body.cornerRadius??0};
 const bulletin=model.regions.bulletin;
 if(bulletin&&layout.factBox&&JSON.stringify([bulletin.style,bulletin.cornerRadius,bulletin.borderColor])!==JSON.stringify([previous.regions.bulletin?.style,previous.regions.bulletin?.cornerRadius,previous.regions.bulletin?.borderColor]))result.factBox={...layout.factBox,fill:bulletin.style.backgroundColor==="none"?"transparent":bulletin.style.backgroundColor,fillOpacity:bulletin.style.backgroundOpacity/100,borderRadius:bulletin.cornerRadius??0,stroke:bulletin.borderColor??layout.factBox.stroke,bullets:layout.factBox.bullets.map(b=>({...b,style:{...b.style,fill:bulletin.style.textColor},lineBoxes:b.lineBoxes.map(l=>({...l,style:{...l.style,fill:bulletin.style.textColor}}))}))};
 return result;
}
