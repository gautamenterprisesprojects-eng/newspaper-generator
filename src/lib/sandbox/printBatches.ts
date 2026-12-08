import {expandSemanticPrintArticles} from "./semanticPrint";
import {PDFArray,PDFDocument,PDFRawStream,decodePDFRawStream} from "pdf-lib";
import {generatePrintPDF} from "@/engines/PrintPDFEngine/PrintPDFEngine";
import {defaultContainerStyles} from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import type {PrintPDFPage,PrintPDFImageAsset,PrintPDFResult,PrintPDFArticle} from "@/engines/PrintPDFEngine/PrintPDFTypes";
import {roles,sandboxPrintFontSources,preparePdfFontRoles,positionPdfGlyphs,validatePdfOperators} from "./pdfCompatibility";
import {captureSandboxPdfInk,alignSandboxPdfText} from "./pdfTextAlignment";

import type {ArticleBoxModel} from "@/types/editor";
export type SandboxPrintArticle=PrintPDFArticle&{sandboxClip?:ArticleBoxModel;sandboxTransparentPaper?:boolean};
type PrintGroup=PrintPDFPage&{sandboxClip?:ArticleBoxModel};
const sameClip=(a:ArticleBoxModel|undefined,b:ArticleBoxModel|undefined)=>a===b||!!a&&!!b&&a.x===b.x&&a.y===b.y&&a.width===b.width&&a.height===b.height;
export function printPageBatches(page:PrintPDFPage){
 const groups:PrintGroup[]=[];let group:PrintGroup={...page,articles:[]},sources=new Set<string>();
 for(const article of page.articles){const next=sandboxPrintFontSources([article.layout]),sandboxClip=(article as SandboxPrintArticle).sandboxClip;
  if(next.size>roles.length)throw Error("A single article uses too many distinct print fonts. Its content is retained.");
  if((new Set([...sources,...next]).size>roles.length||!sameClip(group.sandboxClip,sandboxClip)||!!(group.articles[0] as SandboxPrintArticle|undefined)?.sandboxTransparentPaper!==!!(article as SandboxPrintArticle).sandboxTransparentPaper)&&group.articles.length){groups.push(group);group={...page,articles:[]};sources=new Set();}
  if(sandboxClip)group.sandboxClip=sandboxClip;
  group.articles.push(article);next.forEach(source=>sources.add(source));
 }
 groups.push(group);return groups;
}
async function render(pages:PrintPDFPage[],images:PrintPDFImageAsset[]){
 const layouts=pages.flatMap(p=>p.articles.map(a=>a.layout)),ink=captureSandboxPdfInk(layouts),fonts=await preparePdfFontRoles(layouts);
 alignSandboxPdfText(ink,fonts);const used=new Set(pages.flatMap(p=>p.articles.flatMap(a=>a.imageAssetId?[a.imageAssetId]:[])));
 // Native article frames always paint paper behind their text. A temporary,
 // unmistakable fill+stroke marks only photo lettering's paper rectangle so
 // the Sandbox adapter can remove it without touching native engine source,
 // real text backgrounds, glyphs, photos or ordinary article rendering.
 const nativePages=pages.map(page=>({...page,articles:page.articles.map(article=>{
  if(!(article as SandboxPrintArticle).sandboxTransparentPaper)return article;
  const layout=structuredClone(article.layout);layout.containerStyles={...defaultContainerStyles,...layout.containerStyles,article:{...defaultContainerStyles.article!,...layout.containerStyles?.article,containerBackgroundColor:"#00ff01",containerBorderColor:"#00ff01",containerBorderWidth:.001}};
  return {...article,layout};
 })}));
 const result=await generatePrintPDF({pages:nativePages,fonts,images:images.filter(i=>used.has(i.id)),options:{subsetFonts:false}});
 if(pages.some(p=>p.articles.some(a=>(a as SandboxPrintArticle).sandboxTransparentPaper)))result.pdfBytes=await transparentPhotoTextPaper(result.pdfBytes,pages.map(p=>p.articles.filter(a=>(a as SandboxPrintArticle).sandboxTransparentPaper).map(a=>a.articleBox)));
 result.pdfBytes=await validatePdfOperators(await positionPdfGlyphs(result.pdfBytes,layouts,fonts));return result;
}
/** Remove only marked native paper rectangles at the expected photo-text
 * coordinates. A same-colour user fill has no marker stroke and is retained.
 * Unexpected renderer output fails closed instead of printing a green marker. */
export async function transparentPhotoTextPaper(bytes:Uint8Array,boxes:ArticleBoxModel[][]){
 const pdf=await PDFDocument.load(bytes),pages=pdf.getPages();if(pages.length!==boxes.length)throw Error("Photo text print pages changed unexpectedly.");
 for(const [index,page]of pages.entries()){
  const trim=page.getTrimBox(),expected=boxes[index].map(b=>({x:trim.x+b.x,y:trim.y+trim.height-b.y-b.height,width:b.width,height:b.height})),contents=page.node.Contents();
  for(const reference of contents instanceof PDFArray?contents.asArray():[]){
   const stream=pdf.context.lookup(reference);if(!(stream instanceof PDFRawStream))continue;
   const text=new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode());let changed=false;
   const next=text.replace(/\bq\b([^qQ]*?)\bQ\b/g,(whole,block:string)=>{
    if(/\b(?:BT|Do)\b/.test(block)||!/(?:^|\s)B(?:\s|$)/.test(block))return whole;
    const colours=[...block.matchAll(/([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([kK])\b/g)];
    if(!["k","K"].every(op=>colours.some(c=>c[5]===op&&[1,0,254/255,0].every((n,i)=>Math.abs(Number(c[i+1])-n)<1e-9))))return whole;
    const at=/1 0 0 1 ([-+\deE.]+) ([-+\deE.]+) cm/.exec(block),size=/0 ([-+\deE.]+) l\s+([-+\deE.]+) ([-+\deE.]+) l/.exec(block);
    const found=at&&size?expected.findIndex(b=>Math.abs(b.x-Number(at[1]))<.01&&Math.abs(b.y-Number(at[2]))<.01&&Math.abs(b.width-Number(size[2]))<.01&&Math.abs(b.height-Number(size[1]))<.01):-1;
    if(found<0)throw Error("A photo lettering paper marker has unexpected bounds.");expected.splice(found,1);changed=true;return "";
   });
   if(changed)pdf.context.assign(reference as import('pdf-lib').PDFRef,pdf.context.flateStream(new TextEncoder().encode(next)));
  }
  if(expected.length)throw Error("The photo lettering paper could not be isolated safely.");
 }
 return pdf.save({useObjectStreams:false});
}
/** Native renderer starts each page with exactly one paper-white rectangle.
 * Remove only that non-text block from later vector overlays. No article
 * background, image, text operator, crop mark or glyph is removed. */
export async function transparentPrintOverlay(bytes:Uint8Array){
 const pdf=await PDFDocument.load(bytes),page=pdf.getPages()[0],contents=page.node.Contents();let removed=false;
 for(const reference of contents instanceof PDFArray?contents.asArray():[]){
  const stream=pdf.context.lookup(reference);if(!(stream instanceof PDFRawStream))continue;
  const text=new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode());
  const first=/^\s*q\b([\s\S]*?)\bQ\b/.exec(text);if(!first)continue;
  if(!/\b0 0 0 0 k\b/.test(first[1])||!/\bf\b/.test(first[1])||/\b(?:BT|Tj|TJ|Do)\b/.test(first[1]))throw Error("The native print background could not be isolated safely.");
  pdf.context.assign(reference as import('pdf-lib').PDFRef,pdf.context.flateStream(new TextEncoder().encode(text.slice(first[0].length))));removed=true;break;
 }
 if(!removed)throw Error("The native print background is unavailable.");return pdf;
}
/** Keep the existing fast path for ordinary pages. Rich editions use multiple
 * native font batches, merged as vectors in their original page and z order. */
export async function renderSandboxPrint(pages:PrintPDFPage[],images:PrintPDFImageAsset[]):Promise<PrintPDFResult>{
 pages=pages.map(p=>({...p,articles:expandSemanticPrintArticles(p.articles)}));
 if(!pages.some(p=>p.articles.some(a=>(a as SandboxPrintArticle).sandboxClip))&&sandboxPrintFontSources(pages.flatMap(p=>p.articles.map(a=>a.layout))).size<=roles.length)return render(pages,images);
 const pdf=await PDFDocument.create(),results:PrintPDFResult[]=[];
 pdf.setProducer("Newspaper Generator PrintPDFEngine");pdf.setCreator("Newspaper Generator");
 for(const page of pages){let target:import('pdf-lib').PDFPage|undefined;
  for(const group of printPageBatches(page)){const result=await render([group],images);results.push(result);
   if(!target&&group.sandboxClip){const blank=await render([{...page,articles:[]}],[]),source=await PDFDocument.load(blank.pdfBytes);[target]=await pdf.copyPages(source,[0]);pdf.addPage(target);}
   if(!target){const source=await PDFDocument.load(result.pdfBytes);[target]=await pdf.copyPages(source,[0]);pdf.addPage(target);}
   else{const source=await transparentPrintOverlay(result.pdfBytes),native=source.getPages()[0],clip=group.sandboxClip;
    if(clip){const trim=native.getTrimBox(),bounds={left:trim.x+clip.x,bottom:trim.y+trim.height-clip.y-clip.height,right:trim.x+clip.x+clip.width,top:trim.y+trim.height-clip.y},embedded=await pdf.embedPage(native,bounds);target.drawPage(embedded,{x:bounds.left,y:bounds.bottom,width:clip.width,height:clip.height});}
    else{const embedded=await pdf.embedPage(native);target.drawPage(embedded,{x:0,y:0,width:target.getWidth(),height:target.getHeight()});}
   }
  }
 }
 const first=results[0],issues=results.flatMap(r=>r.preflight.issues);
 return {...first,pdfBytes:await pdf.save({useObjectStreams:false}),pageCount:pages.length,preflight:{printReady:issues.every(i=>i.severity!=="error"),issues,embeddedFontIds:results.flatMap(r=>r.preflight.embeddedFontIds),imageMetrics:results.flatMap(r=>r.preflight.imageMetrics)}};
}
