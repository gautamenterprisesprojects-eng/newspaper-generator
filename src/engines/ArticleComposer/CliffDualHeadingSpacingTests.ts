import { composeArticleBox } from "./composeArticleBox";
import { createCliffDualPhotoFixture } from "./CliffDualPhotoGapTests";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";
import type { ArticleLayoutTextLine } from "@/types/editor";

export const CLIFF_SPACING_HEADLINES = [
  "India vs New Zealand 1st ODI: Rohit, Kohli return to Auckland to open the innings",
  "Paris Masters: Alexander Zverev defeated, Novak Djokovic's ATP Finals hopes dashed",
  "UEFA Champions League: Arsenal and Manchester City secure impressive wins, Liverpool defeated",
  "Major financial scam on stock platform: 30 investors lose over Rs 100 crore",
  "Global markets stir after US midterm election results; oil and data center stocks decline",
  "Stability reporting expands in Asia-Pacific, but business resilience remains a challenge",
];

export const CLIFF_REVIEW_HEADLINES = [
  "Lakshya Sen reveals decline in form and struggles with injuries after All England",
  "Como make Champions League history; thrash Lens 9-1 in record-breaking win",
  "Virat Kohli's net worth and investments: A vast empire beyond the cricket field",
  "Sensex jumps 1,500 points, Nifty nears 24,400",
  "The Importance of the 'Misery Index' Amid Rising Inflation and Economic Challenges in Australia",
  "Google launches its experimental AI app 'Dreambeans' in India",
];

export const CLIFF_BYLINE_PHOTO_HEADLINES = [
  "Mikel Arteta unhappy with Arsenal's performance after victory against Slavia Prague",
  "Miami football star receiver Malachi Toney injured during practice; medical team evaluating",
  "Majestoso Derby at Brasiliao: Preparations for a thrilling match between São Paulo and Corinthians",
  "US election results and falling crude oil prices lead to big gains in Indian stock markets",
  "Gold prices rise marginally, crude oil prices fall",
  "Narayan Health to expand to 7,800 + beds by 2030",
];

export const CLIFF_COMPACT_HEADLINES = [
  "Spanish football world mourns death of player following cardiac arrest during match",
  "PV Sindhu aims for consistency after title win at Hylo Open",
  CLIFF_BYLINE_PHOTO_HEADLINES[2],
  CLIFF_BYLINE_PHOTO_HEADLINES[3],
  CLIFF_BYLINE_PHOTO_HEADLINES[4],
  CLIFF_BYLINE_PHOTO_HEADLINES[5],
];

const inkEdge = (line: ArticleLayoutTextLine, bottom: boolean) => {
  const context = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  if (!context) throw Error("Loaded native fonts are required for spacing checks");
  context.font = createCanvasFontString(line.style.fontFamily, line.style.fontSize, line.style.fontStyle);
  context.textBaseline = "top";
  const m = context.measureText(line.text);
  return line.y + (bottom ? m.actualBoundingBoxDescent : -m.actualBoundingBoxAscent);
};
export function measureCliffHeadingSpacing(layout: ReturnType<typeof composeArticleBox>) {
  const last = layout.headline.lineBoxes.at(-1)!;
  const titleBottom = Math.max(...(last.segments?.length ? last.segments : [last]).map(line => inkEdge(line, true)));
  const runs = layout.byline.lineBoxes.flatMap(line => line.segments?.length ? line.segments : [line])
    .filter(line => !("role" in line && line.role === "byline-dot"));
  const labelTop = Math.min(...runs.map(line => inkEdge(line, false)));
  const labelBottom = Math.max(...runs.map(line => inkEdge(line, true)));
  const body = layout.body.columns.flatMap(c => c.lines);
  const lead = body.filter(line => line.x < layout.byline.x + layout.byline.width - .1 &&
    line.x + line.width > layout.byline.x + .1 && line.y > layout.byline.y);
  return { titleBottom, labelTop, labelBottom, headlineLines: layout.headline.lineCount,
    headlineToBylineGap: labelTop - titleBottom,
    headlineToBodyGap: Math.min(...body.map(line => inkEdge(line, false))) - titleBottom,
    headlineToImageGap: layout.image ? layout.image.y - titleBottom : null,
    bylineToBodyGap: Math.min(...lead.map(line => inkEdge(line, false))) - labelBottom,
    bylineToPhotoTopGap: layout.image ? labelTop - layout.image.y : null,
    firstLeadBodyY: Math.min(...lead.map(line => line.y)), bylineY: layout.byline.y };
}

export function createCliffHeadingFixture(number: number, phase = 0) {
  const frame = createCliffDualPhotoFixture(number, number === 3 ? 179.28 : number === 2 ? 85.71 : 108, phase);
  return { ...frame, articleData: { ...frame.articleData, headline: CLIFF_SPACING_HEADLINES[number - 1],
    subheadline: "", author: "THE CLIFF NEWS", location: "New Delhi", agency: "" } };
}

export function runCliffDualHeadingSpacingTests() {
  const checks = [];
  for (const headlines of [CLIFF_SPACING_HEADLINES, CLIFF_REVIEW_HEADLINES, CLIFF_BYLINE_PHOTO_HEADLINES, CLIFF_COMPACT_HEADLINES])
  for (const phase of [0, 5]) for (const number of [1, 2, 3, 4, 5, 6]) {
    const fixture = createCliffHeadingFixture(number, phase);
    const frame = { ...fixture, articleData: { ...fixture.articleData, headline: headlines[number - 1] } };
    const layout = composeArticleBox(frame, frame.articleData, frame.compositionSettings);
    const gap = measureCliffHeadingSpacing(layout);
    if (gap.headlineToBylineGap < 4.99 || (gap.headlineToBylineGap > 7 && (!layout.image || gap.bylineToBodyGap > 7.05)))
      throw Error("Extra headline clearance is only for the photo/copy-aligned dateline: " + JSON.stringify({ number, phase, ...gap }));
    if (number === 2 && Math.min(gap.headlineToBylineGap, gap.headlineToBodyGap,
        gap.headlineToImageGap ?? Infinity) > 5.05)
      throw Error("Do not leave more than 5pt below the upper-right headline: " + JSON.stringify({ phase, ...gap }));
    if (gap.bylineToBodyGap < 1 || gap.bylineToBodyGap > 7.25)
      throw Error("Keep the dateline close to its existing copy: " + JSON.stringify({ number, phase, ...gap }));
    if (gap.bylineToPhotoTopGap !== null && gap.bylineToPhotoTopGap < -.3 && gap.bylineToBodyGap > 3.05)
      throw Error("Use available space to align the dateline to the photo: " + JSON.stringify({ number, phase, ...gap }));
    if (gap.headlineLines === 1 && (gap.headlineToBodyGap < 4.5 ||
        (gap.headlineToImageGap !== null && gap.headlineToImageGap < 4.5)))
      throw Error("Single-line headline needs five points of printed clearance: " + JSON.stringify({ number, phase, ...gap }));
    for (const line of layout.body.columns.flatMap(c => c.lines)) {
      const image = layout.image;
      if (image && Math.min(line.x + line.width, image.x + image.width) - Math.max(line.x, image.x) > .1 &&
          Math.min(line.y + line.height, image.y + image.height) - Math.max(line.y, image.y) > .1)
        throw Error("Body must not overlap the photo");
      if (line.y + line.height > frame.height + .01 || line.x + line.width > frame.width + .01)
        throw Error("Body must remain in its frame");
      if (Math.abs((frame.y + line.y) / 12 - Math.round((frame.y + line.y) / 12)) > .001)
        throw Error("Preserve the shared body baseline");
    }
    checks.push({ number, phase, ...gap });
  }
  return { cases: checks.length, headlineClearance: true, liftedBylines: true,
    sharedBaselines: true, photoOverlap: false, checks };
}
