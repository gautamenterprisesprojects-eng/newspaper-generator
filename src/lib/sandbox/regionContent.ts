import type {SemanticRegion} from "./regions";

/** Borders are centred on the authored rectangle. Padding is measured from
 * that rectangle and already consumes the interior half-stroke when larger.
 * Reserve only the uncovered portion; never subtract the same inset twice. */
export function regionContent(region:SemanticRegion){
 const stroke=Math.max(0,region.borderWidth??0)/2,insets=region.contentInsets;
 const left=Math.max(insets?.left??region.padding,stroke),right=Math.max(insets?.right??region.padding,stroke),top=Math.max(insets?.top??region.padding,stroke),bottom=Math.max(insets?.bottom??region.padding,stroke);
 return {x:region.x+left,y:region.y+top,width:Math.max(1,region.width-left-right),height:Math.max(1,region.height-top-bottom),inset:Math.max(left,right,top,bottom)};
}
