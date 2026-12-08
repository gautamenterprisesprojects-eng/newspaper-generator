"use client";
import {useState} from "react";
import SandboxFloatingToolbar,{type ToolbarAnchor} from "./SandboxFloatingToolbar";
import SandboxSemanticToolbar from "./SandboxSemanticToolbar";
import SandboxControlsPanel,{SandboxBoundaryDock} from "./SandboxControlsPanel";
import {BoxBoundaryControls,ImageShapeControls} from "./SandboxSemanticControls";
import SandboxImageCropControls from "./SandboxImageCropControls";
import {contextualKind} from "@/lib/sandbox/contextualTools";
import {newsLinkChildren,containsNewsChild,linkContainedNews,clearNewsLink,unlinkNews,newsOwner} from "@/lib/sandbox/newsLink";
import {NEWSWIRE_CATEGORIES} from "@/lib/newswire";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";

type Props={document:SandboxDocument;selected:SandboxElement[];anchor:()=>ToolbarAnchor|null;change:(d:SandboxDocument)=>void;patch:(id:string,p:Partial<SandboxElement>)=>void;select:(ids:string[])=>void;remove:()=>void;replace:()=>void;more:()=>void;editText?:(id:string)=>void};
export default function SandboxContextToolbar(p:Props){
 const kind=contextualKind(p.selected),e=p.selected[0],[includeNative,setIncludeNative]=useState(false);if(!e||!kind)return null;
 if(kind==="text")return <>{e.semantic?<SandboxSemanticToolbar key={e.id} element={e} anchor={p.anchor} onEdit={()=>p.editText?p.editText(e.id):p.more()} change={v=>p.patch(e.id,v)} onClose={()=>p.select([])}/>:null}<SandboxBoundaryDock element={e} disabled={e.locked} change={v=>p.patch(e.id,v)}/></>;
 const patch=(v:Partial<SandboxElement>)=>p.patch(e.id,v),members=newsLinkChildren(p.document,e.id),disabled=e.locked;
 const lock=()=>{const ids=new Set(p.selected.map(v=>v.id)),locked=!p.selected.every(v=>v.locked);p.change({...p.document,elements:p.document.elements.map(v=>ids.has(v.id)?{...v,locked}:v)});};
 const label=kind==="newsLink"?"Link Khabar controls":kind==="image"?"Image Box controls":kind==="exclusion"?"Text Exclusion controls":kind==="container"?"Article Frame controls":kind==="selection"?"Selection controls":"Element controls";
 return <><SandboxFloatingToolbar key={p.selected.map(v=>v.id).join(":")} anchor={p.anchor} label={label} initialPanel={kind==="container"}><div role="toolbar" aria-label={label} style={{background:"white",border:"1px solid #a7bebd",padding:8,borderRadius:5,color:"#173d46",maxWidth:660}}>
 <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><strong>{kind==="selection"?`${p.selected.length} selected`:e.name}</strong><button onClick={lock}>{p.selected.every(v=>v.locked)?"Unlock":"Lock"}</button><button disabled={p.selected.every(v=>v.locked)||kind==="newsLink"&&members.some(v=>v.locked)} title={kind==="newsLink"&&members.some(v=>v.locked)?"Unlock linked fields before deleting their group.":undefined} onClick={p.remove}>Delete</button><button onClick={p.more}>More / Properties</button></div>

 {kind==="container"?<><label>Background<input aria-label="Container background" type="color" value={e.article!.appearance?.backgroundColor??e.style.fill} onChange={ev=>patch({style:{...e.style,fill:ev.target.value},article:{...e.article!,appearance:{...e.article!.appearance,backgroundColor:ev.target.value}}})}/></label><label>Padding (pt)<input aria-label="Container padding" type="number" min={0} max={100} placeholder="Auto" value={e.article!.padding==="auto"?"":e.article!.padding} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=100)patch({article:{...e.article!,padding:ev.target.value===""?"auto":n}});}}/></label><label>Category<select aria-label="Container category" value={e.article!.category} onChange={ev=>patch({article:{...e.article!,category:ev.target.value}})}>{["Any",...NEWSWIRE_CATEGORIES].map(c=><option key={c}>{c}</option>)}</select></label></>:null}
 {kind==="image"?<button onClick={p.replace}>Replace / select image</button>:null}
 {kind==="decoration"?<><label>Background<input aria-label="Element background" type="color" value={e.style.fill} onChange={ev=>patch({style:{...e.style,fill:ev.target.value}})}/></label></>:null}
 </div></SandboxFloatingToolbar>
 <SandboxControlsPanel label={`${label} properties`}>
 {kind==="newsLink"?<><p>Invisible news group ? {members.length} linked fields</p><div style={{display:"flex",gap:5,flexWrap:"wrap"}}><button onClick={()=>p.change(linkContainedNews(p.document,e.id,includeNative))}>Link contained elements</button><button onClick={()=>p.change(linkContainedNews(p.document,e.id,includeNative))}>Refresh links</button><button onClick={()=>p.change(clearNewsLink(p.document,e.id))}>Clear group</button><button disabled={!members.length} onClick={()=>p.select(members.map(v=>v.id))}>Show linked elements</button></div>
 <label><input type="checkbox" checked={includeNative} onChange={ev=>setIncludeNative(ev.target.checked)}/>Explicitly include Article Frame children</label><br/>
 <label><input type="checkbox" checked={e.article!.newsLink!.moveTogether??false} onChange={ev=>patch({article:{...e.article!,newsLink:{...e.article!.newsLink!,moveTogether:ev.target.checked}}})}/>Move linked elements together</label>
 <label>Category<select aria-label="Link Khabar category" value={e.article!.category} onChange={ev=>patch({article:{...e.article!,category:ev.target.value}})}>{["Any",...NEWSWIRE_CATEGORIES].map(c=><option key={c}>{c}</option>)}</select></label>
 <details><summary>Linked fields</summary>{members.map(c=><div key={c.id}><button onClick={()=>p.select([c.id])}>{c.name}</button>{!containsNewsChild(e,c)?<span role="status">Outside boundary; still linked.</span>:null}<button aria-label={`Unlink ${c.name}`} disabled={c.locked} onClick={()=>p.change(unlinkNews(p.document,new Set([c.id]),e.id))}>Unlink</button></div>)}</details></>:null}
 {(kind==="image"||kind==="exclusion"||kind==="container"||kind==="decoration")?<BoxBoundaryControls element={e} disabled={disabled} change={patch}/>:null}
 {(kind==="image"||kind==="exclusion")?<ImageShapeControls element={e} document={p.document} disabled={disabled} change={patch} changeDocument={p.change}/>:null}
 {kind==="image"?<SandboxImageCropControls element={e} document={p.document} change={p.change} disabled={disabled}/>:null}
 {kind==="container"?<p>{p.document.elements.filter(v=>newsOwner(v)===e.id).length} owned fields</p>:null}
 {kind==="selection"?<p>Select one box to edit its border and corners.</p>:null}
 </SandboxControlsPanel></>;
}
