import {computeImageDrawRect,isIdentityImageCrop,type ImageCropTransform} from "@/engines/ImagePlacement/computeImageDrawRect";
import type {ArticleBoxModel} from "@/types/editor";
export type ShapePoint={x:number;y:number};
export type ForegroundContour={version:1;sourceHash:string;points:ShapePoint[];bands:{y:number;height:number;left:number;right:number}[];width:number;height:number;confidence:number};
export type SandboxShape={mode:"rectangle"|"rounded"|"circle"|"object";radius?:number;padding?:number;whiteTolerance?:number;contour?:ForegroundContour;visible?:boolean};
export type ShapeCommand={op:"M";x:number;y:number}|{op:"L";x:number;y:number}|{op:"C";x1:number;y1:number;x2:number;y2:number;x:number;y:number}|{op:"Z"};
export function imageShapeBounds(bounds:ArticleBoxModel,shape?:SandboxShape):ArticleBoxModel{
 if(shape?.mode!=="circle")return bounds;const size=Math.min(bounds.width,bounds.height);
 return{x:bounds.x+(bounds.width-size)/2,y:bounds.y+(bounds.height-size)/2,width:size,height:size};
}
/** Print-point path shared by canvas clipping, helper outlines and PDF clips. */
export function shapeCommands(b:ArticleBoxModel,shape?:SandboxShape):ShapeCommand[]{
 if(shape?.mode==="object"&&shape.contour?.points.length){return shape.contour.points.map((p,i)=>({op:i?"L":"M",x:b.x+p.x*b.width,y:b.y+p.y*b.height} as ShapeCommand)).concat({op:"Z"});}
 const frame=imageShapeBounds(b,shape),x=frame.x,y=frame.y,w=frame.width,h=frame.height;
 const r=shape?.mode==="circle"?w/2:shape?.mode==="rounded"?Math.min(w/2,h/2,Math.max(0,shape.radius??6)):0,k=.5522847498307936;
 if(!r)return[{op:"M",x,y},{op:"L",x:x+w,y},{op:"L",x:x+w,y:y+h},{op:"L",x,y:y+h},{op:"Z"}];
 return[{op:"M",x:x+r,y},{op:"L",x:x+w-r,y},{op:"C",x1:x+w-r+k*r,y1:y,x2:x+w,y2:y+r-k*r,x:x+w,y:y+r},
  {op:"L",x:x+w,y:y+h-r},{op:"C",x1:x+w,y1:y+h-r+k*r,x2:x+w-r+k*r,y2:y+h,x:x+w-r,y:y+h},
  {op:"L",x:x+r,y:y+h},{op:"C",x1:x+r-k*r,y1:y+h,x2:x,y2:y+h-r+k*r,x,y:y+h-r},
  {op:"L",x,y:y+r},{op:"C",x1:x,y1:y+r-k*r,x2:x+r-k*r,y2:y,x:x+r,y},{op:"Z"}];
}
export function traceShape(context:Pick<CanvasRenderingContext2D,"beginPath"|"moveTo"|"lineTo"|"bezierCurveTo"|"closePath">,b:ArticleBoxModel,s?:SandboxShape){
 context.beginPath();for(const p of shapeCommands(b,s)){if(p.op==="M")context.moveTo(p.x,p.y);else if(p.op==="L")context.lineTo(p.x,p.y);else if(p.op==="C")context.bezierCurveTo(p.x1,p.y1,p.x2,p.y2,p.x,p.y);else context.closePath();}
}
/** Conservative scan bands, rather than a circular bounding rectangle. Bands
 * feed the existing rectangular-obstacle body engine without changing it. */
export function shapeExclusionBands(input:ArticleBoxModel,shape?:SandboxShape,step=2):ArticleBoxModel[]{
 const b=imageShapeBounds(input,shape),padding=Math.max(0,shape?.padding??3.4);
 if(!shape||shape.mode==="rectangle"&&!shape.contour||shape.mode==="object"&&!shape.contour)return[{x:b.x-padding,y:b.y-padding,width:b.width+2*padding,height:b.height+2*padding}];
 const result:ArticleBoxModel[]=[],size=Math.max(.5,Math.min(4,step));
 if(shape.contour){
  const radius=shape.mode==="circle"?b.width/2:shape.mode==="rounded"?Math.min(b.width/2,b.height/2,shape.radius??6):0;
  for(const row of shape.contour.bands){
   const y=row.y*b.height,height=row.height*b.height,distance=y+height<radius?radius-y-height:y>b.height-radius?y-(b.height-radius):0,inset=distance?radius-Math.sqrt(Math.max(0,radius*radius-distance*distance)):0;
   const left=Math.max(row.left*b.width,inset),right=Math.min(row.right*b.width,b.width-inset);
   if(right>left)result.push({x:b.x+left-padding,y:b.y+y-padding,width:right-left+2*padding,height:height+2*padding});
  }
  return result;
 }
 const radius=shape.mode==="circle"?b.width/2:Math.min(b.width/2,b.height/2,shape.radius??6);
 for(let y=0;y<b.height;y+=size){const height=Math.min(size,b.height-y),distance=y+height<radius?radius-y-height:y>b.height-radius?y-(b.height-radius):0;
  const inset=distance?radius-Math.sqrt(Math.max(0,radius*radius-distance*distance)):0;
  result.push({x:b.x+inset-padding,y:b.y+y-padding,width:Math.max(.01,b.width-2*inset)+2*padding,height:height+2*padding});}
 return result;
}
/** The rectangular region engine lays complete lines into each free region.
 * Sub-line scan strips would fragment the side space into unusable slivers.
 * Reserve conservative, non-overlapping line-height bands instead, retaining
 * the curved boundary while giving the unchanged body engine usable rows. */
export function shapeFlowBands(input:ArticleBoxModel,shape:SandboxShape|undefined,lineHeight:number,originY=0):ArticleBoxModel[]{
 const scan=shapeExclusionBands(input,shape);
 if(!shape||shape.mode==="rectangle"&&!shape.contour||shape.mode==="object"&&!shape.contour)return scan;
 const step=Math.max(1,Math.ceil(lineHeight)),top=Math.min(...scan.map(b=>b.y)),bottom=Math.max(...scan.map(b=>b.y+b.height)),result:ArticleBoxModel[]=[];
 for(let y=originY+Math.floor((top-originY)/step)*step;y<bottom;y+=step){
  const rows=scan.filter(b=>b.y<y+step-.00001&&b.y+b.height>y+.00001);
  if(!rows.length)continue;
  const x=Math.min(...rows.map(b=>b.x)),right=Math.max(...rows.map(b=>b.x+b.width));
  result.push({x,y,width:right-x,height:step});
 }
 return result;
}
export function validateSandboxShape(shape:SandboxShape|undefined){
 if(shape===undefined)return;
 if(!shape||typeof shape!=="object"||!["rectangle","rounded","circle","object"].includes(shape.mode)||Object.keys(shape).some(k=>!["mode","radius","padding","whiteTolerance","contour","visible"].includes(k)))throw Error("Invalid box shape.");
 for(const key of ["radius","padding","whiteTolerance"] as const){const n=shape[key];if(n!==undefined&&(!Number.isFinite(n)||n<0||n>(key==="whiteTolerance"?100:144)))throw Error("Invalid shape spacing or tolerance.");}
 if(shape.visible!==undefined&&typeof shape.visible!=="boolean")throw Error("Invalid exclusion visibility.");
 const c=shape.contour;if(!c)return;
 if(c.version!==1||!/^\w{64}$/.test(c.sourceHash)||!Number.isFinite(c.confidence)||c.confidence<0||c.confidence>1||![c.width,c.height].every(n=>Number.isInteger(n)&&n>=1&&n<=256)||!Array.isArray(c.points)||c.points.length<3||c.points.length>1024||!Array.isArray(c.bands)||c.bands.length>256||c.points.some(p=>![p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))||c.bands.some(r=>![r.y,r.height,r.left,r.right].every(n=>Number.isFinite(n)&&n>=0&&n<=1)||r.left>r.right||r.y+r.height>1.00001))throw Error("Invalid foreground contour.");
}

/** Object masks follow the same committed pan/zoom as the bitmap. The stored
 * mask remains reusable; transformed geometry is derived without decoding. */
export function croppedObjectShape(shape:SandboxShape,b:ArticleBoxModel,crop?:Partial<ImageCropTransform>):SandboxShape{
 const c=shape.contour;if(!c||isIdentityImageCrop(crop))return shape;
 const draw=computeImageDrawRect({...b,x:0,y:0},crop),clamp=(n:number)=>Math.min(1,Math.max(0,n)),x=(n:number)=>clamp((draw.x+n*draw.width)/b.width),y=(n:number)=>clamp((draw.y+n*draw.height)/b.height);
 const points=c.points.map(p=>({x:x(p.x),y:y(p.y)})),bands=c.bands.map(r=>{const top=y(r.y),bottom=y(r.y+r.height);return{y:top,height:bottom-top,left:x(r.left),right:x(r.right)};}).filter(r=>r.height>0&&r.right>r.left);
 return{...shape,contour:bands.length?{...c,points,bands}:undefined};
}
