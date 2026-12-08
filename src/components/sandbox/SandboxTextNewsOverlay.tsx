"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {composeSandboxText} from "@/lib/sandbox/textBox";
import {normaliseTextBoxNews,updateTextBoxPart} from "@/lib/sandbox/textBoxModel";
import type {SandboxElement} from "@/lib/sandbox/types";
import type {ArticleBoxModel} from "@/types/editor";
import {textBoxEditTarget} from "@/lib/sandbox/textBoxEditing";
import SandboxTextCopyEditor,{type TextEditRequest} from "./SandboxTextCopyEditor";

export default function SandboxTextNewsOverlay({element,zoom,selected,select,change,move,snap,grid,onEditing,request}:{element:SandboxElement;zoom:number;selected:string;select:(id:string)=>void;change:(e:SandboxElement)=>void;move:(b:ArticleBoxModel)=>void;snap:boolean;grid:boolean;onEditing:(id:string|null)=>void;request?:TextEditRequest}){
 const result=useMemo(()=>composeSandboxText(element),[element]),[ghost,setGhost]=useState<ArticleBoxModel|null>(null),[notice,setNotice]=useState("");
 const resolved=useMemo(()=>element.text?.news?result.resolved:[{id:"body",kind:"body",region:textBoxEditTarget(element,"body")!.region,part:undefined,caption:undefined}],[element,result]);
 const [editRequest,setEditRequest]=useState<TextEditRequest|null>(null),clickSelected=useRef(false),dragged=useRef(false);
 useEffect(()=>{if(request)setEditRequest(request);},[request]);
 const requestEdit=(id:string,event?:{clientX:number;clientY:number;pointerId?:number})=>{if(!textBoxEditTarget(element,id))return;select(id);if(event)setEditRequest({id,click:{x:event.clientX,y:event.clientY,pointerId:event.pointerId},sequence:Date.now()});};
 const drag=useRef<{x:number;y:number;id:string;bounds:ArticleBoxModel;resize:boolean;parent:boolean}|null>(null),raf=useRef(0),latest=useRef({element,result,resolved});latest.current={element,result,resolved};
 useEffect(()=>()=>cancelAnimationFrame(raf.current),[]);
 const start=(event:React.PointerEvent,id:string,resize:boolean,parent=false)=>{
  const r=parent?element.bounds:resolved.find(r=>r.id===id)?.region;if(!r)return;
  event.preventDefault();event.stopPropagation();event.currentTarget.setPointerCapture(event.pointerId);select(id);
  drag.current={x:event.clientX,y:event.clientY,id,bounds:{x:r.x,y:r.y,width:r.width,height:r.height},resize,parent};
 };
 const proposed=(event:React.PointerEvent)=>{
  const d=drag.current!;const dx=(event.clientX-d.x)/zoom,dy=(event.clientY-d.y)/zoom,step=snap?72/25.4:0,round=(n:number)=>step?Math.round(n/step)*step:n;
  const r=latest.current.resolved.find(r=>r.id===d.id),free=["image","fact"].includes(r?.kind??"");
  const next=d.resize?{...d.bounds,width:free?Math.max(16,round(d.bounds.width+dx)):d.bounds.width,height:Math.max(10,round(d.bounds.height+dy))}:{...d.bounds,x:Math.max(0,round(d.bounds.x+dx)),y:Math.max(0,round(d.bounds.y+dy))};
  if(snap&&!d.parent&&r?.kind==="image"){
   const body=latest.current.result.resolved.find(p=>p.id==="body")!.region,n=normaliseTextBoxNews(latest.current.element),col=(body.width-(n.columns-1)*n.gutter)/n.columns;
   const lines=Array.from({length:n.columns},(_,i)=>[body.x+i*(col+n.gutter),body.x+i*(col+n.gutter)+col]).flat();
   const edge=d.resize?next.x+next.width:next.x,near=lines.reduce((a,b)=>Math.abs(a-edge)<Math.abs(b-edge)?a:b);
   if(Math.abs(near-edge)<=4/zoom){if(d.resize)next.width=Math.max(16,near-next.x);else next.x=near;}
  }
  return next;
 };
 const moving=(event:React.PointerEvent)=>{if(!drag.current)return;if(Math.hypot(event.clientX-drag.current.x,event.clientY-drag.current.y)>2)dragged.current=true;const r=proposed(event);cancelAnimationFrame(raf.current);raf.current=requestAnimationFrame(()=>setGhost(r));};
 const finish=(event:React.PointerEvent)=>{
  const d=drag.current;if(!d)return;cancelAnimationFrame(raf.current);const r=proposed(event),e=latest.current.element;
  if(Math.hypot(event.clientX-d.x,event.clientY-d.y)<=2){drag.current=null;setGhost(null);return;}
  if(d.parent)move(r);
  else{
   const part=latest.current.result.resolved.find(r=>r.id===d.id),caption=part?.caption,p=normaliseTextBoxNews(e).parts.find(p=>p.id===part?.part?.id);
   if(p&&!p.locked){
    const old=caption?p.image!.captionRegion:p.region,region={...old};
    if(d.resize){region.height=r.height;region.heightMode="MANUAL";if(["image","fact"].includes(part!.kind)){region.width=r.width;region.widthMode="MANUAL";}}
    else{region.x=r.x;region.y=Math.max(0,r.y-latest.current.result.bodyTop);region.xMode="MANUAL";region.yMode="MANUAL";}
    const next=updateTextBoxPart(e,p.id,{region},caption),issues=composeSandboxText(next).issues.filter(i=>/overlaps|inside the text box/.test(i));
    if(issues.length)setNotice(issues[0]);else{change(next);setNotice("");}
   }
  }
  drag.current=null;setGhost(null);
 };
 return <div aria-label="Text box component handles" style={{position:"absolute",left:element.bounds.x*zoom,top:element.bounds.y*zoom,width:element.bounds.width*zoom,height:element.bounds.height*zoom,pointerEvents:"none",zIndex:6}} onKeyDown={e=>{if(["Delete","Backspace"].includes(e.key))e.stopPropagation();}}>
 {grid&&element.text?.news?(()=>{const body=result.resolved.find(r=>r.id==="body")!.region,n=normaliseTextBoxNews(element),w=(body.width-(n.columns-1)*n.gutter)/n.columns;return Array.from({length:n.columns},(_,i)=><div key={"column-"+i} aria-hidden="true" style={{position:"absolute",left:(body.x+i*(w+n.gutter))*zoom,top:body.y*zoom,width:w*zoom,height:body.height*zoom,borderLeft:"1px dashed #008cff",borderRight:"1px dashed #008cff",pointerEvents:"none"}}/>);})():null}
 <button aria-label="Move complete text box" style={{position:"absolute",top:-28,left:0,pointerEvents:"auto",cursor:"move"}} onPointerDown={e=>start(e,"body",false,true)} onPointerMove={moving} onPointerUp={finish} onPointerCancel={()=>{drag.current=null;setGhost(null);}}>Move text box</button>
 {resolved.map((part,i)=>{
  const chosen=part.id===selected,r=chosen&&ghost&&!drag.current?.parent?ghost:part.region,free=["fact","image"].includes(part.kind),locked=!!part.part?.locked;
  return <div key={part.id} role="button" tabIndex={0} aria-label={`Select text box ${part.kind} ${i+1}`} aria-pressed={chosen} title={part.kind==="image"?"Select image to replace or resize":"Click to select; double-click or press Enter to edit text"} onClick={event=>{event.stopPropagation();select(part.id);if(clickSelected.current&&!dragged.current&&!locked)requestEdit(part.id,event);}} onDoubleClick={event=>{if(!locked)requestEdit(part.id,event);}} onKeyDown={event=>{if(["Enter","F2"].includes(event.key)&&!locked){event.preventDefault();event.stopPropagation();const rect=event.currentTarget.getBoundingClientRect();requestEdit(part.id,{clientX:rect.left+4,clientY:rect.top+4});}}} style={{position:"absolute",left:r.x*zoom,top:r.y*zoom,width:r.width*zoom,height:r.height*zoom,boxSizing:"border-box",border:chosen?"1.5px solid #008cff":"1px dashed rgba(0,140,255,.22)",pointerEvents:"auto",background:"transparent",cursor:free&&!locked?"move":"text"}} onPointerDown={event=>{clickSelected.current=chosen;dragged.current=false;if(!locked&&part.kind!=="image"&&!event.altKey){event.preventDefault();event.stopPropagation();requestEdit(part.id,event);}else if(free&&!locked)start(event,part.id,false);else event.stopPropagation();}} onPointerMove={moving} onPointerUp={finish} onPointerCancel={()=>{drag.current=null;setGhost(null);}}>
   {chosen?<span style={{position:"absolute",top:-15,left:0,font:"10px Arial",color:"#0067b9",background:"#eff8ff",whiteSpace:"nowrap",pointerEvents:"none"}}>{part.kind}{part.caption&&!part.part?.image?.caption?" · type caption":""}</span>:null}
   {chosen&&part.id!=="body"&&!locked?<button aria-label={`Resize text box ${part.kind}`} style={{position:"absolute",bottom:-5,right:-5,width:12,height:12,padding:0,border:"1px solid #0067b9",background:"#fff",cursor:free?"nwse-resize":"ns-resize"}} onPointerDown={event=>start(event,part.id,true)} onPointerMove={moving} onPointerUp={finish} onClick={event=>event.stopPropagation()}/>:null}
  </div>;
 })}
 <SandboxTextCopyEditor element={element} selected={selected} zoom={zoom} request={editRequest} change={change} move={move} onEditing={onEditing}/>
 {notice?<p role="alert" style={{position:"absolute",top:-58,left:0,maxWidth:400,font:"12px Arial",background:"#fff2d3",color:"#733f10",padding:4,pointerEvents:"auto"}} onClick={()=>setNotice("")}>{notice}</p>:null}
 </div>;
}
