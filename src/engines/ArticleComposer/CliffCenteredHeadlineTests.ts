import { composeArticleBox } from "./composeArticleBox";
import { CLIFF_COMPACT_HEADLINES, createCliffHeadingFixture, measureCliffHeadingSpacing } from "./CliffDualHeadingSpacingTests";
import { fitCliffCenteredHeadlinePair } from "@/engines/TemplateLayout/CliffDualSection";
import { createCanvasFontString } from "@/engines/TypographyEngine/TextMeasure";
import type { ArticleLayoutTextLine } from "@/types/editor";

export const CLIFF_CENTERED_HEADLINES = [
  CLIFF_COMPACT_HEADLINES[0], CLIFF_COMPACT_HEADLINES[1], CLIFF_COMPACT_HEADLINES[2],
  "Quarterly results season in the corporate world: Financial performance of major companies fluctuates",
  CLIFF_COMPACT_HEADLINES[4], "APEC 2026: The Need to Chart a New Course for Global Trade Rules",
];

export function headlineInkWidth(line: ArticleLayoutTextLine): number {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = createCanvasFontString(line.style.fontFamily, line.style.fontSize, line.style.fontStyle);
  const m = ctx.measureText(line.text);
  return m.actualBoundingBoxLeft + m.actualBoundingBoxRight +
    (line.style.letterSpacing ?? 0) * Math.max(0, Array.from(line.text).length - 1) +
    (line.style.wordSpacing ?? 0) * (line.text.match(/\s/gu)?.length ?? 0);
}

export function runCliffCenteredHeadlineTests() {
  const checks = [];
  for (const phase of [0, 5]) for (const number of [1, 2, 3, 4, 5, 6]) {
    const f = createCliffHeadingFixture(number, phase);
    f.articleData.headline = CLIFF_CENTERED_HEADLINES[number - 1];
    const layout = composeArticleBox(f, f.articleData, f.compositionSettings), title = layout.headline;
    const widths = title.lineBoxes.map(headlineInkWidth);
    if (title.lineCount === 2 && widths[0] <= widths[1] + .1) throw Error("Centered second row must be shorter: " + JSON.stringify({ number, widths }));
    if (title.lineBoxes.some(line => (line.measuredWidth ?? 0) > title.width)) throw Error("Headline overflows its frame");
    if (title.lineBoxes.map(line => line.text).join(" ") !== title.text) throw Error("Headline copy changed");
    if (title.lineBoxes.length === 2 && title.lineBoxes[1].text.split(/\s/u).length < 2) throw Error("Orphaned final word");
    for (const line of title.lineBoxes) {
      const width = line.measuredWidth ?? 0;
      const x = line.segments?.[0]?.x ?? title.x + (title.width - width) / 2;
      if (Math.abs(x - (title.x + (title.width - width) / 2)) > .5) throw Error("Headline is not centered");
    }
    for (const align of ["left", "right"] as const) {
      if (fitCliffCenteredHeadlinePair(title.text, title.width, { ...title.style, align }) !== null) throw Error("Non-centered fitting must be skipped");
    }
    checks.push({ number, phase, lines: title.wrappedLines, widths, fontSize: title.style.fontSize, spacing: measureCliffHeadingSpacing(layout) });
  }
  return { cases: checks.length, longerFirstLine: true, completeWords: true, overflow: false, checks };
}
