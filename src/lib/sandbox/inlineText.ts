/** Selection offsets are UTF-16 (DOM contract), snapped to Unicode graphemes. */
const segmenter=new Intl.Segmenter("hi",{granularity:"grapheme"});
export function graphemeBoundaries(text:string){return [...Array.from(segmenter.segment(text),s=>s.index),text.length];}
export function snapGrapheme(text:string,offset:number,direction:"nearest"|"before"|"after"="nearest"){
 const bounds=graphemeBoundaries(text),before=bounds.filter(n=>n<=offset).at(-1)??0,after=bounds.find(n=>n>=offset)??text.length;
 return direction==="before"?before:direction==="after"?after:offset-before<after-offset?before:after;
}
export function textOffset(root:Node,node:Node,offset:number){const range=document.createRange();range.selectNodeContents(root);try{range.setEnd(node,offset);return range.toString().length;}catch{return 0;}}
export function selectTextOffsets(root:Node,start:number,end=start){
 if(start>end){selectTextOffsets(root,end,start);const selection=window.getSelection();if(selection?.anchorNode&&selection.focusNode){const anchor=selection.anchorNode,anchorOffset=selection.anchorOffset;selection.collapse(selection.focusNode,selection.focusOffset);selection.extend(anchor,anchorOffset);}return;}
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),range=document.createRange();let at=0,node:Node|null,first=false;
 while((node=walker.nextNode())){const length=node.textContent?.length??0;if(!first&&start<=at+length){range.setStart(node,Math.max(0,start-at));first=true;}if(first&&end<=at+length){range.setEnd(node,Math.max(0,end-at));const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);return;}at+=length;}
 range.selectNodeContents(root);range.collapse(false);window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(range);
}
export function caretAtPoint(root:HTMLElement,x:number,y:number){
 const doc=document as Document & {caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};
 const pos=doc.caretPositionFromPoint?.(x,y),range=doc.caretRangeFromPoint?.(x,y),node=pos?.offsetNode??range?.startContainer,offset=pos?.offset??range?.startOffset??0;
 if(node&&root.contains(node)){const n=textOffset(root,node,offset);selectTextOffsets(root,snapGrapheme(root.textContent??"",n));}
 else selectTextOffsets(root,0);
}
/** Preserve every unseen source word when editing the fitted body. No global replace. */
export function locateVisibleCopy(source:string,visible:string,from=0):{start:number;end:number}|null {
 const words=visible.trim().split(/\s+/u).filter(Boolean);if(!words.length)return {start:from,end:from};
 const expression=words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("\\s+");
 const match=new RegExp(expression,"u").exec(source.slice(from));return match?{start:from+match.index,end:from+match.index+match[0].length}:null;
}
