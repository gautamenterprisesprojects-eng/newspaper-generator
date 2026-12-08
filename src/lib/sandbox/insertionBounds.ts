import {contentBounds} from "./model";
import {sandboxHeaderHeight} from "./publisherHeader";
import type {SandboxDocument} from "./types";

/** Imported masters can start above their resolved masthead. New objects use
 * the visible header reservation without moving any existing page content. */
export function sandboxInsertionBounds(document:SandboxDocument){
 const area=contentBounds(document),header=sandboxHeaderHeight(document);
 const y=Math.max(area.y,header>0?header+3:area.y);
 return {...area,y,height:Math.max(1,area.y+area.height-y)};
}
