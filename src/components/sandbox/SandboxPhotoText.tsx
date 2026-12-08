"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {Group} from "react-konva";
import {ArticleBox} from "@/components/editor/ArticleBox";
import {composeSimpleSandboxText} from "@/lib/sandbox/textBox";
import {textBoxInlineParts} from "@/lib/sandbox/textBoxEditing";
import {composePhotoTextLayers,createPhotoText,placePhotoText,safePhotoTextRegion,photoTextElement,resolvePhotoText,updatePhotoText,type PhotoTextOverlay,type PhotoTextPreset} from "@/lib/sandbox/photoText";
import {newId} from "@/lib/sandbox/model";
import type {ArticleBoxModel} from "@/types/editor";
import type {SemanticRegion} from "@/lib/sandbox/regions";
import SandboxInlineEditor,{type InlinePart} from "./SandboxInlineEditor";
import RegionFields from "./SandboxTextRegionFields";
import styles from "./sandbox.module.css";

type PhotoProps={ownerId:string;bounds:ArticleBoxModel;overlays:PhotoTextOverlay[]};
type EditProps=PhotoProps&{disabled:boolean;selected:string;select:(id:string)=>void;change:(overlays:PhotoTextOverlay[])=>void};
const ignore=()=>{};
export function PhotoTextPreview({ownerId,bounds,overlays,editing}:{editing?:string}&PhotoProps){
 const layers=useMemo(()=>composePhotoTextLayers(overlays,bounds,ownerId,composeSimpleSandboxText),[overlays,bounds,ownerId]);
 return <Group listening={false} clipX={bounds.x} clipY={bounds.y} clipWidth={bounds.width} clipHeight={bounds.height}>{layers.map(layer=>{
  const layout=layer.overlayId===editing?{...layer.layout,headline:{...layer.layout.headline,lineBoxes:[],text:""}}:layer.layout;
  return <ArticleBox key={layer.id} articleBox={layer.story} layout={layout} selected={false} selectedObjectType="body" interactionEnabled={false} contentMode showCompositionOverlays={false} onSelect={ignore} onSelectObject={ignore} onEditObject={ignore} onContextMenu={ignore} onMove={ignore} onResize={ignore}/>;
 })}</Group>;
}
function PhotoCopy({overlay,change}:{overlay:PhotoTextOverlay;change:(copy:string)=>void}){
 const [value,setValue]=useState(overlay.copy);useEffect(()=>setValue(overlay.copy),[overlay.copy]);
 return <label className={styles.field}>Text on this photograph<textarea id={"photo-text-copy-"+overlay.id} aria-label="Photo overlay text" rows={4} maxLength={5000} value={value} placeholder="Type a headline, highlights or any text over the image" onChange={e=>setValue(e.target.value)} onBlur={()=>{if(value!==overlay.copy)change(value);}}/></label>;
}
export function PhotoTextControls({ownerId,bounds,overlays,disabled,selected,select,change}:EditProps){
 const target=overlays.find(o=>o.id===selected)??overlays[0],r=target?resolvePhotoText(target,bounds):null;
 const [notice,setNotice]=useState("");
 const update=(patch:Partial<Pick<PhotoTextOverlay,"copy"|"region">>)=>{if(target&&!disabled)change(updatePhotoText(overlays,target.id,bounds,patch));};
 const setRegion=(region:SemanticRegion)=>{
  const next=resolvePhotoText({...target!,referenceWidth:bounds.width,referenceHeight:bounds.height,region},bounds),geometry=r&&(["x","y","width","height"]as const).some(k=>r[k]!==next[k])||!!r&&!r.visible&&next.visible;
  const safe=geometry?safePhotoTextRegion(next,bounds,overlays.filter(o=>o.id!==target!.id),!!r&&(r.width!==next.width||r.height!==next.height)):next;
  if(!safe){setNotice("No clear space is available here. Move or resize another text layer first.");return;}setNotice("");update({region:safe});
 };
 const add=(preset:PhotoTextPreset)=>{if(disabled||overlays.length>=12)return;try{const next=placePhotoText(createPhotoText(newId(),bounds,preset),bounds,overlays);change([...overlays,next]);select(next.id);setNotice("");requestAnimationFrame(()=>document.getElementById("photo-text-copy-"+next.id)?.focus());}catch(error){setNotice((error as Error).message);}};
 return <section aria-label="Text over image options" data-photo-text-owner={ownerId}><h3>Text over image / फोटो पर टेक्स्ट</h3>
 <p className={styles.helper}>Place editable text directly on the photograph. It stays attached when the photo moves or resizes. Body text continues to wrap around the photo.</p>
 <div className={styles.inline}><button type="button" disabled={disabled||overlays.length>=12} onClick={()=>add("headline")}>+ Text over image</button><button type="button" disabled={disabled||overlays.length>=12} onClick={()=>add("left")}>+ Left highlights</button><button type="button" disabled={disabled||overlays.length>=12} onClick={()=>add("bottom")}>+ Bottom strip</button></div>
 {target&&r?<><label className={styles.field}>Text layer<select aria-label="Photo text layer" value={target.id} onChange={e=>select(e.target.value)}>{overlays.map((o,i)=><option key={o.id} value={o.id}>{i+1}. {o.copy.trim().slice(0,35)||"Empty text over image"}{o.locked?" (locked)":""}</option>)}</select></label>
 <fieldset disabled={disabled||target.locked} style={{border:0,padding:0,margin:0}}><PhotoCopy key={target.id} overlay={target} change={copy=>update({copy})}/><RegionFields region={r} disabled={disabled||!!target.locked} change={setRegion}/>
 {r.style.backgroundColor!=="none"?<label className={styles.field}>Background opacity (%)<input aria-label="Photo text background opacity" type="number" min={0} max={100} value={r.style.backgroundOpacity} onChange={e=>{const v=Number(e.target.value);if(v>=0&&v<=100)setRegion({...r,style:{...r.style,backgroundOpacity:v}});}}/></label>:null}
 <label className={styles.toggle}><input aria-label="Photo text automatic fit" type="checkbox" checked={r.autoFit} onChange={e=>setRegion({...r,autoFit:e.target.checked})}/>Fit text inside its box</label>
 {(["x","y","width","height"] as const).map(key=><label key={key} className={styles.field}>{key} inside photo (pt)<input aria-label={`Photo text ${key}`} type="number" min={key==="width"||key==="height"?1:0} max={key==="x"||key==="width"?bounds.width:bounds.height} value={Number(r[key].toFixed(2))} onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v)&&(key==="width"||key==="height"?v>=1:v>=0))setRegion({...r,[key]:v});}}/></label>)}
 <label className={styles.toggle}><input aria-label="Show photo text" type="checkbox" checked={r.visible} onChange={e=>setRegion({...r,visible:e.target.checked})}/>Show this text layer</label></fieldset>
 <label className={styles.toggle}><input aria-label="Lock photo text" type="checkbox" disabled={disabled} checked={!!target.locked} onChange={e=>change(overlays.map(o=>o.id===target.id?{...o,locked:e.target.checked}:o))}/>Lock this text layer</label>
 <button type="button" disabled={disabled||target.locked} onClick={()=>{change(overlays.filter(o=>o.id!==target.id));select("");}}>Remove this text layer</button>
 <p className={styles.helper}>Drag a text frame on the photo; drag its corner to resize. Frames stop at other lettering so the text stays separate. Double-click or press Enter to type directly. Choose a text colour or a background strip that is easy to read against the photo.</p></>:null}
 {notice?<p role="alert">{notice}</p>:null}</section>;
}
type InlineState={id:string;text:string;parts:InlinePart[];origin:{x:number;y:number};click:{x:number;y:number}};
export function PhotoTextHandles({ownerId,bounds,overlays,disabled,selected,select,change,zoom,onEditing}:EditProps&{zoom:number;onEditing:(id:string|null)=>void}){
 const [ghost,setGhost]=useState<{id:string;region:SemanticRegion}|null>(null),[editing,setEditing]=useState<InlineState|null>(null);
 const [uncommitted,setUncommitted]=useState<{id:string;copy:string}|null>(null),[notice,setNotice]=useState("");
 const drag=useRef<{id:string;x:number;y:number;region:SemanticRegion;resize:boolean}|null>(null),raf=useRef(0),latest=useRef({overlays,bounds,change});latest.current={overlays,bounds,change};
 const exit=()=>{setEditing(null);onEditing(null);};
 useEffect(()=>()=>{cancelAnimationFrame(raf.current);onEditing(null);},[]);
 useEffect(()=>{if(editing&&(disabled||selected!==editing.id||!overlays.some(o=>o.id===editing.id&&!o.locked&&o.region.visible&&o.copy===editing.text)))exit();},[overlays,selected,disabled]);
 const begin=(o:PhotoTextOverlay,event?:{clientX:number;clientY:number})=>{
  if(disabled||o.locked)return;select(o.id);const e=composePhotoTextLayers([o],bounds,ownerId,composeSimpleSandboxText)[0]?.element??photoTextElement(o,bounds,ownerId),r=resolvePhotoText(o,bounds);
  const node=Array.from(document.querySelectorAll<HTMLElement>("[data-photo-text-handle]")).find(node=>node.dataset.photoTextHandle===o.id),rect=node?.getBoundingClientRect();
  setEditing({id:o.id,text:o.copy,parts:textBoxInlineParts(e,"body"),origin:{x:r.x,y:r.y},click:{x:event?.clientX??(rect?.left??0)+4,y:event?.clientY??(rect?.top??0)+4}});onEditing(o.id);
 };
 const start=(ev:React.PointerEvent,o:PhotoTextOverlay,resize=false)=>{if(disabled||o.locked)return;ev.preventDefault();ev.stopPropagation();ev.currentTarget.setPointerCapture(ev.pointerId);select(o.id);drag.current={id:o.id,x:ev.clientX,y:ev.clientY,region:resolvePhotoText(o,bounds),resize};};
 const proposed=(ev:React.PointerEvent)=>{const d=drag.current!,b=latest.current.bounds,r=d.region,dx=(ev.clientX-d.x)/zoom,dy=(ev.clientY-d.y)/zoom;
  const next=d.resize?{...r,width:Math.max(1,Math.min(b.width-r.x,r.width+dx)),height:Math.max(1,Math.min(b.height-r.y,r.height+dy))}:{...r,x:Math.max(0,Math.min(b.width-r.width,r.x+dx)),y:Math.max(0,Math.min(b.height-r.height,r.y+dy))};return safePhotoTextRegion(next,b,latest.current.overlays.filter(o=>o.id!==d.id),d.resize)??r;
 };
 const moving=(ev:React.PointerEvent)=>{if(!drag.current)return;const id=drag.current.id,r=proposed(ev);cancelAnimationFrame(raf.current);raf.current=requestAnimationFrame(()=>setGhost({id,region:r}));};
 const finish=(ev:React.PointerEvent)=>{const d=drag.current;if(!d)return;cancelAnimationFrame(raf.current);if(Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>2){const v=latest.current;v.change(updatePhotoText(v.overlays,d.id,v.bounds,{region:proposed(ev)}));}drag.current=null;setGhost(null);};
 const key=(ev:React.KeyboardEvent,o:PhotoTextOverlay)=>{
  if(["Enter","F2"].includes(ev.key)){ev.preventDefault();ev.stopPropagation();begin(o);}
  else if(ev.key.startsWith("Arrow")){
   ev.preventDefault();ev.stopPropagation();if(o.locked)return;const v=latest.current,r=resolvePhotoText(o,v.bounds),step=ev.shiftKey?10:1;
   const region=resolvePhotoText({...o,referenceWidth:v.bounds.width,referenceHeight:v.bounds.height,region:{...r,x:r.x+(ev.key==="ArrowRight"?step:ev.key==="ArrowLeft"?-step:0),y:r.y+(ev.key==="ArrowDown"?step:ev.key==="ArrowUp"?-step:0)}},v.bounds);
   const safe=safePhotoTextRegion(region,v.bounds,v.overlays.filter(p=>p.id!==o.id));if(safe)v.change(updatePhotoText(v.overlays,o.id,v.bounds,{region:safe}));
  }
 };
 if(disabled)return null;
 return <div aria-label="Text over image handles" style={{position:"absolute",left:bounds.x*zoom,top:bounds.y*zoom,width:bounds.width*zoom,height:bounds.height*zoom,pointerEvents:"none",zIndex:9}} onKeyDown={ev=>{if(["Delete","Backspace"].includes(ev.key))ev.stopPropagation();}}>
 <button type="button" aria-label="Add text over selected image" disabled={overlays.length>=12} style={{position:"absolute",left:0,top:-30,pointerEvents:"auto",zIndex:20,padding:"4px 8px",font:"12px Arial",background:"#087d84",color:"#ffffff",border:"1px solid #06666c",borderRadius:3,whiteSpace:"nowrap"}} onPointerDown={ev=>ev.stopPropagation()} onClick={ev=>{ev.stopPropagation();try{const v=latest.current,next=placePhotoText(createPhotoText(newId(),v.bounds),v.bounds,v.overlays);v.change([...v.overlays,next]);select(next.id);setNotice("");requestAnimationFrame(()=>document.getElementById("photo-text-copy-"+next.id)?.focus());}catch(error){setNotice((error as Error).message);}}}>+ Text over image / फोटो पर टेक्स्ट</button>
 {overlays.filter(o=>o.region.visible).map(o=>{const r=ghost?.id===o.id?ghost.region:resolvePhotoText(o,bounds),chosen=selected===o.id;return <div key={o.id} data-photo-text-handle={o.id} role="button" tabIndex={0} aria-label={`Select text over image ${overlays.indexOf(o)+1}`} aria-pressed={chosen} title="Text over image: drag or use arrow keys to move; double-click to edit" style={{position:"absolute",left:r.x*zoom,top:r.y*zoom,width:r.width*zoom,height:r.height*zoom,border:chosen?"1.5px solid #008cff":"1px dashed #008cff88",boxSizing:"border-box",zIndex:chosen?2:1,pointerEvents:"auto",cursor:o.locked?"default":"move"}} onClick={ev=>{ev.stopPropagation();select(o.id);}} onDoubleClick={ev=>begin(o,ev)} onKeyDown={ev=>key(ev,o)} onPointerDown={ev=>start(ev,o)} onPointerMove={moving} onPointerUp={finish} onPointerCancel={()=>{drag.current=null;setGhost(null);}}>
  {chosen?<span style={{position:"absolute",top:-17,left:0,font:"11px Arial",background:"#eff8ff",color:"#0067b9",whiteSpace:"nowrap",pointerEvents:"none"}}>Text over image{o.locked?" · locked":" · double-click to edit"}</span>:null}
  {chosen&&!o.locked?<button type="button" aria-label="Resize text over image" style={{position:"absolute",bottom:-5,right:-5,width:12,height:12,padding:0,border:"1px solid #0067b9",background:"#fff",cursor:"nwse-resize"}} onClick={ev=>ev.stopPropagation()} onPointerDown={ev=>start(ev,o,true)} onPointerMove={moving} onPointerUp={finish}/>:null}
 </div>;})}
 {editing?<div style={{position:"absolute",inset:0,overflow:"hidden",pointerEvents:"none"}}><SandboxInlineEditor key={editing.id} {...editing} literalCopy zoom={zoom} onExit={exit} onCommit={copy=>{const v=latest.current;if(copy.length<=5000)v.change(updatePhotoText(v.overlays,editing.id,v.bounds,{copy}));else setUncommitted({id:editing.id,copy});}}/></div>:null}
 {notice?<p role="alert" style={{position:"absolute",top:-90,left:0,width:320,padding:6,font:"12px Arial",background:"#fff2d3",color:"#733f10",pointerEvents:"auto",zIndex:21}} onClick={()=>setNotice("")}>{notice}</p>:null}
 {uncommitted?<aside role="alert" style={{position:"absolute",top:0,left:0,width:320,maxHeight:350,overflow:"auto",padding:8,background:"#fff2d3",color:"#733f10",pointerEvents:"auto",zIndex:20}}>Keep photo lettering within 5,000 characters. Your complete typed copy is retained here. Shorten it before applying, or copy it into the body text.<textarea aria-label="Retained photo text" rows={6} value={uncommitted.copy} onChange={e=>setUncommitted({...uncommitted,copy:e.target.value})}/><button disabled={uncommitted.copy.length>5000||!overlays.some(o=>o.id===uncommitted.id&&!o.locked)} onClick={()=>{const v=latest.current;v.change(updatePhotoText(v.overlays,uncommitted.id,v.bounds,{copy:uncommitted.copy}));setUncommitted(null);}}>Apply shortened text</button></aside>:null}
 </div>;
}
