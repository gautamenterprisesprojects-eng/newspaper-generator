import {prepareShapeContours} from "./prepareShapeContours";
import {repairLayoutGeometry} from "./repairGeometry";
import {repairPageComposition} from "./repairComposition";
import {repairSandboxImages} from "./repairImages";
import {withPortableSandboxHeaders} from "./headerArtwork";
import {waitForSandboxFonts} from "./fonts";
import {validateLayout} from "./validator";
import {fitArticleGeometry} from "./microFit";
import {backgroundSandboxRepair,isSandboxTaskError} from "./backgroundComposition";
import type {SandboxDocument} from "./types";
import {isPristineGeneratedPage} from "./generatedPage";

export type ExportRepair={document:SandboxDocument;changed:boolean;actions:string[];issues:string[]};
const cache=new WeakMap<SandboxDocument,ExportRepair>();
export async function fitSandboxPage(page:SandboxDocument,exportRecovery=false){
 await waitForSandboxFonts();try{return await backgroundSandboxRepair(page,!exportRecovery);}catch(error){if(isSandboxTaskError(error))throw error;}
 if(!exportRecovery)return fitArticleGeometry(page);
 const geometry=repairLayoutGeometry(page),composed=await repairPageComposition(geometry.document);
 return {document:composed.document,actions:[...geometry.actions,...composed.actions],issues:[...geometry.issues,...composed.issues]};
}
/** One reversible preparation for every edition page. Export uses these exact
 * repaired documents; unresolved diagnostics accompany the download instead of blocking it. */
export async function prepareSandboxExport(input:SandboxDocument):Promise<ExportRepair>{
 const hit=cache.get(input);if(hit)return hit;
 // A freshly imported page already has authoritative native composition.
 // Preserve it; Page Fit and all normal edited-page repair paths remain intact.
 if(input.generatedOrigin&&isPristineGeneratedPage(input))return {document:await withPortableSandboxHeaders(input),changed:false,actions:[],issues:[]};
 await waitForSandboxFonts();const actions:string[]=[],issues:string[]=[];
 const prepare=async(page:SandboxDocument)=>{
  const result=await fitSandboxPage(await prepareShapeContours(page),true);actions.push(...result.actions);issues.push(...result.issues);return result.document;
 };
 let d=await prepare(input);
 if(d.editorial){const pages=[];for(const page of d.editorial.otherPages){const layout=await prepare({...page.layout,editorial:{...d.editorial,assignments:page.assignments,otherPages:[]}});pages.push({...page,layout:{...layout,editorial:undefined},assignments:layout.editorial!.assignments});}d={...d,editorial:{...d.editorial,otherPages:pages}};}
 // Image failures retain the geometry result for an undoable preview update.
 let imageError:Error|undefined;
 try{
  d=await withPortableSandboxHeaders(d);const active=await repairSandboxImages(d);d=active.document;actions.push(...active.actions);issues.push(...active.issues);
  if(d.editorial){const pages=[];for(const page of d.editorial.otherPages){const image=await repairSandboxImages({...page.layout,editorial:{...d.editorial,assignments:page.assignments,otherPages:[]}});actions.push(...image.actions);issues.push(...image.issues);pages.push({...page,layout:{...image.document,editorial:undefined},assignments:image.document.editorial!.assignments});}d={...d,editorial:{...d.editorial,otherPages:pages}};}
 }catch(error){imageError=error as Error;}
 if(imageError)issues.push(imageError.message);
 const changed=JSON.stringify(input)!==JSON.stringify(d),result={document:changed?d:input,changed,actions:[...new Set(actions)],issues:[...new Set(issues)]};
 if(!issues.length&&validateLayout(d).valid){cache.set(input,result);cache.set(result.document,{...result,changed:false,actions:[]});}
 return result;
}
