import {composeSandboxText} from "./textBox";
import {locateVisibleCopy} from "./inlineText";
import {normaliseTextBoxNews,updateTextBoxPart} from "./textBoxModel";
import type {SandboxElement} from "./types";
import type {ArticleLayoutTextLine} from "@/types/editor";

export type TextBoxInlinePart={id:string;dx?:number;dy?:number;start:number;end:number;lines:ArticleLayoutTextLine[];x:number;y:number;width:number;height:number};
export function textBoxEditTarget(e:SandboxElement,id:string,composed?:ReturnType<typeof composeSandboxText>){
 if(!e.text)return null;
 const result=composed??composeSandboxText(e);
 if(id==="body")return {copy:e.text.copy,kind:"body",locked:!!e.locked,region:result.resolved.find(r=>r.id===id)?.region??{...e.text.region,x:0,y:0,width:e.bounds.width,height:e.bounds.height}};
 const found=result.resolved.find(r=>r.id===id);if(!found||found.kind==="image"||!found.part)return null;
 return {copy:found.caption?found.part.image!.caption:found.part.copy,kind:found.kind,locked:!!(e.locked||found.part.locked),region:found.region};
}
/** Update only the selected copy in the latest owner; never replace siblings,
 * their image bytes, or a fitted body's unseen source suffix. */
export function setTextBoxCopy(e:SandboxElement,id:string,copy:string){
 const caption=id.endsWith(":caption"),partId=caption?id.slice(0,-8):id;
 const part=id!=="body"&&e.text?.news?normaliseTextBoxNews(e).parts.find(p=>p.id===partId):undefined;
 if(!e.text||e.locked||(id!=="body"&&(!part||part.locked||caption&&!part.image||!caption&&part.kind==="image")))throw Error("Select an unlocked text component.");
 if(copy.length>50000)throw Error("Keep each text component within 50,000 characters. Your previous copy is retained.");
 if(copy===(id==="body"?e.text.copy:caption?part!.image!.caption:part!.copy))return e;
 if(id==="body")return {...e,text:{...e.text!,copy}};
 return updateTextBoxPart(e,partId,{copy},caption);
}
/** Reuse the article inline editor's contiguous flow areas. Their source ranges
 * are matched sequentially, leaving every unprinted word and return untouched. */
export function textBoxInlineParts(e:SandboxElement,id:string,composed?:ReturnType<typeof composeSandboxText>):TextBoxInlinePart[]{
 const result=composed??composeSandboxText(e),target=textBoxEditTarget(e,id,result);if(!target||target.locked)throw Error("Select an unlocked text component.");
 const layer=result.parts.find(p=>p.id===id),layout=layer?.layout??result.layout;
 const dx=(layer?.story.x??e.bounds.x)-e.bounds.x,dy=(layer?.story.y??e.bounds.y)-e.bounds.y;
 const body=id==="body"&&!!e.text?.news;
 const source=target.copy,r=target.region;
 const lines=body?layout.body.columns.flatMap(c=>c.lines):layout.headline.lineBoxes;
 if(!body){
  const first=lines[0];return [{id:"text-0",start:0,end:source.length,lines,dx,dy,x:dx+(first?.x??r.padding),y:dy+(first?.y??r.padding),width:Math.max(1,r.width-2*r.padding),height:Math.max(10,r.height-r.padding*2)}];
 }
 const flows:{x:number;y:number;width:number;height:number;lines:ArticleLayoutTextLine[]}[]=[];
 for(const column of layout.body.columns)for(const line of column.lines){
  const previous=flows.at(-1),last=previous?.lines.at(-1);
  if(previous&&last&&Math.abs(previous.x-line.x)<.1&&Math.abs(previous.width-line.width)<.1&&Math.abs(line.y-last.y-last.height)<1){previous.lines.push(line);previous.height=line.y+line.height-previous.y;}
  else flows.push({x:line.x,y:line.y,width:line.width,height:line.height,lines:[line]});
 }
 let from=0;const parts=flows.map((f,i)=>{
  const range=locateVisibleCopy(source,f.lines.map(l=>l.text).join(" "),from);
  if(!range)throw Error("Use the text box copy field to edit this unmatched text safely.");
  from=range.end;return {...f,...range,id:`text-${i}`,dx,dy,x:f.x+dx,y:f.y+dy};
 });
 if(parts.length)return parts;
 const n=normaliseTextBoxNews(e),width=(r.width-(n.columns-1)*n.gutter)/n.columns,obstacles=result.resolved.filter(p=>p.id!=="body"&&!["headline","subheadline"].includes(p.kind));
 let y=r.y;for(const p of obstacles.sort((a,b)=>a.region.y-b.region.y))if(p.region.x<r.x+width&&p.region.x+p.region.width>r.x&&p.region.y<y+target.region.style.fontSize*1.3)y=Math.max(y,p.region.y+p.region.height+3);
 if(y+target.region.style.fontSize>e.bounds.height)throw Error("Make room in the text box, or use its copy field.");
 return [{id:"text-0",start:0,end:source.length,lines:[],x:r.x,y,width,height:Math.max(12,e.bounds.height-y)}];
}
