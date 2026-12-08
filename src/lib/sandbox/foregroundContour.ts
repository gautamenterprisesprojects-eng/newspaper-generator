import type {ForegroundContour,ShapePoint} from "./shapeGeometry";
/** Bounded RGBA segmentation, retaining significant connected components. No
 * service calls, models, source persistence or render-loop image decoding. */
export function foregroundContour(data:Uint8ClampedArray,width:number,height:number,sourceHash:string,tolerance=20,alphaOnly=false):ForegroundContour|undefined{
 if(width<8||height<8||width>256||height>256||data.length!==width*height*4)return;
 const count=width*height,mask=new Uint8Array(count);let transparent=0,whiteEdges=0,edges=0;
 for(let p=0;p<count;p++){const i=p*4;if(data[i+3]<240)transparent++;const x=p%width,y=Math.floor(p/width);if(x===0||y===0||x===width-1||y===height-1){edges++;if(Math.min(data[i],data[i+1],data[i+2])>=255-tolerance)whiteEdges++;}}
 const alpha=transparent>count*.01;if(alphaOnly&&!alpha||!alpha&&whiteEdges/edges<.72)return;
 for(let p=0;p<count;p++){const i=p*4;mask[p]=data[i+3]>24&&(alpha||Math.min(data[i],data[i+1],data[i+2])<255-tolerance)?1:0;}
 const seen=new Uint8Array(count),groups:number[][]=[];
 for(let p=0;p<count;p++){if(!mask[p]||seen[p])continue;const queue=[p];seen[p]=1;for(let at=0;at<queue.length;at++){const n=queue[at],x=n%width;for(const next of [x?n-1:-1,x<width-1?n+1:-1,n-width,n+width])if(next>=0&&next<count&&mask[next]&&!seen[next]){seen[next]=1;queue.push(next);}}groups.push(queue);}
 groups.sort((a,b)=>b.length-a.length);if(!groups.length||groups[0].length<count*.008)return;
 const keep=new Uint8Array(count);let area=0;for(const group of groups)if(group.length>=Math.max(6,groups[0].length*.035)){for(const p of group)keep[p]=1;area+=group.length;}
 if(area>count*.94||area<count*.01)return;
 const rows:{y:number;height:number;left:number;right:number}[]=[];
 for(let y=0;y<height;y++){let left=width,right=-1;for(let x=0;x<width;x++)if(keep[y*width+x]){left=Math.min(left,x);right=x;}if(right>=left)rows.push({y:y/height,height:1/height,left:Math.max(0,left-.5)/width,right:Math.min(width,right+1.5)/width});}
 const points:ShapePoint[]=[...rows.map(r=>({x:r.left,y:r.y})),...rows.slice().reverse().map(r=>({x:r.right,y:Math.min(1,r.y+r.height)}))];
 // Row-envelope contours are already bounded (<=512 vertices), noise-free and
 // conservative. Remove only exactly collinear points so no object is cut off.
 const simplified=points.filter((p,i)=>{const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];return Math.abs((p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x))>1e-9;});
 if(simplified.length<3)return;
 return{version:1,sourceHash,points:simplified,bands:rows,width,height,confidence:Math.min(.99,alpha ? .98 : whiteEdges/edges)};
}
const cache=new Map<string,Promise<ForegroundContour|undefined>>();
export function analyseForeground(source:string,aspect:number,tolerance=20,alphaOnly=false){
 if(alphaOnly&&/^data:image\/jpe?g[;,]/i.test(source))return Promise.resolve(undefined);
 const key=source+":"+aspect.toFixed(4)+":"+tolerance+":"+alphaOnly;if(cache.has(key))return cache.get(key)!;
 const work=(async()=>{try{
  const image=new Image();image.crossOrigin="anonymous";image.src=source;await image.decode();
  const width=Math.max(8,Math.round(Math.min(192,192*aspect))),height=Math.max(8,Math.round(Math.min(192,192/aspect))),canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)return;
  const cropWidth=Math.min(image.naturalWidth,image.naturalHeight*aspect),cropHeight=cropWidth/aspect;
  context.drawImage(image,(image.naturalWidth-cropWidth)/2,(image.naturalHeight-cropHeight)/2,cropWidth,cropHeight,0,0,width,height);
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(source)),sourceHash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
  return foregroundContour(context.getImageData(0,0,width,height).data,width,height,sourceHash,tolerance,alphaOnly);
 }catch{return undefined;}})();cache.set(key,work);if(cache.size>8)cache.delete(cache.keys().next().value!);return work;
}
