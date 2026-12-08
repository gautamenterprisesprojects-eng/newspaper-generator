"use client";
import {useRef,useState} from "react";
import type {ArticleBoxModel} from "@/types/editor";
export default function NewsLinkDrawOverlay({zoom,draw,cancel}:{zoom:number;draw:(b:ArticleBoxModel)=>void;cancel:()=>void}){
 const start=useRef<{x:number;y:number}|null>(null),[ghost,setGhost]=useState<ArticleBoxModel|null>(null);
 const point=(e:React.PointerEvent<HTMLDivElement>)=>{const r=e.currentTarget.getBoundingClientRect();return {x:(e.clientX-r.left)/zoom,y:(e.clientY-r.top)/zoom};};
 const bounds=(p:{x:number;y:number})=>{const s=start.current!;return {x:Math.min(p.x,s.x),y:Math.min(p.y,s.y),width:Math.abs(p.x-s.x),height:Math.abs(p.y-s.y)};};
 return <div aria-label="Draw Link Khabar" tabIndex={0} data-editor-only="true" style={{position:"absolute",inset:0,zIndex:30,cursor:"crosshair",touchAction:"none"}} onKeyDown={e=>{if(e.key==="Escape")cancel();}} onPointerDown={e=>{e.preventDefault();e.stopPropagation();start.current=point(e);e.currentTarget.setPointerCapture(e.pointerId);setGhost(null);}} onPointerMove={e=>{if(start.current)setGhost(bounds(point(e)));}} onPointerUp={e=>{if(!start.current)return;const b=bounds(point(e));start.current=null;setGhost(null);if(b.width>=12&&b.height>=12)draw(b);}} onPointerCancel={()=>{start.current=null;setGhost(null);}}>
 <span style={{position:"absolute",top:4,left:8,font:"12px Arial",background:"#e8f8ff",padding:5,pointerEvents:"none"}}>Drag around semantic boxes to link one news story. Esc cancels.</span>
 {ghost?<div style={{position:"absolute",left:ghost.x*zoom,top:ghost.y*zoom,width:ghost.width*zoom,height:ghost.height*zoom,border:"2px dashed #2c80ad",background:"#008cff08",pointerEvents:"none"}}/>:null}
 </div>;
}
