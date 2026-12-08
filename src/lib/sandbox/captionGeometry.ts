import type {ArticleBoxModel} from "@/types/editor";
import type {SandboxElement} from "./types";

/** A direct caption resize owns its chosen dimensions. Compare canvas edits
 * with the displayed frame, whose measured AUTO height may differ from the
 * archived draft height. Moving that frame must not disable automatic fitting. */
export function commitCaptionBounds(element:SandboxElement,bounds:ArticleBoxModel,reference=element.bounds):SandboxElement {
 if(element.semantic?.role!=="caption"||!element.text)return element;
 const width=Math.abs(bounds.width-reference.width)>.01,height=Math.abs(bounds.height-reference.height)>.01;
 if(!width&&!height)return element;
 return {...element,text:{...element.text,region:{...element.text.region,width:bounds.width,height:bounds.height,
  ...(width?{widthMode:"MANUAL" as const}:{}),...(height?{heightMode:"MANUAL" as const}:{})}}};
}
