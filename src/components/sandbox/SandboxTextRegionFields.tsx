"use client";
import {NEWSPAPER_FONT_FAMILIES} from "@/engines/FontManager/FontManagerEngine";
import type {SemanticRegion,RegionStyle} from "@/lib/sandbox/regions";
import styles from "./sandbox.module.css";
export default function RegionFields({region:r,change,disabled}:{region:SemanticRegion;change:(r:SemanticRegion)=>void;disabled:boolean}){
 const s=r.style,style=(patch:Partial<RegionStyle>)=>change({...r,style:{...s,...patch}});
 return <fieldset disabled={disabled} style={{border:0,padding:0,margin:0}}><label className={styles.field}>Font<select aria-label="Component font" value={s.fontFamily} onChange={ev=>style({fontFamily:ev.target.value})}>{Object.values(NEWSPAPER_FONT_FAMILIES).map(font=><option key={font}>{font}</option>)}</select></label>
 <label className={styles.field}>Font size (pt)<input aria-label="Component font size" type="number" min={6} max={144} value={s.fontSize} onChange={e=>{const n=Number(e.target.value);if(n>=6&&n<=144)style({fontSize:n});}}/></label>
 <div className={styles.inline}>{(["bold","italic","underline"] as const).map(k=><button type="button" key={k} aria-pressed={s[k]} onClick={()=>style({[k]:!s[k],...(k==="bold"?{fontWeight:s[k]?400:700}:{})})}>{k}</button>)}</div>
 <label className={styles.field}>Alignment<select aria-label="Component alignment" value={s.alignment} onChange={e=>style({alignment:e.target.value as RegionStyle["alignment"]})}>{["left","center","right","justify"].map(v=><option key={v}>{v}</option>)}</select></label>
 <label className={styles.field}>Text colour<input aria-label="Component text colour" type="color" value={s.textColor} onChange={e=>style({textColor:e.target.value})}/></label>
 <label className={styles.toggle}><input aria-label="Component background enabled" type="checkbox" checked={s.backgroundColor!=="none"} onChange={e=>style({backgroundColor:e.target.checked?"#fff3dd":"none"})}/>Background</label>{s.backgroundColor!=="none"?<label className={styles.field}>Background colour<input aria-label="Component background colour" type="color" value={s.backgroundColor} onChange={e=>style({backgroundColor:e.target.value})}/></label>:null}
 <label className={styles.field}>Padding (pt)<input aria-label="Component padding" type="number" min={0} max={50} value={r.padding} onChange={e=>{const n=Number(e.target.value);if(n>=0&&n<=Math.min(50,r.width/2,r.height/2))change({...r,padding:n});}}/></label>
 <label className={styles.field}>Line spacing<input aria-label="Component line spacing" type="number" min={.9} max={3} step={.05} value={s.lineSpacing} onChange={e=>{const n=Number(e.target.value);if(n>=.9&&n<=3)style({lineSpacing:n});}}/></label></fieldset>;
}
