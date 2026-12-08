"use client";
import type {SandboxDocument,SandboxElement} from "@/lib/sandbox/types";
import type {StoryImageCropSettings} from "@/types/editor";
import styles from "./sandbox.module.css";
export default function SandboxImageCropControls({document:d,element:e,change,disabled}:{document:SandboxDocument;element:SandboxElement;change:(d:SandboxDocument)=>void;disabled:boolean}){
 const owner=e.image?.ownerArticleId,b=owner?d.editorial?.assignments[owner]:undefined;
 if(!owner||!b)return null;
 const crop=b.imageCrop??b.generatedSnapshot?.frame.imageCrop??{x:0,y:0,zoom:1,rotation:0,opacity:1};
 const update=(patch:Partial<StoryImageCropSettings>)=>change({...d,editorial:{...d.editorial!,assignments:{...d.editorial!.assignments,[owner]:{...b,imageCrop:{...crop,...patch}}}}});
 return <section aria-label="Image crop"><h3>Image crop</h3>{([{key:"zoom",label:"Zoom",min:.1,max:5,step:.05},{key:"x",label:"Horizontal offset (pt)",min:-2000,max:2000,step:1},{key:"y",label:"Vertical offset (pt)",min:-2000,max:2000,step:1},{key:"rotation",label:"Rotation",min:-360,max:360,step:1},{key:"opacity",label:"Opacity",min:0,max:1,step:.05}] as const).map(f=><label className={styles.field} key={f.key}>{f.label}<input aria-label={`Image crop ${f.key}`} type="number" disabled={disabled} min={f.min} max={f.max} step={f.step} value={crop[f.key]} onChange={ev=>{const n=Number(ev.target.value);if(Number.isFinite(n)&&n>=f.min&&n<=f.max)update({[f.key]:n});}}/></label>)}<button disabled={disabled} onClick={()=>update({x:0,y:0,zoom:1,rotation:0,opacity:1})}>Reset crop</button></section>;
}
