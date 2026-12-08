import {isNewsLink,newsLinkChildren,validateNewsLink} from "./newsLink";
import { validateSemanticChild } from "./semanticChildren";
import { validateSandboxShape } from "./shapeGeometry";
import { validateDivisionLines } from "./divisionLines";
import { validateSandboxHeader } from "./publisherHeader";
import { validateRegions,regionKinds,type RegionKind } from "./regions";
import { contentBounds, contains, geometry, overlaps, pt, resolveAuto } from "./model";
import type { SandboxDocument, ValidationIssue, ValidationReport } from "./types";
import { sandboxColor } from "./appearance";
import {validateTextBoxNews} from "./textBoxModel";
import {validatePhotoText} from "./photoText";

/** Validate untrusted JSON before using its typed shape. Never accepts canvas state as runtime. */
export function parseSandboxDocument(input: unknown): SandboxDocument {
  if (!input || typeof input !== "object") throw new Error("Layout document is missing.");
  const d = input as SandboxDocument;
  if (d.kind !== "LAYOUT_DRAFT" || d.schemaVersion !== 1) throw new Error("Unsupported layout document version.");
  if (typeof d.id !== "string" || typeof d.name !== "string" || !d.name.trim() || d.name.length>160 || !["front","inside","editorial"].includes(d.pageKind)) throw new Error("Invalid layout identity.");
  if (!d.pageMaster || !["width","height","headerHeight","footerHeight","contentX","contentY","contentWidth","contentHeight","columns","gutter"].every(k=>Number.isFinite((d.pageMaster as unknown as Record<string, number>)[k]))) throw new Error("Invalid page master.");
  if (!Array.isArray(d.elements) || d.elements.length>300 || !Array.isArray(d.guides) || d.guides.length>100 || !d.assets || typeof d.assets !== "object") throw new Error("Invalid layout elements or assets.");
  validateSandboxHeader(d);
  const ids = new Set<string>();
  for (const e of d.elements) {
    if (!e || typeof e.id !== "string" || ids.has(e.id) || typeof e.name !== "string" || !["article","image","artwork","exclusion","rule","panel","text"].includes(e.kind)) throw new Error("Unknown or duplicate layout element.");
    ids.add(e.id);
    validateDivisionLines(e);
    validateSemanticChild(e);validateNewsLink(e);validateSandboxShape(e.shape);
    if (!e.bounds || !["x","y","width","height"].every(k=>Number.isFinite(e.bounds[k as keyof typeof e.bounds]))) throw new Error(`${e.name}: invalid geometry.`);
    if (!e.style || !Number.isFinite(e.style.borderWidth) || !Number.isFinite(e.style.radius) || !Number.isFinite(e.zIndex)) throw new Error(`${e.name}: invalid style.`);
    for (const color of [e.style.fill,e.style.border,e.style.gradient].filter(Boolean)) if (!/^#[0-9a-f]{3,8}$/i.test(color!)) throw new Error(`${e.name}: invalid colour.`);
    if(e.kind==="text") {
      if(!e.text||typeof e.text.copy!=="string"||e.text.copy.length>50000)throw Error("Invalid text box copy.");
      const role=e.semantic&&regionKinds.includes(e.semantic.role as RegionKind)?e.semantic.role as RegionKind:"strap";
      const inherited=e.semantic&&e.ownerArticleId?d.elements.find(p=>p.id===e.ownerArticleId)?.article?.regions?.defaults?.[role]:undefined;
      validateRegions({version:1,referenceWidth:e.bounds.width,autoStack:false,pushBody:false,regions:{[role]:e.text.region},...(inherited?{defaults:{[role]:inherited}}:{})});
      validateTextBoxNews(e);
    }
    if (e.kind === "article") {
      const a = e.article;
      if(a?.regions) validateRegions(a.regions);
      if(a?.border!==undefined&&typeof a.border!=="boolean")throw new Error(`${e.name}: invalid article border.`);
      if (!a || !Number.isInteger(a.columns) || a.columns<1 || a.columns>8 || !Number.isFinite(a.readingOrder) || !Number.isInteger(a.headlineMaxLines) || a.headlineMaxLines<1 || a.headlineMaxLines>6) throw new Error(`${e.name}: invalid article settings.`);
      for(const v of [a.gutter,a.padding,a.endSpace,a.insetClearance]) if(v!=="auto"&&(!Number.isFinite(v)||v<0||v>pt(100))) throw new Error(`${e.name}: invalid spacing.`);
      if(!["hero","lead","major","standard","secondary","brief","sidebar","information","feature","inset"].includes(a.role)||!["required","preferred","optional","none"].includes(a.imagePreference)) throw new Error(`${e.name}: invalid article role.`);
      if(!a.typography||typeof a.typography!=="object") throw new Error(`${e.name}: invalid typography.`);
      if(a.appearance && (typeof a.appearance!=="object" || Array.isArray(a.appearance) || Object.keys(a.appearance).some(k=>!["backgroundColor","headlineColor","headlineBackgroundColor","subheadlineBackgroundColor","bodyBackgroundColor","bylineFontSize","captionFontSize","bodyAlignment"].includes(k)) || [a.appearance.backgroundColor,a.appearance.headlineColor,a.appearance.headlineBackgroundColor,a.appearance.subheadlineBackgroundColor,a.appearance.bodyBackgroundColor].some(v=>v!==undefined&&!sandboxColor(v)) || (a.appearance.bodyAlignment!==undefined&&!["justify","left","center","right"].includes(a.appearance.bodyAlignment)))) throw new Error(`${e.name}: invalid article appearance.`);
      for(const v of [a.appearance?.bylineFontSize,a.appearance?.captionFontSize]) if(v!==undefined&&(!Number.isFinite(v)||v<6||v>24)) throw new Error(`${e.name}: invalid credit/caption size.`);
      for(const [key,value] of Object.entries(a.typography)) if(!["headlineFontSize","subheadlineFontSize","bodyFontSize","headlineLineHeight","subheadlineLineHeight","bodyLineHeight","headlineWeight","autoFitHeadline","autoBalanceHeadline"].includes(key)||(typeof value==="number"&&(!Number.isFinite(value)||value<=0||value>200))) throw new Error(`${e.name}: unsupported typography setting.`);
    }
    if(e.kind==="image") {
      const i=e.image;
      if(!i||typeof i.ownerArticleId!=="string"||!["story","portrait"].includes(i.purpose)||!["newspaper","above-below","rectangular","none"].includes(i.wrap)||!i.clearance) throw new Error(`${e.name}: invalid image relationship.`);
      validatePhotoText(i.textOverlays);
      for(const v of [i.captionGap,...Object.values(i.clearance)]) if(v!=="auto"&&(!Number.isFinite(v)||v<0||v>pt(100))) throw new Error(`${e.name}: invalid image clearance.`);
    }
  }
  for(const a of Object.values(d.assets)) if(!a || !["image/png","image/jpeg"].includes(a.mimeType) || typeof a.dataUrl!=="string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(a.dataUrl) || a.dataUrl.length>4_000_000) throw new Error("Artwork must contain portable PNG/JPEG bytes, not temporary URLs.");
  return { ...d, elements: d.elements.map(e => {const copy={ ...e, bounds: geometry(e.bounds) };if(copy.article)delete copy.ownerArticleId;return copy;}) };
}
export function validateLayout(input: unknown): ValidationReport {
  const issues: ValidationIssue[]=[];
  let d:SandboxDocument;
  try { d=parseSandboxDocument(input); } catch(e) { return {valid:false,issues:[{severity:"error",code:"schema",message:(e as Error).message}]}; }
  const add=(elementId:string|undefined,code:string,message:string,severity:ValidationIssue["severity"]="error")=>issues.push({elementId,code,message,severity});
  const m=d.pageMaster, area=contentBounds(d), articles=d.elements.filter(e=>e.kind==="article"&&!e.hidden), byId=new Map(d.elements.map(e=>[e.id,e]));
  if(m.width<4||m.width>60||m.height<4||m.height>80||m.columns<1||m.columns>8||!Number.isInteger(m.columns)||m.gutter<0||m.contentWidth<=0||m.contentHeight<=0||m.headerHeight<0||m.footerHeight<0||!contains({x:0,y:0,width:m.width*72,height:m.height*72},area)||area.y<m.headerHeight*72-.1||area.y+area.height>(m.height-m.footerHeight)*72+.1) add(undefined,"page","Page content must fit between its reserved header and footer.");
  if(area.width-(m.columns-1)*m.gutter*72<=0) add(undefined,"page-gutter","The page gutter leaves no column width.");
  if(!articles.length&&!d.elements.some(e=>e.text&&!e.hidden)) add(undefined,"empty","Add at least one article frame or text box.");
  for(const e of d.elements) {
    const b=e.bounds;
    // Hidden elements are retained in the draft but never enter print runtime.
    if(e.hidden) continue;
    if(isNewsLink(e)&&!newsLinkChildren(d,e.id).some(c=>c.semantic?.role!=="exclusion"))add(e.id,"news-link-empty","Link Khabar has no linked story fields.","warning");
    if(b.width<=0||b.height<=0) add(e.id,"dimensions",`${e.name}: width and height must be positive.`);
    if(!contains({x:0,y:0,width:m.width*72,height:m.height*72},b)) add(e.id,"page-bounds",`${e.name}: outside the page.`);
    if(e.assetId&&!d.assets[e.assetId]) add(e.id,"asset",`${e.name}: artwork is missing.`);
    if(e.kind==="artwork"&&!e.assetId) add(e.id,"asset",`${e.name}: upload artwork before saving a usable layout.`);
    if(e.text&&!e.semantic&&d.elements.some(photo=>photo.image&&!photo.hidden&&overlaps(photo.bounds,b)))add(e.id,"text-photo","Text box overlaps a photograph. Move it into the text area.");
    if(e.text&&!contains(area,b))add(e.id,"text-content-bounds",`${e.name}: keep the text box below the header and inside the printable area.`);
    if(e.article&&!isNewsLink(e)) {
      const a=e.article, padding=resolveAuto(a.padding,pt(1.5)), gutter=resolveAuto(a.gutter,m.gutter*72);
      const cw=(b.width-padding*2-(a.columns-1)*gutter)/a.columns;
      if(!contains(area,b)) add(e.id,"content-bounds",`${e.name}: outside the printable article area.`);
      if(cw<pt(15)) add(e.id,"column-width",`${e.name}: body width is too small for ${a.columns} columns and this gutter.`);
      if(b.height-padding*2<pt(20)) add(e.id,"body-height",`${e.name}: no usable body height.`);
      const stacked=d.elements.filter(child=>!child.hidden&&child.article?.parentArticleId===e.id&&child.article.insetMode==="stack");
      if(stacked.length){
        const bottom=Math.min(...stacked.map(child=>child.bounds.y))-resolveAuto(a.insetClearance,pt(2));
        if(bottom-b.y-padding*2<pt(20))add(e.id,"stacked-body",`${e.name}: the stacked inset leaves no usable parent body.`);
        if(d.elements.some(image=>!image.hidden&&image.image?.ownerArticleId===e.id&&image.bounds.y+image.bounds.height>bottom))add(e.id,"stacked-photo",`${e.name}: its photograph crosses the stacked inset boundary.`);
      }
      const visited=new Set([e.id]); let parent=a.parentArticleId;
      while(parent) { if(visited.has(parent)) {add(e.id,"cycle",`${e.name}: circular inset ownership.`);break;} visited.add(parent); const p=byId.get(parent); if(!p?.article||p.hidden) {add(e.id,"parent",`${e.name}: parent article is missing.`);break;} parent=p.article.parentArticleId; }
      if(a.parentArticleId) {const p=byId.get(a.parentArticleId); if(p&&!contains(p.bounds,b)) add(e.id,"inset-bounds",`${e.name}: inset must fit inside its parent.`);}
      if(a.imagePreference==="required"&&!d.elements.some(i=>i.image?.ownerArticleId===e.id&&!i.hidden)) add(e.id,"required-image",`${e.name}: add a story image frame or change the image preference.`);
    }
    const owner=e.image?.ownerArticleId??e.ownerArticleId;
    if(owner) {const p=byId.get(owner); if(!p?.article||p.hidden) add(e.id,"owner",`${e.name}: owning article is missing.`); else if(!contains(p.bounds,b)) add(e.id,"owner-bounds",isNewsLink(p)?`${e.name}: outside its Link Khabar boundary; still linked. Refresh or unlink if needed.`:`${e.name}: must fit inside its article.`,isNewsLink(p)?"warning":"error");}
    if(e.semantic&&!owner)add(e.id,"semantic-owner",`${e.name}: place inside one Article Frame or choose its owner.`,"warning");
    if(e.semantic&&owner&&["headline","subheadline","byline","body","caption"].includes(e.semantic.role)&&d.elements.filter(c=>!c.hidden&&c.semantic?.role===e.semantic!.role&&(c.image?.ownerArticleId||c.ownerArticleId)===owner).length>1)add(e.id,"semantic-role",`${e.name}: more than one ${e.semantic.role} field belongs to this article. Keep one primary field.`,"warning");
    if(e.image) {
      if(e.image.purpose==="portrait") add(e.id,"unsupported","Portrait author binding is not supported in the first runtime adapter.");
      const peers=d.elements.filter(i=>i.image?.ownerArticleId===e.image!.ownerArticleId&&!i.hidden);
      if(e.image.ownerArticleId&&peers.length>1) add(e.id,"image-count",`${e.name}: this runtime supports one story photograph per article.`);
      if(e.image.wrap==="none") add(e.id,"no-wrap",`${e.name}: No Wrap may intentionally overlay body text; check the sample preview.`,"warning");
      const parent=byId.get(e.image.ownerArticleId);
      if(parent&&e.image.caption&&b.y+b.height+pt(5)>parent.bounds.y+parent.bounds.height) add(e.id,"caption-bounds",`${e.name}: leave room below the photo for its caption.`);
    }
  }
  const isAncestor=(a:string,b:string)=>{const seen=new Set<string>();let p=byId.get(b)?.article?.parentArticleId;while(p&&!seen.has(p)){if(p===a)return true;seen.add(p);p=byId.get(p)?.article?.parentArticleId;}return false;};
  for(let i=0;i<articles.length;i++) for(let j=i+1;j<articles.length;j++) {const a=articles[i],b=articles[j];if(!isNewsLink(a)&&!isNewsLink(b)&&overlaps(a.bounds,b.bounds)&&!isAncestor(a.id,b.id)&&!isAncestor(b.id,a.id)) add(b.id,"collision",`${b.name} overlaps unrelated ${a.name}.`);}
  return {valid:!issues.some(i=>i.severity==="error"),issues};
}
