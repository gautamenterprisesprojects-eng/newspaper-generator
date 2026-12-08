import type { StoryFrame } from "@/types/editor";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";

/** The source opinion column can hold more than the feed's longest 1000-word
 * tier. Fit automatic imports with the smallest readable size adjustment while
 * preserving every measured frame/image. Manual copy never uses this path. */
export function fitSwadeshPage6Newswire(story: StoryFrame, manualPinned?: boolean): StoryFrame {
  if (manualPinned || richTextToPlainText(story.articleData.body).split(/\s+/u).length < 600) return story;
  const fill = (frame: StoryFrame) => composeArticleBox(frame, frame.articleData, frame.compositionSettings).metrics.bodyFillPercent;
  const initial = fill(story);
  if (story.templateStoryNumber !== 2) {
    if (initial >= 90) return story;
    // A long sentence can otherwise remove several final lines from a small
    // section. Try the closest sizes first; keep an authentic sentence ending.
    let best = story, bestFill = initial;
    for (let step = 1; step <= 8; step++) for (const direction of [-1, 1]) {
      const candidate = { ...story, bodyFontSize: story.bodyFontSize + direction * step / 10 };
      const candidateFill = fill(candidate);
      if (candidateFill > bestFill) { best = candidate; bestFill = candidateFill; }
      if (candidateFill >= 90) return candidate;
    }
    return best;
  }
  if (initial >= 95) return story;
  let low = story.bodyFontSize, high = Math.max(low, 13.5);
  let best = { ...story, bodyFontSize: high };
  if (fill(best) < 95) return best;
  for (let i = 0; i < 8; i++) {
    const size = (low + high) / 2, candidate = { ...story, bodyFontSize: size };
    if (fill(candidate) >= 95) { best = candidate; high = size; }
    else low = size;
  }
  return best;
}
