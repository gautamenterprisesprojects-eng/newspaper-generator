import type {SandboxElement} from "./types";
import {isNewsLink} from "./newsLink";
export type ContextualKind="text"|"image"|"container"|"newsLink"|"exclusion"|"decoration"|"selection"|"locked";
export function contextualKind(elements:SandboxElement[]):ContextualKind|null {
 if(!elements.length)return null;if(elements.length>1)return "selection";const e=elements[0];if(e.locked)return "locked";
 if(isNewsLink(e))return "newsLink";if(e.image)return "image";if(e.kind==="exclusion")return "exclusion";if(e.text)return "text";return e.article?"container":"decoration";
}
export type ToolbarAnchor={left:number;top:number;width:number;height:number};
export function toolbarPosition(anchor:ToolbarAnchor,width:number,height:number,viewport:{width:number;height:number},placement:"auto"|"below"="auto"){
 const margin=8,x=Math.max(margin,Math.min(viewport.width-width-margin,anchor.left)),above=anchor.top-height-10,below=anchor.top+anchor.height+10;
 return {left:x,top:Math.max(margin,Math.min(viewport.height-height-margin,placement==="below"&&below+height<=viewport.height-margin?below:above>=margin?above:below))};
}
