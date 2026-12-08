import type {TextRegion} from "@/engines/RegionEngine/RegionTypes";

type Interval=[number,number];
const epsilon=.001;
function union(spans:Interval[]):Interval[]{
 const result:Interval[]=[];
 for(const span of spans.sort((a,b)=>a[0]-b[0])){
  const previous=result.at(-1);
  if(previous&&span[0]<=previous[1]+epsilon)previous[1]=Math.max(previous[1],span[1]);
  else result.push([...span]);
 }
 return result;
}
/** Keep one line rhythm through changes in the free width beside a photo.
 * A row crossing a rectangle boundary uses only space free over its ENTIRE
 * height. It can therefore bridge a caption edge without crossing its ink.
 * Native Wizard composition never enables this Sandbox-only pass. */
export function continuousBodyRegions(regions:TextRegion[],advance:number,minimumWidth=1):TextRegion[]{
 if(!Number.isFinite(advance)||advance<=0)return regions;
 const result:TextRegion[]=[];
 for(const columnIndex of [...new Set(regions.map(r=>r.columnIndex))]){
  const column=regions.filter(r=>r.columnIndex===columnIndex&&r.width>epsilon&&r.height>epsilon);
  if(!column.length)continue;
  // Columns with a constant usable measure keep their authored row origin,
  // including the compact space beneath a byline or a full-column caption.
  const widths=column.filter(r=>r.width>=minimumWidth).map(r=>r.width);
  if(!widths.some(w=>Math.abs(w-widths[0])>epsilon)){result.push(...column);continue;}

  const top=Math.min(...column.map(r=>r.y)),bottom=Math.max(...column.map(r=>r.y+r.height));
  const edges=[...new Set(column.flatMap(r=>[r.y,r.y+r.height]))].sort((a,b)=>a-b);
  const previous=new Map<string,TextRegion>();
  for(let row=0;row<10000;row++){
   const y=top+row*advance,end=y+advance;if(end>bottom+epsilon)break;
   const cuts=[y,...edges.filter(v=>v>y+epsilon&&v<end-epsilon),end];
   let free:Interval[]|undefined;
   for(let i=1;i<cuts.length;i++){
    const middle=(cuts[i-1]+cuts[i])/2;
    const spans=union(column.filter(r=>r.y<=middle+epsilon&&r.y+r.height>=middle-epsilon).map(r=>[r.x,r.x+r.width]));
    free=free===undefined?spans:union(free.flatMap(a=>spans.map(b=>[Math.max(a[0],b[0]),Math.min(a[1],b[1])] as Interval).filter(s=>s[1]-s[0]>epsilon)));
    if(!free.length)break;
   }
   for(const [x,right] of free??[]){
    const width=right-x,key=x.toFixed(5)+":"+width.toFixed(5),prior=previous.get(key);
    if(prior&&Math.abs(prior.y+prior.height-y)<epsilon){const height=Math.round((end-prior.y)/advance)*advance;prior.height=height+Number.EPSILON*Math.max(1,height)*4;prior.area=prior.width*prior.height;}
    else{const r={x,y,width,height:advance,columnIndex,area:width*advance,order:0};result.push(r);previous.set(key,r);}
   }
  }
 }
 return result.sort((a,b)=>a.y-b.y||a.x-b.x||a.columnIndex-b.columnIndex).map((r,order)=>({...r,order}));
}
