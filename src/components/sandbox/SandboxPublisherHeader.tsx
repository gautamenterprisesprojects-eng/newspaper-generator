"use client";
import { useEffect,useState } from "react";
import { Image as KonvaImage } from "react-konva";
import { sandboxHeaderArtwork } from "@/lib/sandbox/headerArtwork";
import { sandboxHeaderHeight,sandboxHeaderKey,setSandboxHeader,type SandboxPublisherHeader } from "@/lib/sandbox/publisherHeader";
import type { SandboxDocument } from "@/lib/sandbox/types";

export function SandboxHeaderPreview({document:d,onError,onReady}:{document:SandboxDocument;onError:(message:string)=>void;onReady?:(artwork:NonNullable<SandboxDocument["headerArtwork"]>)=>void}){
 const [image,setImage]=useState<HTMLImageElement|null>(null),key=sandboxHeaderKey(d);
 useEffect(()=>{let active=true;setImage(null);const timer=setTimeout(()=>{void sandboxHeaderArtwork(d).then(async source=>{if(!source)return;const next=new Image();next.src=source;await next.decode();if(active){setImage(next);onReady?.({key,dataUrl:source});onError("");}}).catch(error=>{if(active)onError(error.message);});},120);return()=>{active=false;clearTimeout(timer);};},[key]); // Debounce successive edits of a date, folio or section name.
 return image?<KonvaImage name="sandbox-publisher-header" image={image} x={0} y={0} width={d.pageMaster.width*72} height={sandboxHeaderHeight(d)} listening={false}/>:null;
}
export function SandboxHeaderControls({document:d,disabled,change,error,retry,onError}:{document:SandboxDocument;disabled:boolean;change:(document:SandboxDocument)=>void;error:string;retry:()=>void;onError:(message:string)=>void}){
 const h=d.header;
 const update=(patch:Partial<SandboxPublisherHeader>,kind=d.pageKind,mode=d.headerMode)=>{if(h)try{change(setSandboxHeader(d,{...h,...patch},kind,mode));}catch(error){onError((error as Error).message);}};
 return <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",padding:"6px 16px",borderBottom:"1px solid #cad7d9",background:"#eef6f6"}} data-sandbox-toolbar="true">
  <label>Header <select aria-label="Page header" disabled={disabled||!h} value={d.headerMode==="reserved"?"reserved":d.pageKind==="front"?"front":"inside"} onChange={e=>update({},e.target.value==="front"?"front":d.pageKind==="editorial"?"editorial":"inside",e.target.value==="reserved"?"reserved":"existing")}><option value="front">Front header</option><option value="inside">Inside header</option><option value="reserved">No header</option></select></label>
  <label>Printed page <input aria-label="Printed page number" disabled={disabled||!h} type="number" min={1} max={999} value={h?.pageNumber??1} style={{width:65}} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=999)update({pageNumber:n});}}/></label>
  <label>Date <input aria-label="Header date" disabled={disabled||!h} type="date" value={h?.date??""} onChange={e=>{if(e.target.value)update({date:e.target.value});}}/></label>
  <label>Section <input aria-label="Header section" disabled={disabled||!h} value={h?.section??""} maxLength={100} style={{width:110}} onChange={e=>update({section:e.target.value})}/></label>
  <span role="status" style={{fontSize:12,color:error?"#a13e19":"#385965"}}>{error||h?.publicationName||"Loading publisher header…"}</span><button type="button" disabled={disabled} onClick={retry}>Reload header</button>
 </div>;
}
