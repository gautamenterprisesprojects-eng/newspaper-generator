import type { ArticleLayout, ArticleLayoutTextBlock, EditorObjectType, EditorSelectionBounds } from "@/types/editor";
import { isReferenceLayout, referenceImageParts, referenceTextBlocks } from "./ReferenceEditingModel";
import { referenceColumnStream } from "./ReferenceBodyStreams";

type Target = { type: EditorObjectType; bounds: EditorSelectionBounds };
export function getReferenceObjectBounds(layout: ArticleLayout): Target[] | null {
  if (!isReferenceLayout(layout)) return null;
  const result: Target[] = [];
  // Each actual text region gets a target. A page-sized body rectangle would
  // otherwise intercept the headline, dateline, callouts and blank gutters.
  for (const column of layout.body.columns) if (column.width > 0 && column.height > 0) {
    const key = referenceColumnStream(column);
    result.push({ type: key === "main" ? "body" : `referenceBody:${key}`, bounds: { x: column.x, y: column.y, width: column.width, height: column.height } });
  }
  const add = (type: EditorObjectType, block?: ArticleLayoutTextBlock | null) => {
    if (block && (block.frameBounds?.width ?? block.width) > 0 && (block.frameBounds?.height ?? block.height) > 0) result.push({ type, bounds: block.frameBounds ?? { x: block.x, y: block.y, width: block.width, height: block.height } });
  };
  add("headline", layout.headline); add("subheadline", layout.subheadline); add("byline", layout.byline);
  add("kicker", layout.kicker?.textBlock); add("strap", layout.strap?.textBlock);
  add("caption", layout.caption?.textBlock); add("credit", layout.caption?.creditBlock); add("source", layout.caption?.sourceBlock);
  referenceTextBlocks(layout).forEach((block, i) => { if (block !== layout.subheadline && block !== layout.headline && block !== layout.byline) add(`referenceText:${i}`, block); });
  if (layout.image) result.push({ type: "image", bounds: layout.image });
  referenceImageParts(layout).forEach(p => { if (!p.hidden) result.push({ type: `referenceImage:${p.key}`, bounds: p.frame }); });
  return result;
}
