"use client";
import {memo,useMemo,useState,useEffect} from "react";
import {Group,Image as KonvaImage} from "react-konva";
import {ArticleBox} from "@/components/editor/ArticleBox";
import {composeSandboxText} from "@/lib/sandbox/textBox";
import {NEWSPAPER_FONT_FAMILIES} from "@/engines/FontManager/FontManagerEngine";
import type {SandboxElement} from "@/lib/sandbox/types";
import styles from "./sandbox.module.css";
import {TextNewsActions,RichTextNewsProperties,type TextNewsProps} from "./SandboxTextNews";
import {enableTextBoxNews,updateTextBoxNews,textBoxColumnAvailable} from "@/lib/sandbox/textBoxModel";
const ignore=()=>{};
function TextBoxPhoto({source,bounds}:{source:string;bounds:{x:number;y:number;width:number;height:number}}){
 const [image,setImage]=useState<HTMLImageElement>();useEffect(()=>{let active=true;const image=new window.Image();image.onload=()=>{if(active)setImage(image);};image.src=source;return()=>{active=false;};},[source]);
 if(!image)return null;
 const scale=Math.max(bounds.width/image.naturalWidth,bounds.height/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
 return <Group clipX={bounds.x} clipY={bounds.y} clipWidth={bounds.width} clipHeight={bounds.height}><KonvaImage image={image} x={bounds.x+(bounds.width-width)/2} y={bounds.y+(bounds.height-height)/2} width={width} height={height} listening={false}/></Group>;
}
export const SandboxTextPreview=memo(function SandboxTextPreview({element,editingPart,editingPhotoText}:{element:SandboxElement;editingPart?:string;editingPhotoText?:string}){
 const result=useMemo(()=>composeSandboxText(element),[element]);
 const layers=useMemo(()=>[{id:element.text?.news?element.id:"body",story:result.story,layout:result.layout,imageSource:undefined as string|undefined,clip:undefined as import("@/types/editor").ArticleBoxModel|undefined},...result.parts].map(part=>{
  if(!editingPhotoText||part.id.split(":photo-text:")[1]!==editingPhotoText||part.imageSource)return part;const layout=structuredClone(part.layout);
  if(element.text?.news&&editingPart==="body"){layout.body.columns=[];layout.body.dropCap=null;}else{layout.headline.lineBoxes=[];layout.headline.text="";}
  return {...part,layout};
 }),[element,result,editingPart,editingPhotoText]);
 return <Group listening={false} {...(element.text?.news?{clipX:element.bounds.x-element.style.borderWidth/2,clipY:element.bounds.y-element.style.borderWidth/2,clipWidth:element.bounds.width+element.style.borderWidth,clipHeight:element.bounds.height+element.style.borderWidth}:{})}>{layers.map(part=>part.imageSource?<TextBoxPhoto key={part.id} source={part.imageSource} bounds={part.story}/>:<Group key={part.id} {...(part.clip?{clipX:part.clip.x,clipY:part.clip.y,clipWidth:part.clip.width,clipHeight:part.clip.height}:{})}><ArticleBox articleBox={part.story} layout={part.layout} selected={false} selectedObjectType="body" interactionEnabled={false} contentMode showCompositionOverlays={false} onSelect={ignore} onSelectObject={ignore} onEditObject={ignore} onContextMenu={ignore} onMove={ignore} onResize={ignore}/></Group>)}</Group>;
});
export function SandboxTextProperties(props:TextNewsProps){
 if(props.element.text?.news)return <RichTextNewsProperties {...props}/>;
 return <PlainTextProperties {...props}/>;
}
function PlainTextProperties(props:TextNewsProps){
 const {element:e,disabled,change}=props;
 const text=e.text!,region=text.region,s=region.style,{overflow}=composeSandboxText(e),update=(patch:Partial<typeof region>)=>change({...e,text:{...text,region:{...region,...patch}}}),style=(patch:Partial<typeof s>)=>update({style:{...s,...patch}});
 return <><TextNewsActions {...props}/><section><h3>Text box</h3><label className={styles.field}>Text<textarea aria-label="Text box copy" disabled={disabled} rows={6} maxLength={50000} value={text.copy} onChange={ev=>change({...e,text:{...text,copy:ev.target.value}})}/></label>
  <label className={styles.field}>Body columns<select aria-label="Text box body columns" disabled={disabled} value={1} onChange={ev=>{const news=enableTextBoxNews(e);change(updateTextBoxNews(news,{columns:Number(ev.target.value)}));props.select("body");}}>{Array.from({length:8},(_,i)=>i+1).map(v=><option key={v} disabled={!textBoxColumnAvailable(e,v)}>{v}</option>)}</select></label>
  <label className={styles.field}>Font<select aria-label="Text box font" disabled={disabled} value={s.fontFamily} onChange={ev=>style({fontFamily:ev.target.value})}>{Object.values(NEWSPAPER_FONT_FAMILIES).map(font=><option key={font} value={font}>{font}</option>)}</select></label>
  <label className={styles.field}>Font size (pt)<input aria-label="Text box font size" disabled={disabled} type="number" min={6} max={120} value={s.fontSize} onChange={ev=>{const n=Number(ev.target.value);if(n>=6&&n<=120)style({fontSize:n});}}/></label>
  <div className={styles.inline}>{(["bold","underline"] as const).map(key=><button key={key} disabled={disabled} aria-pressed={s[key]} onClick={()=>style({[key]:!s[key],...(key==="bold"?{fontWeight:s[key]?400:700}:{})})}>{key}</button>)}</div>
  <label className={styles.field}>Alignment<select aria-label="Text box alignment" disabled={disabled} value={s.alignment} onChange={ev=>style({alignment:ev.target.value as typeof s.alignment})}>{["left","center","right"].map(a=><option key={a}>{a}</option>)}</select></label>
  <label className={styles.field}>Text colour<input aria-label="Text box colour" type="color" disabled={disabled} value={s.textColor} onChange={ev=>style({textColor:ev.target.value})}/></label>
  <label className={styles.toggle}><input aria-label="Text box background" type="checkbox" disabled={disabled} checked={s.backgroundColor!=="none"} onChange={ev=>style({backgroundColor:ev.target.checked?"#fff3cd":"none"})}/>Background</label>{s.backgroundColor!=="none"?<label className={styles.field}>Background colour<input aria-label="Text box background colour" type="color" disabled={disabled} value={s.backgroundColor} onChange={ev=>style({backgroundColor:ev.target.value})}/></label>:null}
  <label className={styles.field}>Padding (pt)<input aria-label="Text box padding" type="number" min={0} max={50} disabled={disabled} value={region.padding} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=50)update({padding:n});}}/></label>
  <label className={styles.field}>Line spacing<input aria-label="Text box line spacing" type="number" min={.9} max={3} step={.05} disabled={disabled} value={s.lineSpacing} onChange={ev=>{const n=Number(ev.target.value);if(n>=.9&&n<=3)style({lineSpacing:n});}}/></label>
  <label className={styles.field}>Border (pt)<input aria-label="Text box border" type="number" min={0} max={5} step={.25} disabled={disabled} value={e.style.borderWidth} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=5)change({...e,style:{...e.style,borderWidth:n}});}}/></label>
  {overflow?<p role="alert">Text exceeds this box. Increase its size or reduce the font before exporting. The full copy is retained.</p>:null}<p className={styles.helper}>Drag or resize the box on the page. Surrounding article text flows around it.</p>
 </section></>;
}
