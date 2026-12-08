import type { ArticleBoxModel } from "@/types/editor";
import { overlaps, pt } from "./model";

/** Finds room for a new frame without moving or resizing any existing frame. */
export function findFrameSpace(area:ArticleBoxModel,occupied:ArticleBoxModel[],size:{width:number;height:number},gap:number,minimum={width:pt(22),height:pt(25)}):ArticleBoxModel|undefined {
 let spaces=[area];
 for(const b of occupied){const o={x:b.x-gap,y:b.y-gap,width:b.width+gap*2,height:b.height+gap*2};
  spaces=spaces.flatMap(s=>{if(!overlaps(s,o))return [s];const x=Math.max(s.x,o.x),y=Math.max(s.y,o.y),right=Math.min(s.x+s.width,o.x+o.width),bottom=Math.min(s.y+s.height,o.y+o.height);
   return [{x:s.x,y:s.y,width:s.width,height:y-s.y},{x:s.x,y:bottom,width:s.width,height:s.y+s.height-bottom},{x:s.x,y,width:x-s.x,height:bottom-y},{x:right,y,width:s.x+s.width-right,height:bottom-y}].filter(r=>r.width>=minimum.width&&r.height>=minimum.height);
  });
 }
 const candidates=spaces.map(s=>({...s,width:Math.min(size.width,s.width),height:Math.min(size.height,s.height)})).filter(b=>b.width>=minimum.width&&b.height>=minimum.height);
 return candidates.sort((a,b)=>b.width*b.height-a.width*a.height||a.y-b.y||a.x-b.x)[0];
}
