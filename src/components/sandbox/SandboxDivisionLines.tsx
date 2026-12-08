"use client";
import { divisionSides } from "@/lib/sandbox/divisionLines";
import type { DivisionLines } from "@/lib/sandbox/divisionLines";
import type { SandboxElement } from "@/lib/sandbox/types";
import { useSandboxLanguage } from "@/lib/sandbox/i18n";
import styles from "./sandbox.module.css";
export default function SandboxDivisionLines({element,disabled,change}:{element:SandboxElement;disabled:boolean;change:(lines:DivisionLines)=>void}) {
 const {t}=useSandboxLanguage(), value=element.divisionLines ?? {};
 return <section aria-label={t("Division lines")}><h3>{t("Division lines")}</h3>
  <div className={styles.columnButtons}>{divisionSides.map(side=><button type="button" key={side} disabled={disabled} aria-label={`${side} division line`} aria-pressed={!!value[side]} className={value[side]?styles.active:""} onClick={()=>change({...value,[side]:!value[side]})}>{t(side[0].toUpperCase()+side.slice(1))}</button>)}</div>
  <label className={styles.field}>{t("Division line colour")}<input aria-label="Division line colour" type="color" disabled={disabled} value={value.color??"#222222"} onChange={e=>change({...value,color:e.target.value})}/></label>
  <label className={styles.field}>{t("Division line width (pt)")}<input aria-label="Division line width (pt)" type="number" min={.25} max={3} step={.25} disabled={disabled} value={value.width??.5} onChange={e=>{const width=Number(e.target.value);if(Number.isFinite(width)&&width>=.25&&width<=3)change({...value,width});}}/></label>
  <button type="button" disabled={disabled||!divisionSides.some(side=>value[side])} onClick={()=>change({...value,top:false,right:false,bottom:false,left:false})}>{t("Clear division lines")}</button>
  <p className={styles.helper}>{t("Optional lines follow this box. The full box border is controlled separately.")}</p>
 </section>;
}
