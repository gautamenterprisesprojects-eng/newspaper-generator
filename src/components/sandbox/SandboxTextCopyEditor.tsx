"use client";
import UiIcon from "@/components/editor/UiIcon";
import {composeInlineWorker,afterInlinePaint} from "@/lib/editor/inlineWorker";
import {paintInlinePreview,hideInlineInk,finishInlinePreview,clearInlinePreview} from "@/lib/editor/inlinePreview";
import {useEffect,useMemo,useRef,useState} from "react";
import SandboxFloatingToolbar from "./SandboxFloatingToolbar";
import {useSandboxControlsDock} from "./SandboxControlsDock";
import {NEWSPAPER_FONT_FAMILIES} from "@/engines/FontManager/FontManagerEngine";
import {printRegionStyle} from "@/lib/sandbox/regionComposition";
import {composeSandboxText} from "@/lib/sandbox/textBox";
import {textBoxEditTarget,textBoxInlineParts,setTextBoxCopy} from "@/lib/sandbox/textBoxEditing";
import {enableTextBoxNews,normaliseTextBoxNews,updateTextBoxNews,updateTextBoxPart,textBoxColumnAvailable} from "@/lib/sandbox/textBoxModel";
import {captionTints} from "@/lib/sandbox/newspaperStyle";
import type {RegionStyle,SemanticRegion} from "@/lib/sandbox/regions";
import type {SandboxElement} from "@/lib/sandbox/types";
import type {ArticleBoxModel} from "@/types/editor";
import SandboxInlineEditor,{type InlinePart,type InlineTextAction} from "./SandboxInlineEditor";

export type TextEditRequest={id:string;click:{x:number;y:number;pointerId?:number};sequence:number;initialAction?:InlineTextAction};
type Props={element:SandboxElement;selected:string;zoom:number;request:TextEditRequest|null;change:(e:SandboxElement)=>void;move:(b:ArticleBoxModel)=>void;onEditing:(id:string|null)=>void};
export default function SandboxTextCopyEditor({element,selected,zoom,request,change,move,onEditing}:Props){
 const previewOwner=useRef(Symbol("manual-inline")),painted=useRef(new Set<string>());
 const root=useRef<HTMLDivElement>(null),toolbar=useRef<HTMLDivElement>(null),latest=useRef({element,change,move,onEditing});latest.current={element,change,move,onEditing};
 const native=useMemo(()=>composeSandboxText(element),[element]);
 const target=useMemo(()=>textBoxEditTarget(element,selected,native),[element,selected,native]);
 const [editing,setEditing]=useState<{id:string;text:string;parts:InlinePart[];click:{x:number;y:number};initialAction?:InlineTextAction}|null>(null),[notice,setNotice]=useState("");
 const [open,setOpen]=useState(true);
 const reopenToken=useSandboxControlsDock()?.reopenToken;
 useEffect(()=>{if(reopenToken!==undefined)setOpen(true);},[reopenToken]);
 const exit=()=>{setEditing(null);latest.current.onEditing(null);};
 const begin=(id:string,click?:{x:number;y:number},initialAction?:InlineTextAction)=>{
  const e=latest.current.element,t=textBoxEditTarget(e,id,native);if(!t||t.locked)return;
  try{const rect=root.current!.getBoundingClientRect(),parts=textBoxInlineParts(e,id,native).map(p=>({...p,body:id==="body"&&!!e.text?.news}));setEditing({id,text:t.copy,parts,initialAction,click:click??{x:rect.left+parts[0].x*zoom+3,y:rect.top+parts[0].y*zoom+3}});setOpen(true);setNotice("");latest.current.onEditing(id);}
  catch(error){setNotice((error as Error).message);}
 };
 useEffect(()=>{if(request)begin(request.id,request.click,request.initialAction);},[request]);
 useEffect(()=>{setOpen(true);if(editing&&editing.id!==selected)exit();},[selected]);
 useEffect(()=>{if(editing&&(!target||target.locked||target.copy!==editing.text))exit();},[target?.copy,target?.locked]);
 useEffect(()=>()=>latest.current.onEditing(null),[]);
 const patch=(patch:Partial<SemanticRegion>)=>{
  const e=latest.current.element,t=textBoxEditTarget(e,selected);if(!t||t.locked)return;
  try{
   let next:SandboxElement;
   if(selected==="body")next={...e,text:{...e.text!,region:{...e.text!.region,...patch,style:{...e.text!.region.style,...patch.style}}}};
   else{const caption=selected.endsWith(":caption"),id=caption?selected.slice(0,-8):selected,p=normaliseTextBoxNews(e).parts.find(p=>p.id===id)!;const old=caption?p.image!.captionRegion:p.region;next=updateTextBoxPart(e,id,{region:{...old,...patch,style:{...old.style,...patch.style}}},caption);}
   const issues=composeSandboxText(next).issues.filter(i=>/overlaps|inside the text box/.test(i));if(issues.length&&patch.height!==undefined)throw Error(issues[0]);
   latest.current.change(next);setNotice("");
  }catch(error){setNotice((error as Error).message);}
 };
 const style=(patchStyle:Partial<RegionStyle>)=>{if(target)patch({style:{...target.region.style,...patchStyle}});};
 const columns=(count:number)=>{const e=enableTextBoxNews(latest.current.element);if(textBoxColumnAvailable(e,count))latest.current.change(updateTextBoxNews(e,{columns:count}));};
 const field={display:"inline-flex",alignItems:"center",gap:4} as const;
 const fontSize=target?.region.style.fontSize??10;
 return <div ref={root} style={{position:"absolute",inset:0,pointerEvents:"none"}}>
 {editing?<div style={{position:"absolute",inset:0,overflow:"hidden",pointerEvents:"none",zIndex:8}}><SandboxInlineEditor key={editing.id} {...editing} literalCopy textStyle={target?printRegionStyle(target.region.style):undefined} beginPreview={()=>{const e=latest.current.element,result=native,part=result.parts.find(p=>p.id===editing.id)??result;hideInlineInk(part.story.id,{owner:previewOwner.current,base:part.layout,story:part.story,layout:part.layout},editing.id==="body"&&!!e.text?.news?"body":"headline");painted.current.add(part.story.id);}} reflow={async (copy,isCurrent)=>{const e=latest.current.element,next=setTextBoxCopy(e,editing.id,copy),before=native;let after:ReturnType<typeof composeSandboxText>;try{after=await composeInlineWorker({kind:"inline-text",element:next});}catch(error){if((error as Error).name==="AbortError")throw error;await afterInlinePaint();after=composeSandboxText(next);}const bases=[before,...before.parts],results=[after,...after.parts];for(const part of isCurrent()?results:[]){const base=bases.find(b=>b.story.id===part.story.id);if(base&&!(("imageSource" in part)&&part.imageSource)){paintInlinePreview(part.story.id,{owner:previewOwner.current,base:base.layout,story:part.story,layout:part.layout});painted.current.add(part.story.id);}}return textBoxInlineParts(next,editing.id,after).map(p=>({...p,body:editing.id==="body"&&!!next.text?.news}));}} endPreview={committed=>{for(const id of painted.current){if(committed)finishInlinePreview(id,previewOwner.current);else clearInlinePreview(id,previewOwner.current);}painted.current.clear();}} zoom={zoom} origin={{x:0,y:0}} onExit={exit} onCommit={copy=>{try{latest.current.change(setTextBoxCopy(latest.current.element,editing.id,copy));setNotice("");}catch(error){setNotice((error as Error).message);}}}/></div>:null}
 {open&&target&&!target.locked?<SandboxFloatingToolbar anchor={()=>{const r=root.current?.getBoundingClientRect();return r&&target?{left:r.left+target.region.x*zoom,top:r.top+target.region.y*zoom,width:target.region.width*zoom,height:target.region.height*zoom}:null;}} label="Text box formatting"><div ref={toolbar} data-sandbox-toolbar="true" role="toolbar" aria-label="Text box formatting" style={{position:"relative",display:"flex",alignItems:"center",flexWrap:"wrap",gap:5,maxWidth:Math.min(760,window.innerWidth-24),maxHeight:"65vh",overflow:"auto",padding:8,border:"1px solid #a7bebd",borderRadius:6,background:"#fff",boxShadow:"0 2px 12px #0002",font:"12px Arial",color:"#173d46"}} onPointerDown={e=>e.stopPropagation()}>
  <strong style={{textTransform:"capitalize"}}>{target.kind==="fact"?"Fact / text":target.kind}</strong><button onClick={()=>begin(selected)}>Edit text</button>
  <select aria-label="Text box toolbar font" value={target.region.style.fontFamily} style={{maxWidth:135}} onChange={e=>style({fontFamily:e.target.value})}>{[...new Set([target.region.style.fontFamily,...Object.values(NEWSPAPER_FONT_FAMILIES)])].map(font=><option key={font}>{font}</option>)}</select>
  <button aria-label="Decrease text box font size" disabled={fontSize<=6} onClick={()=>style({fontSize:Math.max(6,fontSize-1)})}>−</button>
  <label style={field}>Size (pt)<input aria-label="Text box toolbar font size" type="number" min={6} max={144} value={fontSize} style={{width:58}} onChange={e=>{const n=Number(e.target.value);if(n>=6&&n<=144)style({fontSize:n});}}/></label>
  <button aria-label="Increase text box font size" disabled={fontSize>=144} onClick={()=>style({fontSize:Math.min(144,fontSize+1)})}>+</button>
  {(["bold","italic","underline"] as const).map(k=><button key={k} aria-label={`Text box toolbar ${k}`} aria-pressed={target.region.style[k]} onClick={()=>style({[k]:!target.region.style[k],...(k==="bold"?{fontWeight:target.region.style.bold?400:700}:{})})}>{k==="bold"?<b>B</b>:k==="italic"?<i>I</i>:<u>U</u>}</button>)}
  <select aria-label="Text box toolbar alignment" value={target.region.style.alignment} onChange={e=>style({alignment:e.target.value as RegionStyle["alignment"]})}>{["left","center","right","justify"].map(v=><option key={v}>{v}</option>)}</select>
  <label style={field}>Text<input aria-label="Text box toolbar text colour" type="color" value={target.region.style.textColor} onChange={e=>style({textColor:e.target.value})}/></label>
  <label style={field}>Background<input aria-label="Text box toolbar background colour" type="color" value={target.region.style.backgroundColor==="none"?"#ffffff":target.region.style.backgroundColor} onChange={e=>style({backgroundColor:e.target.value})}/></label><button onClick={()=>style({backgroundColor:"none"})}>None</button>
  <label style={field}>Padding (pt)<input aria-label="Text box toolbar padding" type="number" min={0} max={50} value={selected==="body"?element.text!.region.padding:target.region.padding} style={{width:50}} onChange={e=>{const n=Number(e.target.value);if(n>=0&&n<=Math.min(50,target.region.width/2,target.region.height/2))patch({padding:n});}}/></label>
  <label style={field}>Line spacing<input aria-label="Text box toolbar line spacing" type="number" min={.9} max={3} step={.05} value={target.region.style.lineSpacing} style={{width:50}} onChange={e=>{const n=Number(e.target.value);if(n>=.9&&n<=3)style({lineSpacing:n});}}/></label>
  {selected==="body"?<label style={field}>Columns<select aria-label="Text box toolbar columns" value={element.text?.news?.columns??1} onChange={e=>columns(Number(e.target.value))}>{Array.from({length:8},(_,i)=>i+1).map(n=><option key={n} disabled={!textBoxColumnAvailable(element,n)}>{n}</option>)}</select></label>:null}
  <label style={field}>Height (pt)<input aria-label="Text box toolbar height" type="number" min={8} max={3000} value={Number(target.region.height.toFixed(2))} style={{width:65}} onChange={event=>{const height=Number(event.target.value);if(height<8||height>3000)return;if(selected==="body"){const e=latest.current.element,t=textBoxEditTarget(e,selected)!;latest.current.move({...e.bounds,height:e.text!.news?t.region.y+height+e.text!.region.padding:height});}else patch({height,heightMode:"MANUAL"});}}/></label>
  {selected!=="body"?<button onClick={()=>patch({heightMode:"AUTO"})}>Fit text height</button>:null}
  {target.kind==="caption"?<select aria-label="Text box toolbar caption tint" value={captionTints.find(t=>t.background===target.region.style.backgroundColor)?.id??"custom"} onChange={e=>{const t=captionTints.find(t=>t.id===e.target.value);if(t)patch({padding:Math.max(2.5,target.region.padding),style:{...target.region.style,backgroundColor:t.background,textColor:t.text}});}}><option value="custom">Caption tint</option>{captionTints.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>:null}
  <details><summary>More formatting</summary><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
  <label style={field}>Tracking<input aria-label="Text box toolbar tracking" type="number" min={-2} max={2} step={.05} value={target.region.style.letterSpacing} onChange={e=>{const n=Number(e.target.value);if(n>=-2&&n<=2)style({letterSpacing:n});}}/></label>
  <label style={field}>Word spacing<input aria-label="Text box toolbar word spacing" type="number" min={0} max={5} step={.1} placeholder="Auto" value={target.region.style.wordSpacing==="auto"?"":target.region.style.wordSpacing} onChange={e=>{const n=Number(e.target.value);if(n>=0&&n<=5)style({wordSpacing:e.target.value===""?"auto":n});}}/></label>
  <label style={field}>Text width (%)<input aria-label="Text box toolbar text width" type="number" min={target.kind==="body"?96:85} max={target.kind==="body"?104:115} value={target.region.style.textWidth} onChange={e=>{const n=Number(e.target.value);if(n>=(target.kind==="body"?96:85)&&n<=(target.kind==="body"?104:115))style({textWidth:n});}}/></label>
  <label style={field}>Border width (pt)<input aria-label="Text box toolbar border width" type="number" min={0} max={5} step={.1} value={selected==="body"?element.style.borderWidth:target.region.borderWidth??0} onChange={ev=>{const n=Number(ev.target.value);if(n<0||n>5)return;if(selected==="body"){const e=latest.current.element;latest.current.change({...e,style:{...e.style,borderWidth:n}});}else patch({borderWidth:n});}}/></label>
  <label style={field}>Corners (pt)<input aria-label="Text box toolbar corner radius" type="number" min={0} max={100} value={selected==="body"?element.style.radius:target.region.cornerRadius??0} onChange={ev=>{const n=Number(ev.target.value);if(n<0||n>100)return;if(selected==="body"){const e=latest.current.element;latest.current.change({...e,style:{...e.style,radius:n}});}else patch({cornerRadius:n});}}/></label>
  </div></details>
  <button aria-label="Text box toolbar border" aria-pressed={element.style.borderWidth>0} onClick={()=>{const e=latest.current.element;latest.current.change({...e,style:{...e.style,borderWidth:e.style.borderWidth>0?0:.5}});}}>Border {element.style.borderWidth>0?"On":"Off"}</button>
  <button aria-label="Close text box toolbar" onClick={()=>{exit();setOpen(false);}}>×</button>
 </div></SandboxFloatingToolbar>:null}
 {notice?<p role="alert" style={{position:"absolute",top:-60,left:0,maxWidth:420,pointerEvents:"auto",padding:6,background:"#fff2d3",color:"#733f10",font:"12px Arial"}} onClick={()=>setNotice("")}>{notice}</p>:null}
 </div>;
}
