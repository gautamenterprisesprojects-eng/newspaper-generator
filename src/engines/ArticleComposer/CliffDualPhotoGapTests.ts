import { composeArticleBox } from "./composeArticleBox";
import { createStoryFrame } from "@/store/editorStore";
import { prototypeArticle } from "@/data/prototypeArticle";
import { CLIFF_DUAL_SECTION_BOUNDS, CLIFF_DUAL_SECTION_ID, CLIFF_DUAL_SECTION_SLOTS, prepareCliffDualSectionStory, resolveCliffDualSectionLayout } from "@/engines/TemplateLayout/CliffDualSection";
import { measureTextInkMetrics } from "@/engines/TypographyEngine/TextMeasure";
import type { StoryColumnSpan } from "@/types/editor";

export function createCliffDualPhotoFixture(number: number, photoHeight: number, phase = 0) {
  const layout = resolveCliffDualSectionLayout({ templateId: CLIFF_DUAL_SECTION_ID, pageWidth: 969,
    contentX: CLIFF_DUAL_SECTION_BOUNDS.x, contentY: 43.68421052631579,
    contentWidth: CLIFF_DUAL_SECTION_BOUNDS.width, contentHeight: 1440, columnCount: 6, gutter: 11.27 });
  const slot = layout.slots.find(s => s.storyNumber === number)!;
  const frame = prepareCliffDualSectionStory({ ...createStoryFrame({ ...slot, id: `photo-${number}`,
    columnStart: slot.columnStart as StoryColumnSpan, columnSpan: slot.columnSpan as StoryColumnSpan,
    templateStoryNumber: number, articleData: { ...structuredClone(prototypeArticle),
      headline: number === 3 ? "Rohit Sharma to target several major records in ODI series against New Zealand"
        : "Red Bulls face major challenge against RSC Anderlecht in Europa League",
      body: "Agencies reviewed the latest developments and provided details of the event. Officials confirmed the plans after a meeting with representatives from the city. ".repeat(25),
    } }), contentLanguage: "english" }, true, number <= 3 ? "Sports" : "Business");
  return { ...frame, y: frame.y + phase, imageHeight: photoHeight };
}

export function getCliffPhotoClearances(layout: ReturnType<typeof composeArticleBox>) {
  if (!layout.image) return [];
  const image = layout.image, foot = Math.max(image.y + image.height,
    layout.caption ? layout.caption.y + layout.caption.height : 0);
  return layout.body.columns.filter(c => c.x >= image.x - .5 && c.x + c.width <= image.x + image.width + .5 &&
    c.lines.length && c.lines[0].y >= foot - .5).map(c => {
    const line = c.lines[0], ink = measureTextInkMetrics({ text: line.text, ...line.style }, false);
    if (!ink) throw Error("Native font metrics required");
    const offset = Math.min(line.style.fontSize * .78,
      line.style.fontSize * line.style.lineHeight / 2 + (ink.fontAscent - ink.fontDescent) / 2) - ink.actualAscent;
    return line.y + offset - foot;
  });
}

export function runCliffDualPhotoGapTests() {
  let cases = 0, belowPhotoColumns = 0, maximumGapPt = 0;
  for (const { number } of CLIFF_DUAL_SECTION_SLOTS) for (const height of [84, 108, 128.56, 150]) for (const phase of [0, 5]) {
    const frame = createCliffDualPhotoFixture(number, height, phase);
    const layout = composeArticleBox(frame, frame.articleData, frame.compositionSettings);
    if (!layout.image || layout.headline.lineCount > 2 || !layout.body.lineCount) throw Error("Preserve the photo, title and body");
    for (const gap of getCliffPhotoClearances(layout)) {
      if (gap < .49 || gap > 15) throw Error(`Photo gap remains or text touches photo: slot ${number}, height ${height}, phase ${phase}, gap ${gap}`);
      maximumGapPt = Math.max(maximumGapPt, gap);belowPhotoColumns++;
    }
    for (const col of layout.body.columns) for (const line of col.lines) {
      const i = layout.image;
      if (Math.min(line.x + line.width, i.x + i.width) - Math.max(line.x, i.x) > .1 &&
          Math.min(line.y + line.height, i.y + i.height) - Math.max(line.y, i.y) > .1) throw Error("Body overlaps the photo");
      if (line.y + line.height > frame.height + .01 || line.x + line.width > frame.width + .01) throw Error("Body exceeds the frame");
      if (Math.abs((frame.y + line.y) / 12 - Math.round((frame.y + line.y) / 12)) > .001) throw Error("Shared body baseline changed");
    }
    cases++;
  }
  if (belowPhotoColumns < 40) throw Error("Insufficient photo-foot coverage");
  return { cases, belowPhotoColumns, maximumGapPt, photoOverlap: false, sharedBaselines: true };
}
