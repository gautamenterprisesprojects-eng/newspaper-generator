"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {addTextBoxPart,enableTextBoxNews,normaliseTextBoxNews,textBoxColumnAvailable,textBoxPartName,updateTextBoxNews,updateTextBoxPart,type TextBoxPartKind} from "@/lib/sandbox/textBoxModel";
import {composeSandboxText} from "@/lib/sandbox/textBox";
import {captionTints} from "@/lib/sandbox/newspaperStyle";
import type {SemanticRegion} from "@/lib/sandbox/regions";
import type {SandboxElement} from "@/lib/sandbox/types";
import {textBoxRectUnion} from "@/lib/sandbox/textBoxModel";
import styles from "./sandbox.module.css";
import RegionFields from "./SandboxTextRegionFields";
import {PhotoTextControls} from "./SandboxPhotoText";

export type TextNewsProps={element:SandboxElement;disabled:boolean;change:(e:SandboxElement)=>void;selected:string;select:(id:string)=>void;newspaper?:string;place?:string;photoTextSelected?:string;selectPhotoText?:(id:string)=>void};
function CopyField({value,change,label,placeholder}:{value:string;change:(v:string)=>void;label:string;placeholder?:string}){
 const [copy,setCopy]=useState(value);useEffect(()=>setCopy(value),[value]);
 return <label className={styles.field}>{label}<textarea aria-label={label} rows={6} maxLength={50000} value={copy} placeholder={placeholder} onChange={e=>setCopy(e.target.value)} onBlur={()=>{if(copy!==value)change(copy);}}/></label>;
}
export function TextNewsActions({element,disabled,change,select,newspaper,place}:TextNewsProps){
 const images=useRef<HTMLInputElement>(null),[notice,setNotice]=useState(""),[loading,setLoading]=useState(false),latest=useRef({element,change}),mounted=useRef(true);latest.current={element,change};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const space=(e:SandboxElement)=>{const result=composeSandboxText(e);return {top:result.bodyTop,occupied:result.resolved.filter(r=>["fact","image"].includes(r.kind)).map(r=>{const caption=result.resolved.find(c=>c.id===r.id+":caption"),box=caption?textBoxRectUnion(r.region,{...caption.region,height:Math.max(32,caption.region.height)}):r.region;return {...box,y:box.y-result.bodyTop};})};};
 const add=(kind:TextBoxPartKind)=>{try{
  const base=enableTextBoxNews(element),room=space(base),r=addTextBoxPart(base,kind,room.top,undefined,room.occupied);
  if(kind==="byline"&&newspaper&&!base.text!.news!.parts.some(p=>p.kind==="byline"))r.element=updateTextBoxPart(r.element,r.id,{copy:[newspaper,place].filter(Boolean).join(" • ")});
  change(r.element);select(r.id);setNotice("");
 }catch(e){setNotice((e as Error).message);}};
 const upload=async(files:FileList|null)=>{
  if(!files?.length||disabled||loading)return;setLoading(true);setNotice("");
  try{
   if((latest.current.element.text?.news?.parts.filter(p=>p.kind==="image").length??0)+files.length>12)throw Error("Up to 12 image boxes can be added inside one text box.");
   const sources=[];for(const file of Array.from(files)){
    if(!["image/png","image/jpeg"].includes(file.type)||file.size>2_500_000)throw Error("Choose PNG/JPEG images smaller than 2.5 MB each.");
    const bitmap=await createImageBitmap(file);try{if(bitmap.width*bitmap.height>40_000_000)throw Error("This image exceeds 40 megapixels.");}finally{bitmap.close();}
    const dataUrl=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error("The photograph could not be read."));r.readAsDataURL(file);});sources.push({dataUrl,name:file.name.slice(0,250)});
   }
   if(!mounted.current)return;const current=latest.current.element;if(current.id!==element.id||current.locked)throw Error("Select the original text box again.");
   let next=enableTextBoxNews(current),id="body";
   for(const source of sources){const room=space(next),added=addTextBoxPart(next,"image",room.top,source,room.occupied);next=added.element;id=added.id;}
   latest.current.change(next);select(id);
  }catch(e){setNotice((e as Error).message);}finally{setLoading(false);if(images.current)images.current.value="";}
 };
 return <section><h3>Add inside this text box</h3><div className={styles.inline}>{(["headline","subheadline","byline","fact"] as const).map(kind=><button key={kind} disabled={disabled||loading} onClick={()=>add(kind)} aria-label={`Add text box ${kind}`}>+ {kind==="fact"?"Fact / text":kind[0].toUpperCase()+kind.slice(1)}</button>)}<button disabled={disabled||loading} onClick={()=>images.current?.click()}>{loading?"Reading images…":"+ Image boxes"}</button><input ref={images} aria-label="Add text box images" hidden type="file" multiple accept="image/png,image/jpeg" disabled={disabled||loading} onChange={e=>void upload(e.target.files)}/></div><p className={styles.helper}>Add several photographs at once. Select each component to edit its copy, colour, size or caption. Drag the outer box to move everything together.</p>{notice?<p role="alert">{notice}</p>:null}</section>;
}
export function RichTextNewsProperties(props:TextNewsProps){
 const {element:e,disabled,change,selected,select}=props,text=e.text!,n=normaliseTextBoxNews(e),caption=selected.endsWith(":caption"),id=caption?selected.slice(0,-8):selected,part=n.parts.find(p=>p.id===id),active=part?selected:"body",body=active==="body";
 const result=useMemo(()=>composeSandboxText(e),[e]),[notice,setNotice]=useState(""),replacement=useRef<HTMLInputElement>(null),[loading,setLoading]=useState(false),latest=useRef(e),mounted=useRef(true);latest.current=e;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const region=body?text.region:caption?part!.image!.captionRegion:part!.region;
 const setRegion=(r:SemanticRegion)=>body?change({...e,text:{...text,region:r}}):change(updateTextBoxPart(e,part!.id,{region:r},caption));
 const geometry=(key:"x"|"y"|"width"|"height",value:number)=>{
  if(!Number.isFinite(value)||(key==="width"||key==="height")&&value<8)return;
  const r={...region,[key]:value,[`${key}Mode`]:"MANUAL" as const},next=updateTextBoxPart(e,part!.id,{region:r},caption),issues=composeSandboxText(next).issues.filter(i=>/overlaps|inside the text box/.test(i));
  if(issues.length){setNotice(issues[0]);return;}setNotice("");change(next);
 };
 const replace=async(file?:File)=>{if(!file||!part?.image||disabled||part.locked||loading)return;setLoading(true);const targetId=part.id,ownerId=e.id;try{
  if(file.size>2_500_000||!["image/png","image/jpeg"].includes(file.type))throw Error("Use a PNG/JPEG smaller than 2.5 MB.");
  const bitmap=await createImageBitmap(file);try{if(bitmap.width*bitmap.height>40_000_000)throw Error("This image exceeds 40 megapixels.");}finally{bitmap.close();}
  const dataUrl=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(Error("The photograph could not be read."));r.readAsDataURL(file);});
  if(!mounted.current)return;const current=latest.current,p=normaliseTextBoxNews(current).parts.find(p=>p.id===targetId);if(current.id!==ownerId||current.locked||!p?.image||p.locked)throw Error("The selected image changed. Select it again.");
  change(updateTextBoxPart(current,targetId,{image:{...p.image,dataUrl,name:file.name.slice(0,250)}}));setNotice("");
 }catch(error){setNotice((error as Error).message);}finally{setLoading(false);if(replacement.current)replacement.current.value="";}};
 return <><TextNewsActions {...props}/><section><h3>Text box contents</h3><label className={styles.field}>Select component<select aria-label="Text box component" value={active} onChange={ev=>select(ev.target.value)}><option value="body">Body text</option>{n.parts.flatMap((p,i)=>[<option key={p.id} value={p.id}>{textBoxPartName(p)} {i+1}</option>,...(p.image?.captionEnabled?[<option key={p.id+":caption"} value={p.id+":caption"}>Image {i+1} caption</option>]:[])])}</select></label>
 <fieldset disabled={disabled||!!part?.locked} style={{border:0,padding:0,margin:0}}>
 {body?<><CopyField label="Text box copy" value={text.copy} change={copy=>change({...e,text:{...text,copy}})}/><label className={styles.field}>Body columns<select aria-label="Text box body columns" value={n.columns} onChange={ev=>change(updateTextBoxNews(e,{columns:Number(ev.target.value)}))}>{Array.from({length:8},(_,i)=>i+1).map(v=><option key={v} disabled={!textBoxColumnAvailable(e,v)}>{v}</option>)}</select></label><label className={styles.field}>Column gutter (pt)<input aria-label="Text box column gutter" type="number" min={0} max={30} value={n.gutter} onChange={ev=>{const v=Number(ev.target.value);if(v>=0&&v<=30&&textBoxColumnAvailable(e,n.columns,v))change(updateTextBoxNews(e,{gutter:v}));}}/></label></>:part?.image&&!caption?<><p>{part.image.name}</p><button disabled={loading} onClick={()=>replacement.current?.click()}>{loading?"Reading image…":"Replace this image"}</button><input ref={replacement} aria-label="Replace text box image" hidden type="file" accept="image/png,image/jpeg" onChange={ev=>void replace(ev.target.files?.[0])}/><label className={styles.toggle}><input aria-label="Image caption enabled" type="checkbox" checked={part.image.captionEnabled} onChange={ev=>change(updateTextBoxPart(e,part.id,{image:{...part.image!,captionEnabled:ev.target.checked}}))}/>Attached caption</label>{part.image.captionEnabled?<button onClick={()=>select(part.id+":caption")}>Edit image caption</button>:null}</>:<CopyField key={active} label="Text box component copy" placeholder={part?.kind==="byline"?"Newspaper • Place":undefined} value={caption?part!.image!.caption:part!.copy} change={copy=>change(updateTextBoxPart(e,part!.id,{copy},caption))}/>}
 {part?.image&&!caption?<PhotoTextControls ownerId={e.id+":"+part.id} bounds={result.resolved.find(r=>r.id===part.id)?.region??part.region} overlays={part.image.textOverlays??[]} disabled={disabled||!!part.locked} selected={props.photoTextSelected??""} select={props.selectPhotoText??(()=>{})} change={textOverlays=>change(updateTextBoxPart(e,part.id,{image:{...part.image!,textOverlays}}))}/>:null}
 {(!part?.image||caption||body)?<RegionFields region={region} change={setRegion} disabled={disabled||!!part?.locked}/>:null}
 {part?.kind==="headline"?<label className={styles.field}>Maximum headline lines<select aria-label="Text box headline lines" value={region.maxLines==="auto"?3:region.maxLines} onChange={ev=>setRegion({...region,maxLines:Number(ev.target.value)})}>{[1,2,3,4,5,6].map(v=><option key={v}>{v}</option>)}</select></label>:null}
 {caption?<label className={styles.field}>Caption tint<select aria-label="Text box caption tint" value={captionTints.find(t=>t.background===region.style.backgroundColor)?.id??"custom"} onChange={ev=>{const tint=captionTints.find(t=>t.id===ev.target.value);if(tint)setRegion({...region,padding:Math.max(2.5,region.padding),style:{...region.style,backgroundColor:tint.background,textColor:tint.text}});}}><option value="custom">Custom</option>{captionTints.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>:null}
 {!body?<><h3>Component size and position</h3>{([...(part?.kind==="fact"||part?.kind==="image"&&!caption?["x","y","width"]:[]),"height"] as ("x"|"y"|"width"|"height")[]).map(key=><label className={styles.field} key={key}>{key}{key==="y"?" from body top":""} (pt)<input aria-label={`Component ${key}`} type="number" min={key==="width"||key==="height"?8:0} value={key==="height"&&region.heightMode==="AUTO"?Number((result.resolved.find(r=>r.id===active)?.region.height??region.height).toFixed(2)):region[key]} onChange={ev=>geometry(key,Number(ev.target.value))}/></label>)}{!(part?.image&&!caption)?<label className={styles.toggle}><input aria-label="Automatic component height" type="checkbox" checked={region.heightMode==="AUTO"} onChange={ev=>setRegion({...region,heightMode:ev.target.checked?"AUTO":"MANUAL"})}/>Automatic height</label>:null}{!caption&&["image","fact"].includes(part?.kind??"")?<label className={styles.toggle}><input aria-label="Automatic component position" type="checkbox" checked={region.yMode==="AUTO"} onChange={ev=>setRegion({...region,yMode:ev.target.checked?"AUTO":"MANUAL"})}/>Follow growing components above</label>:null}</>:null}</fieldset>
 {part?<><label className={styles.toggle}><input aria-label="Lock text box component" type="checkbox" disabled={disabled} checked={!!part.locked} onChange={ev=>change(updateTextBoxNews(e,{parts:n.parts.map(p=>p.id===part.id?{...p,locked:ev.target.checked}:p)}))}/>Lock component</label><button disabled={disabled||part.locked} onClick={()=>{change(updateTextBoxNews(e,{parts:n.parts.filter(p=>p.id!==part.id)}));select("body");}}>Remove this component</button></>:null}
 {notice?<p role="alert">{notice}</p>:null}{result.issues.map(issue=><p role="alert" key={issue}>{issue}</p>)}</section><section><h3>Whole text box</h3><label className={styles.toggle}><input aria-label="News box background enabled" type="checkbox" disabled={disabled} checked={n.backgroundColor!=="none"} onChange={ev=>change(updateTextBoxNews(e,{backgroundColor:ev.target.checked?"#fffaf0":"none"}))}/>Box background</label>{n.backgroundColor!=="none"?<input aria-label="News box background colour" type="color" disabled={disabled} value={n.backgroundColor} onChange={ev=>change(updateTextBoxNews(e,{backgroundColor:ev.target.value}))}/>:null}<label className={styles.field}>Border (pt)<input aria-label="Text box border" type="number" min={0} max={5} step={.25} disabled={disabled} value={e.style.borderWidth} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=5)change({...e,style:{...e.style,borderWidth:n}});}}/></label><p className={styles.helper}>Resize the outer text box to make room. All typed text stays saved when a component needs more space.</p></section></>;
}
