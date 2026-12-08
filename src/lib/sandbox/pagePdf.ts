import {semanticOwner} from "./semanticChildren";
import { paintDivisionLines } from "./divisionLinesPdf";
import { withPortableSandboxHeaders } from "./headerArtwork";
import { sandboxHeaderHeight } from "./publisherHeader";
import { composeSandboxText } from "./textBox";
import { waitForSandboxFonts } from "./fonts";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { createStoryFrame } from "@/store/editorStore";
import { prototypeArticle } from "@/data/prototypeArticle";
import { downloadDraftFile } from "@/lib/drafts/DraftFile";
import {renderSandboxPrint,type SandboxPrintArticle} from "./printBatches";
import {fetchPrintResource,decodePrintImage} from "./printResources";
import { validateLayout } from "./validator";
import { composeEditorialPage } from "./pageComposition";
import { layoutStructure } from "./pageState";
import { compileLayout } from "./compiler";
import { artworkData, decorationSources } from "./runtime";
import type { PrintPDFImageAsset } from "@/engines/PrintPDFEngine/PrintPDFTypes";
import type { SandboxSample } from "./sample";
import type { SandboxDocument } from "./types";
import type { StoryFrame } from "@/types/editor";
import type { ArticleLayout } from "@/types/editor";
import { backgroundSandboxPdf, isSandboxTaskError } from "./backgroundComposition";
import {contains} from "./model";
import {composePhotoTextLayers} from "./photoText";
import {composeSimpleSandboxText} from "./textBox";
import {prepareSandboxExport} from "./exportRepair";

async function pdfImage(source: string, id: string, aspect?:number): Promise<PrintPDFImageAsset> {
  const response = await fetchPrintResource(source); if (!response.ok) throw new Error("A photograph could not be loaded for export.");
  const blob = await response.blob();
  const image = await decodePrintImage(blob); const pixelWidth = image.width, pixelHeight = image.height;
  if(aspect){
    try{
      const cropWidth=Math.min(pixelWidth,pixelHeight*aspect),cropHeight=cropWidth/aspect,scale=Math.min(1,4096/Math.max(cropWidth,cropHeight));
      const width=Math.max(1,Math.round(cropWidth*scale)),height=Math.max(1,Math.round(cropHeight*scale));
      const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
      const context=canvas.getContext("2d") as OffscreenCanvasRenderingContext2D|CanvasRenderingContext2D|null;if(!context)throw Error("The text-box photo could not be prepared.");
      context.drawImage(image.source,(pixelWidth-cropWidth)/2,(pixelHeight-cropHeight)/2,cropWidth,cropHeight,0,0,width,height);
      const mimeType=blob.type==="image/png"?"image/png":"image/jpeg";
      const cropped="convertToBlob" in canvas?await canvas.convertToBlob({type:mimeType,quality:.94}):await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("The photo could not be cropped.")),mimeType,.94));
      return {id,data:new Uint8Array(await cropped.arrayBuffer()),mimeType,pixelWidth:width,pixelHeight:height};
    }finally{image.close();}
  }
  image.close();
  if (!["image/png", "image/jpeg"].includes(blob.type)) throw new Error("Use PNG or JPEG images for print export.");
  return { id, data: new Uint8Array(await blob.arrayBuffer()), mimeType: blob.type as "image/png" | "image/jpeg", pixelWidth, pixelHeight };
}
/** Only fixed SVG decorations are converted to 300 DPI image assets. All newspaper
 * copy remains vector text in the existing PrintPDFEngine. */
async function decorationImage(source: string, id: string, width: number, height: number): Promise<PrintPDFImageAsset> {
  if (!source.startsWith("data:image/svg+xml")) return pdfImage(source, id);
  const image = new Image(); image.src = source; await image.decode();
  const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.ceil(width * 300 / 72)); canvas.height = Math.max(1, Math.ceil(height * 300 / 72));
  const context = canvas.getContext("2d"); if (!context) throw new Error("Artwork could not be prepared."); context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Artwork could not be prepared.")), "image/png"));
  return { id, data: new Uint8Array(await blob.arrayBuffer()), mimeType: "image/png", pixelWidth: canvas.width, pixelHeight: canvas.height };
}
/** Transient resolved print data; never stored in a layout or draft. */
export type SandboxPreviewSnapshot={pageId:string;articles?:SandboxSample[];headerArtwork?:SandboxDocument["headerArtwork"];headerError?:string};
export async function exportEditorialPdf(document: SandboxDocument, download = true, internal?: {fontsReady:boolean;onLayouts?:(layouts:ArticleLayout[])=>Promise<void>},preparedDocument=false,preview?:SandboxPreviewSnapshot) {
  if(preview&&preview.pageId!==document.editorial?.pageId)throw Error("The preview belongs to a different page. Refresh this page preview and retry export.");
  let repairs:string[]=[];
  if(!internal&&!preparedDocument&&!preview){const prepared=await prepareSandboxExport(document);document=prepared.document;repairs=prepared.issues;}
  if(preview){
    // Export what is visible, even if a remote header update failed. An absent
    // preview header stays absent; never substitute a stale date/folio silently.
    if(document.headerMode==="existing"&&document.header){
      if(preview.headerArtwork)document={...document,headerArtwork:preview.headerArtwork};
      else {repairs.push(preview.headerError||"Publisher header is unavailable in the preview; exported without header artwork. Reload the header and export again to include it.");document={...document,headerMode:"reserved",headerArtwork:undefined};}
    }
    if(!internal&&document.editorial?.otherPages.length){
      // Inactive edition pages have no mounted header preview. Prepare only
      // their resources, retaining each page's own date, folio and geometry.
      const otherPages=await Promise.all(document.editorial.otherPages.map(async page=>{
        try{return {...page,layout:await withPortableSandboxHeaders(page.layout)};}
        catch(error){repairs.push(`Page ${page.number}: ${(error as Error).message} Exported without unavailable header artwork.`);return {...page,layout:{...page.layout,headerMode:"reserved" as const,headerArtwork:undefined}};}
      }));
      document={...document,editorial:{...document.editorial,otherPages}};
    }
  }else if(!internal) document=await withPortableSandboxHeaders(document);
  if (!internal) try {
    const result=await backgroundSandboxPdf(document,preview);
    if(download) downloadDraftFile({blob:new Blob([new Uint8Array(result.pdfBytes)],{type:"application/pdf"}),fileName:`${document.name.replace(/[^\p{L}\p{N} _-]/gu,"_")||"Newspaper"}.pdf`});
    return {...result,warnings:[...repairs,...result.warnings]};
  } catch(error) { if(isSandboxTaskError(error)) throw error; }
  if (!internal?.fontsReady) await waitForSandboxFonts();
  const session = document.editorial;
  if (!session) throw new Error("Insert at least one real story before exporting a newspaper page.");
  const pages = [{ number: session.pageNumber, layout: layoutStructure(document), assignments: session.assignments }, ...session.otherPages].sort((a, b) => a.number - b.number);
  const warnings: string[] = [], images: PrintPDFImageAsset[] = [], imageIds = new Map<string, string>();
  const loadImage=async(source:string,id:string,name:string,aspect?:number)=>{try{return await pdfImage(source,id,aspect);}catch(error){if((error as Error).message.startsWith("NATIVE_FALLBACK:"))throw error;warnings.push(`${name}: image could not be printed; its frame and original source are retained. Replace the unreadable image.`);return undefined;}};
  const prepared = [];
  for (const page of pages) {
    const report = validateLayout(page.layout);
    warnings.push(...report.issues.map(i=>`Page ${page.number}: ${i.message}`));
    // Strict parsing still protects the renderer. Layout diagnostics accompany
    // the PDF; the same permissive runtime keeps visible preview layers intact.
    const runtime=compileLayout(page.layout,undefined,{allowLayoutErrors:true});
    const missing = page.layout.elements.filter(e => e.article && !e.article.newsLink && !e.hidden && !page.assignments[e.id]);
    if (missing.length) warnings.push(`Page ${page.number}: ${missing.length} unfilled article frames are printed as blank boxes; no news was invented or removed.`);
    const composed = preview?.articles&&page.number===session.pageNumber ? {articles:preview.articles,error:undefined} : composeEditorialPage({ ...page.layout, editorial: { ...session, assignments: page.assignments, otherPages: [] } },undefined,runtime);
    if(composed.error)warnings.push(composed.error);
    if(!composed.articles.length&&!missing.length&&!page.layout.elements.some(e=>e.text&&!e.hidden))throw new Error(composed.error||"No visible content to export.");
    const layers: { z: number; article: SandboxPrintArticle }[] = [];
    for (const item of composed.articles) {
      warnings.push(...(item.regionIssues??[]).map(issue=>`${item.story.name}: ${issue.message}`));
      const serious = item.quality.flags.filter(f => f !== "BODY_UNDERFILLED");
      if (item.overset || serious.length) warnings.push(`${item.story.name}: ${serious.join(", ") || "body overflow"}. Exported as preview; full source remains in the draft.`);
      if (item.quality.flags.includes("BODY_UNDERFILLED")) warnings.push(`${item.story.name}: some space remains below the available source.`);
      let imageAssetId: string | undefined;
      if (item.story.imageEnabled && item.layout.image && item.imageSource) {
        imageAssetId = imageIds.get(item.imageSource);
        if (!imageAssetId) { imageAssetId = `manual-image-${images.length}`; const asset=await loadImage(item.imageSource,imageAssetId,item.story.name||item.story.id);if(asset){imageIds.set(item.imageSource,imageAssetId);images.push(asset);}else imageAssetId=undefined; }
      }
      const layout = structuredClone(item.layout);
      if (imageAssetId && layout.image) layout.image.label = undefined;
      layers.push({ z: item.story.compositionSettings.sandbox?.zIndex || 0, article: { articleBox: item.story, layout, imageAssetId } });
      const photo=page.layout.elements.find(e=>e.image?.ownerArticleId===item.story.id&&!e.hidden);
      if(photo?.image?.textOverlays?.length&&item.story.imageEnabled&&item.layout.image){
        const image=item.layout.image,bounds={x:item.story.x+image.x,y:item.story.y+image.y,width:image.width,height:image.height};
        for(const overlay of composePhotoTextLayers(photo.image.textOverlays,bounds,photo.id,composeSimpleSandboxText)){
          warnings.push(...overlay.issues.map(i=>`${photo.name}: ${i}`));
          layers.push({z:item.story.compositionSettings.sandbox?.zIndex||0,article:{articleBox:overlay.story,layout:structuredClone(overlay.layout),sandboxClip:bounds,sandboxTransparentPaper:true}});
        }
      }
    }
    runtime.decorations.push(...missing.map(e=>({...e,kind:"panel" as const,article:undefined,style:{...e.style,fill:e.article?.appearance?.backgroundColor||e.style.fill,borderWidth:e.article?.border===false?0:.25}})));
    for (const { element, source } of decorationSources(runtime)) {
      const asset = await decorationImage(source, `decoration-${images.length}`, element.bounds.width, element.bounds.height).catch(()=>undefined);if(asset)images.push(asset);else warnings.push(`${element.name}: artwork could not be printed; the original source is retained.`);
      const frame = createStoryFrame({ id: element.id, ...element.bounds, imageEnabled: true, imageHeightMode: "fixed", imageHeight: element.bounds.height, articleData: artworkData(structuredClone(prototypeArticle), source) });
      frame.role = "advertisement" as StoryFrame["role"];
      layers.push({ z: element.zIndex, article: { articleBox: frame, layout: composeArticleBox(frame, frame.articleData, frame.compositionSettings), imageAssetId: asset?.id } });
    }
    for(const element of page.layout.elements.filter(e=>e.text&&!e.hidden&&!(e.semantic&&semanticOwner(e)))){
      const text=composeSandboxText(element);if(text.overflow)warnings.push(...(text.issues.length?text.issues:["Text exceeds the box; exported as preview. Full source remains in the draft."]).map(i=>`${element.name}: ${i}`));
      // Match the editor's existing owner clip for unrepairable child bounds.
      // Keep every source byte; clip the vector overlay to the visible window.
      const edge=element.style.borderWidth/2,ownerClip={x:element.bounds.x-edge,y:element.bounds.y-edge,width:element.bounds.width+edge*2,height:element.bounds.height+edge*2};
      // The owner supplies paper/border once. Component paper would otherwise
      // erase the body tint behind a byline or the gap filled by a heading.
      for(const part of [{id:element.id,kind:"container",story:text.story,layout:text.layout,imageSource:undefined as string|undefined,clip:undefined as import("@/types/editor").ArticleBoxModel|undefined},...text.parts]){
        let imageAssetId:string|undefined;
        if(part.imageSource){const aspect=part.story.width/part.story.height,key=part.imageSource+":text-box-aspect:"+aspect;imageAssetId=imageIds.get(key);if(!imageAssetId){imageAssetId=`text-box-image-${images.length}`;const asset=await loadImage(part.imageSource,imageAssetId,element.name+" / image",aspect);if(asset){imageIds.set(key,imageAssetId);images.push(asset);}else imageAssetId=undefined;}}
        layers.push({z:element.zIndex,article:{articleBox:part.story,layout:structuredClone(part.layout),imageAssetId,...(part.kind==="photoText"||element.text?.news&&part.kind!=="container"?{sandboxTransparentPaper:true}:{}),...(part.clip?{sandboxClip:{x:Math.max(part.clip.x,ownerClip.x),y:Math.max(part.clip.y,ownerClip.y),width:Math.max(.01,Math.min(part.clip.x+part.clip.width,ownerClip.x+ownerClip.width)-Math.max(part.clip.x,ownerClip.x)),height:Math.max(.01,Math.min(part.clip.y+part.clip.height,ownerClip.y+ownerClip.height)-Math.max(part.clip.y,ownerClip.y))}}:element.text?.news&&!contains(ownerClip,part.story)?{sandboxClip:ownerClip}:{})}});
      }
    }
    if(page.layout.headerMode==="existing"&&page.layout.header){
      const source=page.layout.headerArtwork?.dataUrl;if(!source)throw Error("The publisher header is not ready. Retry export.");
      const asset=await loadImage(source,`publisher-header-${images.length}`,"Publisher header");if(asset)images.push(asset);
      const frame=createStoryFrame({id:`publisher-header-${page.number}`,x:0,y:0,width:page.layout.pageMaster.width*72,height:sandboxHeaderHeight(page.layout),imageEnabled:true,imageHeightMode:"fixed",imageHeight:sandboxHeaderHeight(page.layout),articleData:artworkData(structuredClone(prototypeArticle),source)});frame.role="advertisement" as StoryFrame["role"];
      layers.push({z:-100000,article:{articleBox:frame,layout:composeArticleBox(frame,frame.articleData,frame.compositionSettings),imageAssetId:asset?.id}});
    }
    prepared.push({ width: page.layout.pageMaster.width * 72, height: page.layout.pageMaster.height * 72, articles: layers.sort((a, b) => a.z - b.z).map(l => l.article) });
  }
  const layouts = prepared.flatMap(p => p.articles.map(a => a.layout));
  await internal?.onLayouts?.(layouts);
  // Full font embedding keeps complex Indic composite outlines intact; the
  // shared engine's default subset path cannot preserve every merged glyph.
  const result = await renderSandboxPrint(prepared,images);
  result.pdfBytes = await paintDivisionLines(result.pdfBytes, pages.map(page => page.layout));
  // A preflight finding is reported even when the renderer produced a usable PDF.
  // Transport, decoding and font failures still throw when no PDF can be built.
  if (download) downloadDraftFile({ blob: new Blob([new Uint8Array(result.pdfBytes)], { type: "application/pdf" }), fileName: `${document.name.replace(/[^\p{L}\p{N} _-]/gu, "_") || "Newspaper"}.pdf` });
  return { ...result, warnings: [...new Set([...repairs,...warnings,...result.preflight.issues.map(i=>i.message)])] };
}
