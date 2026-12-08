"use client";
import {semanticText} from "@/lib/sandbox/semanticText";
import {isNewsLink,containsNewsChild} from "@/lib/sandbox/newsLink";
import {NEWSPAPER_FONT_STACKS} from "@/engines/FontManager/FontManagerEngine";
import {useEffect,useState} from "react";
import {canonicalSummary,semanticName,semanticOwner} from "@/lib/sandbox/semanticChildren";
import {storyContent} from "@/lib/sandbox/newsLibrary";
import {regionCopy} from "@/lib/sandbox/regionComposition";
import {mm,pt} from "@/lib/sandbox/model";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";
import type {SandboxShape} from "@/lib/sandbox/shapeGeometry";
import {prepareShapeContours} from "@/lib/sandbox/prepareShapeContours";
import styles from "./sandbox.module.css";
export function SemanticChildControls({element:e,document:d,disabled,change,select}:{element:SandboxElement;document:SandboxDocument;disabled:boolean;change:(patch:Partial<SandboxElement>)=>void;select:(id:string)=>void}){
 const owner=semanticOwner(e),parent=d.elements.find(p=>p.id===owner),binding=owner?d.editorial?.assignments[owner]:undefined,role=e.semantic!.role;
 const copy=semanticText(d,e);
 const r=e.text?.region,style=(patch:Partial<NonNullable<typeof r>["style"]>)=>r&&change({text:{...e.text!,region:{...r,style:{...r.style,...patch}}}});
 return <section aria-label="Semantic article child"><h3>{semanticName[role]}</h3><p className={styles.helper}>One article group supplies this field. Its position and size remain independent.</p>
  <label className={styles.field}>Owning Article Frame / Link Khabar<select aria-label="Semantic parent article" disabled={disabled} value={owner??""} onChange={ev=>e.image?change({image:{...e.image,ownerArticleId:ev.target.value}}):change({ownerArticleId:ev.target.value||undefined})}><option value="">Unassigned</option>{d.elements.filter(p=>p.article&&!p.hidden).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  {parent&&isNewsLink(parent)&&!containsNewsChild(parent,e)?<p role="status">Outside Link Khabar boundary; still linked. Unlink or refresh the group when needed.</p>:null}
  {parent?<button type="button" onClick={()=>select(parent.id)}>{isNewsLink(parent)?"Select Link Khabar":"Select parent Article Frame"}</button>:<p role="status">Place this box inside one Article Frame or Link Khabar to link it.</p>}
  {r?<><label className={styles.field}>Story field / manual override<textarea aria-label="Semantic field text" disabled={disabled} value={copy} rows={5} onChange={ev=>change({semantic:{...e.semantic!,override:ev.target.value},text:{...e.text!,copy:ev.target.value}})}/></label><button disabled={disabled||e.semantic?.override===undefined} onClick={()=>change({semantic:{version:1,role,...(e.semantic?.sourceIndex!==undefined?{sourceIndex:e.semantic.sourceIndex}:{})},text:{...e.text!,copy:""}})}>Use parent story field</button>
   <label className={styles.field}>Font family<select aria-label="Semantic font family" disabled={disabled} value={r.style.fontFamily} onChange={ev=>style({fontFamily:ev.target.value})}>{[...new Set([r.style.fontFamily,...Object.values(NEWSPAPER_FONT_STACKS)])].map(value=><option key={value} value={value}>{value.split(",")[0].replace(/"/g,"")}</option>)}</select></label>
   <label className={styles.field}>Font size (pt)<input aria-label="Semantic font size" type="number" min={6} max={144} step={.5} disabled={disabled} value={r.style.fontSize} onChange={ev=>{const n=Number(ev.target.value);if(n>=6&&n<=144)style({fontSize:n});}}/></label>
   <label className={styles.field}>Line spacing<input aria-label="Semantic line spacing" type="number" min={1} max={2.5} step={.05} disabled={disabled} value={r.style.lineSpacing} onChange={ev=>{const n=Number(ev.target.value);if(n>=1&&n<=2.5)style({lineSpacing:n});}}/></label>
   <label className={styles.toggle}><input aria-label="Semantic bold" type="checkbox" disabled={disabled} checked={r.style.bold} onChange={ev=>style({bold:ev.target.checked,fontWeight:ev.target.checked?700:400})}/>Bold</label>
   <label className={styles.toggle}><input aria-label="Semantic italic" type="checkbox" disabled={disabled} checked={r.style.italic} onChange={ev=>style({italic:ev.target.checked})}/>Italic</label>
   <label className={styles.toggle}><input aria-label="Semantic underline" type="checkbox" disabled={disabled} checked={r.style.underline} onChange={ev=>style({underline:ev.target.checked})}/>Underline</label>
   <label className={styles.field}>Text colour<input aria-label="Semantic text colour" type="color" disabled={disabled} value={r.style.textColor} onChange={ev=>style({textColor:ev.target.value})}/></label>
   <label className={styles.toggle}><input aria-label="Semantic background enabled" type="checkbox" disabled={disabled} checked={r.style.backgroundColor!=="none"} onChange={ev=>style({backgroundColor:ev.target.checked?"#fff1d6":"none"})}/>Background</label>{r.style.backgroundColor!=="none"?<input aria-label="Semantic background colour" type="color" disabled={disabled} value={r.style.backgroundColor} onChange={ev=>style({backgroundColor:ev.target.value})}/>:null}
   {role==="body"||role==="insideArticle"?<><label className={styles.field}>Body columns<select aria-label="Semantic body columns" disabled={disabled} value={r.columns??1} onChange={ev=>change({text:{...e.text!,region:{...r,columns:Number(ev.target.value)}}})}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label><label className={styles.field}>Alignment<select aria-label="Semantic text alignment" disabled={disabled} value={r.style.alignment} onChange={ev=>style({alignment:ev.target.value as typeof r.style.alignment})}>{["left","justify","center","right"].map(v=><option key={v}>{v}</option>)}</select></label></>:null}
   {role==="byline"?<label className={styles.field}>Alignment<select aria-label="Semantic text alignment" disabled={disabled} value={r.style.alignment} onChange={ev=>style({alignment:ev.target.value as typeof r.style.alignment})}>{["left","center","right"].map(v=><option key={v}>{v}</option>)}</select></label>:null}
   <label className={styles.field}>Padding (mm)<input aria-label="Semantic padding" type="number" min={0} max={12} step={.25} disabled={disabled} value={Number(mm(r.padding).toFixed(2))} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=12&&pt(n)*2<Math.min(e.bounds.width,e.bounds.height))change({text:{...e.text!,region:{...r,padding:pt(n)}}});}}/></label>
  </>:null}
 </section>;
}
export function BoxBoundaryControls({element:e,disabled,change}:{element:SandboxElement;disabled:boolean;change:(patch:Partial<SandboxElement>)=>void}){
 const on=e.article?e.article.border!==false:e.style.borderWidth>0;
 const radius=(value:number)=>change({style:{...e.style,radius:value},...((e.image||e.kind==="exclusion")&&(!e.shape||["rectangle","rounded"].includes(e.shape.mode))?{shape:{...e.shape,mode:value?"rounded":"rectangle",radius:value}}:{})});
 return <section aria-label="Box boundary"><h3>Border and corners</h3><label className={styles.toggle}><input aria-label="Box border enabled" type="checkbox" disabled={disabled} checked={on} onChange={ev=>change(e.article?{article:{...e.article,border:ev.target.checked}}:{style:{...e.style,borderWidth:ev.target.checked ? .5 : 0}})}/>Border</label>
  <label className={styles.field}>Corner<select aria-label="Box corner shape" disabled={disabled} value={e.style.radius>0?"rounded":"square"} onChange={ev=>radius(ev.target.value==="rounded"?pt(2):0)}><option value="square">Square</option><option value="rounded">Rounded</option></select></label>
  {e.style.radius>0?<label className={styles.field}>Radius (mm)<input aria-label="Box corner radius" type="number" min={0} max={36} step={.25} disabled={disabled} value={Number(mm(e.style.radius).toFixed(2))} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=36)radius(pt(n));}}/></label>:null}
  <label className={styles.field}>Border width (pt)<input aria-label="Box border width" type="number" min={0} max={5} step={.1} disabled={disabled} value={e.style.borderWidth} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=5)change({style:{...e.style,borderWidth:n}});}}/></label>
  <label className={styles.field}>Border colour<input aria-label="Box border colour" type="color" disabled={disabled} value={e.style.border} onChange={ev=>change({style:{...e.style,border:ev.target.value}})}/></label>
 </section>;
}
export function ImageShapeControls({element:e,document:d,disabled,changeDocument,change}:{element:SandboxElement;document:SandboxDocument;disabled:boolean;changeDocument:(next:SandboxDocument)=>void;change:(patch:Partial<SandboxElement>)=>void}){
 const shape=e.shape??{mode:"rectangle" as const},[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const binding=e.image?.ownerArticleId?d.editorial?.assignments[e.image.ownerArticleId]:undefined,source=binding?.imageOverride?.dataUrl||(binding?storyContent(binding.source,binding.language)?.imageUrl:undefined)||binding?.source.imageUrl||"";
 useEffect(()=>{if(disabled||!source||shape.mode!=="object"&&e.image?.wrap!=="newspaper")return;let active=true;setBusy(true);const captured=d;
  void prepareShapeContours(d).then(next=>{if(active&&next!==captured){changeDocument(next);setNotice(next.elements.find(v=>v.id===e.id)?.shape?.contour?"Object contour ready.":"No reliable contour found. Rectangular flow is used.");}}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};
 // Recalculate only on source/rule/committed aspect changes, not selection or painting.
 },[e.id,source,shape.mode,shape.whiteTolerance,e.bounds.width,e.bounds.height,e.image?.wrap,disabled]);
 const patch=(value:Partial<SandboxShape>)=>change({shape:{...shape,...value,...(value.mode!==undefined||value.whiteTolerance!==undefined?{contour:undefined}:{})}});
 return <section aria-label="Image shape and flow"><h3>{e.image?"Image Shape / Flow Mode":"Text Exclusion Shape"}</h3><select aria-label="Image Shape / Flow Mode" disabled={disabled||busy} value={shape.mode} onChange={ev=>patch({mode:ev.target.value as SandboxShape["mode"]})}><option value="rectangle">Rectangle</option><option value="rounded">Rounded Rectangle</option><option value="circle">Circle</option>{e.image?<option value="object">Object Runaround</option>:null}</select>
  {shape.mode==="rounded"?<label className={styles.field}>Corner radius (mm)<input aria-label="Image shape radius" type="number" disabled={disabled} min={0} max={36} step={.25} value={Number(mm(shape.radius??pt(2)).toFixed(2))} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=36)patch({radius:pt(n)});}}/></label>:null}
  <label className={styles.field}>Wrap padding (mm)<input aria-label="Object wrap padding" type="number" disabled={disabled} min={0} max={12} step={.25} value={Number(mm(shape.padding??pt(1.2)).toFixed(2))} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=12)patch({padding:pt(n)});}}/></label>
  {e.image&&shape.mode!=="object"?<p role="status">{busy?"Checking transparent image space...":shape.contour&&e.style.borderWidth===0&&e.image.wrap==="newspaper"?"Text follows the visible image; transparent space remains available.":"Text follows the selected image shape. Object Runaround also supports white backgrounds."}</p>:null}
  {shape.mode==="object"?<><label className={styles.field}>White tolerance<input aria-label="Object white tolerance" type="number" min={0} max={100} disabled={disabled||busy} value={shape.whiteTolerance??20} onChange={ev=>{const n=Number(ev.target.value);if(n>=0&&n<=100)patch({whiteTolerance:n});}}/></label><p role="status">{busy?"Calculating object contour…":notice||(!source?"Assign a parent story photograph to calculate its contour.":shape.contour?"Cached object contour is ready.":"Rectangular fallback until a reliable contour is available.")}</p></>:null}
  {e.kind==="exclusion"?<label className={styles.toggle}><input aria-label="Print exclusion helper" type="checkbox" disabled={disabled} checked={shape.visible??false} onChange={ev=>change({shape:{...shape,visible:ev.target.checked},style:{...e.style,borderWidth:ev.target.checked?Math.max(.5,e.style.borderWidth):e.style.borderWidth}})}/>Print helper border/background</label>:null}
 </section>;
}
