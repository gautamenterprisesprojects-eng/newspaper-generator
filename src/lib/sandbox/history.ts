import type { SandboxDocument } from "./types";
type Patch=Partial<SandboxDocument>;
export type LayoutHistory={past:{forward:Patch;inverse:Patch}[];future:{forward:Patch;inverse:Patch}[]};
export const emptyHistory=():LayoutHistory=>({past:[],future:[]});
export function recordLayout(history:LayoutHistory,before:SandboxDocument,after:SandboxDocument):LayoutHistory {
 const forward:Patch={},inverse:Patch={};
 for(const key of new Set([...Object.keys(before),...Object.keys(after)]) as Set<keyof SandboxDocument>) if(before[key]!==after[key]) {Object.assign(forward,{[key]:after[key]});Object.assign(inverse,{[key]:before[key]});}
 if(!Object.keys(forward).length)return history;
 return {past:[...history.past,{forward,inverse}].slice(-60),future:[]};
}
export function stepHistory(document:SandboxDocument,history:LayoutHistory,redo=false){
 const list=redo?history.future:history.past,operation=list.at(-1);if(!operation)return {document,history};
 return {document:{...document,...(redo?operation.forward:operation.inverse)},history:redo?{past:[...history.past,operation],future:history.future.slice(0,-1)}:{past:history.past.slice(0,-1),future:[...history.future,operation]}};
}
