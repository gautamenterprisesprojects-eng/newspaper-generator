import {regionContent} from './regionContent';
import {regionBlockBounds} from './regionInk';
import type {SemanticRegion} from './regions';
import type {ArticleLayoutTextBlock,FactBoxLayout} from '@/types/editor';

type Render=(region:SemanticRegion,text:string)=>ArticleLayoutTextBlock;
/** One shared layout for editing, body exclusions and vector PDF output. */
export function layoutSandboxBulletin(input:SemanticRegion,copy:string[],availableHeight:number,render:Render){
 const inset=regionContent(input).inset;
 const items=copy.map(t=>t.trim()).filter(Boolean).slice(0,input.count??4),gap=input.gap??4;
 const cols=input.orientation==='horizontal'?Math.max(1,items.length):input.orientation==='grid'?Math.min(2,Math.max(1,items.length)):1;
 const rows=Math.max(1,Math.ceil(items.length/cols)),cellWidth=(input.width-inset*2-(cols-1)*gap)/cols;
 const symbol=['disc','square','diamond','dash'].includes(input.bulletStyle??'disc');
 const measure=(fontSize:number)=>{
  const indent=symbol?fontSize*.85:0;
  const probes=items.map((text,i)=>render({...input,x:0,y:0,width:Math.max(1,cellWidth-indent),height:Math.max(1,availableHeight),padding:0,contentInsets:undefined,borderWidth:0,autoFit:false,anchor:'TOP',style:{...input.style,fontSize,backgroundColor:'none'}},`${input.bulletStyle==='number'?`${i+1}. `:''}${text}`));
  const heights=Array.from({length:rows},(_,row)=>Math.max(fontSize*input.style.lineSpacing,...probes.slice(row*cols,(row+1)*cols).map(b=>regionBlockBounds(b).height+.25)));
  return {fontSize,indent,probes,heights,height:2*inset+heights.reduce((a,b)=>a+b,0)+(rows-1)*gap};
 };
 let measured=measure(input.style.fontSize);
 const capacity=input.heightMode==='AUTO'?availableHeight:Math.min(input.height,availableHeight);
 if(items.length&&input.autoFit&&measured.height>capacity+.5){
  for(const ratio of [.95,.9,.85]){const next=measure(Math.max(Math.min(input.style.fontSize,8),input.style.fontSize*ratio));measured=next;if(next.height<=capacity+.5)break;}
 }
 const height=input.heightMode==='AUTO'?Math.max(1,Math.min(availableHeight,measured.height)):input.height;
 const region={...input,height};
 const offsets=measured.heights.map((_,row)=>input.y+inset+measured.heights.slice(0,row).reduce((a,b)=>a+b,0)+row*gap);
 const bullets=items.map((text,i)=>{const y=offsets[Math.floor(i/cols)],room=input.y+height-inset-y;return render({...region,x:input.x+inset+(i%cols)*(cellWidth+gap)+measured.indent,y,width:Math.max(1,cellWidth-measured.indent),height:Math.max(1,Math.min(measured.heights[Math.floor(i/cols)],room)),visible:room>0,padding:0,contentInsets:undefined,borderWidth:0,autoFit:false,anchor:'TOP',style:{...input.style,fontSize:measured.fontSize,backgroundColor:'none'}},`${input.bulletStyle==='number'?`${i+1}. `:''}${text}`);});
 const box:FactBoxLayout={x:region.x,y:region.y,width:region.width,height:region.height,padding:region.padding,headline:render({...region,visible:false},''),bullets,fill:input.style.backgroundColor==='none'?'transparent':input.style.backgroundColor,fillOpacity:input.style.backgroundOpacity/100,stroke:input.borderColor??'#888888',strokeWidth:input.borderWidth??.5,sandboxBulletin:true,borderRadius:input.cornerRadius??0};
 if(symbol)box.bulletinMarks=bullets.filter(block=>block.lineBoxes.length>0).map(block=>({shape:(input.bulletStyle??'disc') as 'disc'|'square'|'diamond'|'dash',x:block.x-measured.indent,y:block.y+block.style.fontSize*.35,size:block.style.fontSize*.35,color:input.style.textColor,opacity:input.style.textOpacity/100}));
 if(input.divider&&cols>1){
  const thickness=input.dividerWidth??.4,color=input.dividerColor??'#aaaaaa';box.dividers=[];
  for(let col=1;col<cols;col++)box.dividers.push({x:input.x+inset+col*(cellWidth+gap)-gap/2,y:input.y+inset,width:thickness,height:Math.max(0,height-2*inset),color});
  for(let row=1;row<rows;row++)box.dividers.push({x:input.x+inset,y:offsets[row]-gap/2,width:input.width-2*inset,height:thickness,color});
 }
 const overflow=cellWidth-measured.indent<1||measured.height>height+.5||measured.probes.some(b=>b.overflow)||bullets.some(b=>b.overflow);
 return {region,box,overflow};
}
