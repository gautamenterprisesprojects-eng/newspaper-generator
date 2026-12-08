import { composeArticleBox } from "./composeArticleBox";
import { createCliffDualPhotoFixture } from "./CliffDualPhotoGapTests";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";

export const CLIFF_PHOTO_REFERENCE_HEADLINES = [
  "Cristiano Ronaldo retires from international football, ending a golden era for Portugal",
  "Virat Kohli breaks Sachin Tendulkar's record in ODI run chases, achieves new milestone in cricket",
  "End of an era in football: Who will take over after the retirement of Messi and Ronaldo?",
  "Brazil and UK regulatory changes impact Inspired Entertainment's quarterly results",
  "Global markets remain uncertain about investments in artificial intelligence",
  "Mahindra & Mahindra's Q2 profit rises by 25 percent, driven by strong momentum in auto business",
];

export function getCliffVisiblePhotoClearances(layout: ReturnType<typeof composeArticleBox>) {
  const image = layout.image;
  if (!image || layout.caption) return [];
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw Error("Native canvas metrics required");
  const foot = image.y + image.height;
  return layout.body.columns.filter(column => column.lines.length &&
    column.x >= image.x - .5 && column.x + column.width <= image.x + image.width + .5 &&
    column.lines[0].y >= foot - .5).map(column => {
    const line = column.lines[0];
    const tops = (line.segments?.length ? line.segments : [line]).filter(run => run.text.trim()).map(run => {
      context.font = createCanvasFontString(run.style.fontFamily, run.style.fontSize, run.style.fontStyle);
      context.textBaseline = "top";
      return run.y - context.measureText(run.text).actualBoundingBoxAscent;
    });
    return Math.min(...tops) - foot;
  });
}

export function runCliffPhotoBottomClearanceTests() {
  let cases = 0, belowPhotoColumns = 0, minimumGapPt = Infinity, maximumGapPt = 0;
  for (const number of [1, 2, 3, 4, 5, 6]) for (const height of [84, 108, 128.56, 150]) for (const phase of [0, 5]) {
    const frame = createCliffDualPhotoFixture(number, height, phase);
    frame.articleData.headline = CLIFF_PHOTO_REFERENCE_HEADLINES[number - 1];
    const source = JSON.stringify(frame);
    const layout = composeArticleBox(frame, frame.articleData, frame.compositionSettings);
    if (JSON.stringify(frame) !== source) throw Error("Publisher photo settings changed");
    if (!layout.image) throw Error("Photo removed");
    for (const gap of getCliffVisiblePhotoClearances(layout)) {
      if (gap < 8.99 || gap > 12.26) throw Error(`Photo clearance does not match the reference: ${number}/${height}/${phase}: ${gap}`);
      belowPhotoColumns++; minimumGapPt = Math.min(minimumGapPt, gap); maximumGapPt = Math.max(maximumGapPt, gap);
    }
    for (const column of layout.body.columns) for (const line of column.lines) {
      const image = layout.image;
      if (Math.min(line.x + line.width, image.x + image.width) - Math.max(line.x, image.x) > .1 &&
          Math.min(line.y + line.height, image.y + image.height) - Math.max(line.y, image.y) > .1) throw Error("Photo overlaps body text");
      if (line.x < -.01 || line.y < -.01 || line.x + line.width > frame.width + .01 ||
          line.y + line.height > frame.height + .01) throw Error("Text exceeds the frame");
      if (Math.abs((frame.y + line.y) / 12 - Math.round((frame.y + line.y) / 12)) > .001) throw Error("Body baseline changed");
    }
    cases++;
  }
  if (belowPhotoColumns < 40) throw Error("Insufficient below-photo coverage");
  return { cases, belowPhotoColumns, minimumGapPt, maximumGapPt, sharedBaselines: true, photoOverlap: false, publisherSettingsUnchanged: true };
}
