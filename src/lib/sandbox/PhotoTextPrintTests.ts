import test from "node:test";
import assert from "node:assert/strict";
import {PDFDocument,PDFArray,PDFRawStream,decodePDFRawStream,cmyk,rgb} from "pdf-lib";
import {transparentPhotoTextPaper,printPageBatches,type SandboxPrintArticle} from "./printBatches";
import type {ArticleLayout} from "@/types/editor";

async function streams(bytes:Uint8Array){const pdf=await PDFDocument.load(bytes),contents=pdf.getPages()[0].node.Contents();return(contents instanceof PDFArray?contents.asArray():[]).map(ref=>pdf.context.lookup(ref)).filter(v=>v instanceof PDFRawStream).map(v=>new TextDecoder().decode(decodePDFRawStream(v as PDFRawStream).decode())).join("\n");}
test("photo text export removes only the marked paper, preserving genuine green fills and the page background",async()=>{
 const pdf=await PDFDocument.create(),page=pdf.addPage([200,200]),marker=cmyk(1,0,254/255,0);
 page.drawRectangle({x:0,y:0,width:200,height:200,color:rgb(1,1,1)});
 page.drawRectangle({x:10,y:150,width:80,height:30,color:marker,borderColor:marker,borderWidth:.001});
 page.drawRectangle({x:10,y:150,width:80,height:30,color:marker,opacity:.7});
 const result=await transparentPhotoTextPaper(await pdf.save(),[[{x:10,y:20,width:80,height:30}]]),text=await streams(result);
 assert.ok(!/(?:^|\s)B(?:\s|$)/.test(text));assert.equal((text.match(/\bf\b/g)??[]).length,2);assert.match(new TextDecoder().decode(result),/\/ca 0\.7/);assert.match(text,/0 200 l/);
});
test("unexpected photo paper bounds or missing markers never silently print marker colours",async()=>{
 const pdf=await PDFDocument.create(),p=pdf.addPage([200,200]),marker=cmyk(1,0,254/255,0);p.drawRectangle({x:10,y:150,width:80,height:30,color:marker,borderColor:marker,borderWidth:.001});const bytes=await pdf.save();
 await assert.rejects(transparentPhotoTextPaper(bytes,[[{x:11,y:20,width:80,height:30}]]),/unexpected bounds/);
 await assert.rejects(transparentPhotoTextPaper(bytes,[[],[]]),/pages changed/);
 const blank=await PDFDocument.create();blank.addPage([200,200]);await assert.rejects(transparentPhotoTextPaper(await blank.save(),[[{x:10,y:20,width:80,height:30}]]),/could not be isolated/);
});
test("photo text transparency cannot leak into ordinary article batches with the same clip",()=>{
 const clip={x:0,y:0,width:300,height:400},layer=(id:string,transparent=false):SandboxPrintArticle=>({imageAssetId:id,articleBox:{x:0,y:0,width:300,height:30},layout:{headline:{text:"News",style:{fontFamily:"Tinos",fontSize:12,fontStyle:"normal"}}}as unknown as ArticleLayout,sandboxClip:clip,...(transparent?{sandboxTransparentPaper:true}:{})});
 const articles=[layer("photo"),layer("lettering",true),layer("more lettering",true),layer("normal caption")],groups=printPageBatches({width:900,height:1400,articles});
 assert.deepEqual(groups.map(g=>g.articles.map(a=>a.imageAssetId)),[["photo"],["lettering","more lettering"],["normal caption"]]);assert.deepEqual(groups.flatMap(g=>g.articles),articles);
});
