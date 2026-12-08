import { PDFDocument, rgb } from "pdf-lib";
import { divisionLineSegments } from "./divisionLines";
import type { SandboxDocument } from "./types";
/** Optional vector rules; never rasterise or recompose newspaper copy. */
export async function paintDivisionLines(bytes: Uint8Array, pages: SandboxDocument[]) {
 const lines = pages.map(page => page.elements.flatMap(divisionLineSegments));
 if (!lines.some(page => page.length)) return bytes;
 const pdf = await PDFDocument.load(bytes);
 if (pdf.getPageCount() !== pages.length) throw Error("Division line page count does not match the newspaper.");
 lines.forEach((segments,index) => {
  const page = pdf.getPage(index), trim = page.getTrimBox();
  for (const line of segments) {
   const [x,y,right,bottom] = line.points;
   const hex = line.color.slice(1);
   page.drawLine({start:{x:trim.x+x,y:trim.y+trim.height-y},end:{x:trim.x+right,y:trim.y+trim.height-bottom},thickness:line.width,color:rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255)});
  }
 });
 return pdf.save({useObjectStreams:false});
}
