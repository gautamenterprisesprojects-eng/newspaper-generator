import type {ArticleLayoutTextLine} from "@/types/editor";
/** Return logical line coordinates for a single scale around the line origin. */
export function unscaleRegionLine(line:ArticleLayoutTextLine,scale:number):ArticleLayoutTextLine{
 return {...line,width:line.width/scale,scaleX:1,segments:line.segments?.map(segment=>({...segment,x:line.x+(segment.x-line.x)/scale,width:segment.width/scale,scaleX:1}))};
}
