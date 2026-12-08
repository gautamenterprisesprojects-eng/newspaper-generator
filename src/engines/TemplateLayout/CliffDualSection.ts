import type { PageMaster } from "@/types/page";
import type { ArticleCompositionSettings, ArticleLayout, ArticleBoxModel, ArticleLayoutTextBlock, ArticleTextStyle, StoryFrame } from "@/types/editor";
import type { NewswireCategory, NewswireStory } from "@/lib/newswire";
import type { TemplateDefinition, TemplateLayoutInput, TemplateLayoutResult } from "./TemplateTypes";
import { compilePromptToBlueprint, generateCustomLayoutFromBlueprint } from "@/engines/CustomLayoutGenerator/CustomLayoutGeneratorEngine";
import { normalizeContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import type { HeadlineFitResult, TypographyLine, TypographyResult } from "@/engines/TypographyEngine/TypographyTypes";
import { INSIDE_HEADER_HEIGHT_PT } from "@/engines/HeaderSystem/HeaderGeometry";

/** The Cliff, 26 October, page 11. Body design only; the publisher owns the header. */
export const CLIFF_DUAL_SECTION_ID = "CliffInsideDualSection6A" as const;
export const CLIFF_DUAL_SECTION_MASTER: PageMaster = {
  id: "cliff-inside-dual-section-969x1531", width: 969 / 72, height: 1531 / 72,
  contentX: 28.22 / 72, contentY: (INSIDE_HEADER_HEIGHT_PT + 2) / 72,
  contentWidth: 912.76 / 72, contentHeight: (1483.68 - INSIDE_HEADER_HEIGHT_PT - 2) / 72,
  headerHeight: 54 / 72, footerHeight: 35 / 72, columns: 6, gutter: 11.27 / 72,
};
const REFERENCE_BOUNDS = { x: 28.22, y: 72, width: 912.76, height: 1411.68 };
export const CLIFF_DUAL_SECTION_BOUNDS = { ...REFERENCE_BOUNDS,
  y: CLIFF_DUAL_SECTION_MASTER.contentY * 72, height: CLIFF_DUAL_SECTION_MASTER.contentHeight * 72 };
export function getCliffDualSectionBounds(headerHeightPt?: number) {
  const y = Math.max(0, Number.isFinite(headerHeightPt) ? headerHeightPt! : INSIDE_HEADER_HEIGHT_PT) + 2;
  return { ...CLIFF_DUAL_SECTION_BOUNDS, y, height: CLIFF_DUAL_SECTION_BOUNDS.y + CLIFF_DUAL_SECTION_BOUNDS.height - y };
}
export const CLIFF_DUAL_SECTION_COLORS = { ink: "#231F20", paper: "#FFFFFF", blue: "#0077C0", yellow: "#FFFCD5" } as const;
export const CLIFF_DUAL_SECTION_DEFAULTS: readonly [NewswireCategory, NewswireCategory] = ["Sports", "Business"];
export const CLIFF_DUAL_SECTION_SLOTS = [
  { number: 1, x: 28.22, y: 72, width: 451.98, height: 379.85, columns: 2, headlineSize: 27.55, imageHeight: 128.56, priority: "major" },
  { number: 2, x: 488.99, y: 72, width: 451.99, height: 378.03, columns: 3, headlineSize: 29.61, imageHeight: 85.71, priority: "major" },
  { number: 3, x: 28.22, y: 456, width: 912.76, height: 352.29, columns: 5, headlineSize: 30.12, imageHeight: 179.28, priority: "lead" },
  // This frame includes the blue section divider above the market headline.
  { number: 4, x: 28.22, y: 816, width: 567.18, height: 440.24, columns: 3, headlineSize: 36, imageHeight: 108, priority: "major" },
  { number: 5, x: 28.22, y: 1260, width: 567.18, height: 220.57, columns: 3, headlineSize: 20.32, imageHeight: 108, priority: "secondary" },
  { number: 6, x: 604.18, y: 816, width: 336.8, height: 667.68, columns: 2, headlineSize: 27.51, imageHeight: 96, priority: "major" },
] as const;

const blueprint = generateCustomLayoutFromBlueprint(compilePromptToBlueprint({
  id: CLIFF_DUAL_SECTION_ID, name: "The Cliff — Two Categories (6 Stories)",
  rowLayouts: [
    { heightPercent: 27, colSpans: [3, 3], priorities: ["major", "major"] },
    { heightPercent: 25, colSpans: [6], priorities: ["lead"] },
    { heightPercent: 31, colSpans: [4, 2], priorities: ["major", "major"] },
    { heightPercent: 17, colSpans: [6], priorities: ["secondary"] },
  ],
}));
export const CLIFF_DUAL_SECTION_TEMPLATE: TemplateDefinition = {
  ...blueprint.template, id: CLIFF_DUAL_SECTION_ID, measuredGeometry: true, columnCount: 6,
  slots: CLIFF_DUAL_SECTION_SLOTS.map(s => ({ storyNumber: s.number, row: s.number <= 2 ? 1 : s.number === 3 ? 2 : s.number === 5 ? 4 : 3,
    columnStart: s.number === 2 || s.number === 6 ? 4 : 1, columnSpan: s.number === 3 ? 6 : 3, priority: s.priority })),
};

export function resolveCliffDualSectionLayout(input: TemplateLayoutInput): TemplateLayoutResult {
  const sx = input.contentWidth / REFERENCE_BOUNDS.width;
  const sy = input.contentHeight / REFERENCE_BOUNDS.height;
  return { templateId: CLIFF_DUAL_SECTION_ID, storyCount: 6,
    slots: CLIFF_DUAL_SECTION_SLOTS.map((s, i) => ({ ...CLIFF_DUAL_SECTION_TEMPLATE.slots[i],
      x: input.contentX + (s.x - REFERENCE_BOUNDS.x) * sx,
      y: input.contentY + (s.y - REFERENCE_BOUNDS.y) * sy,
      width: s.width * sx, height: s.height * sy })) };
}

/** Upgrade untouched saved pages only; publisher-positioned frames keep their geometry. */
export function reflowCliffDualSectionHeader(stories: readonly StoryFrame[], headerHeightPt?: number, previousContentY?: number): StoryFrame[] | null {
  if (stories.length !== 6 || new Set(stories.map(s => s.templateStoryNumber)).size !== 6) return null;
  const bounds = getCliffDualSectionBounds(headerHeightPt);
  const input = { templateId: CLIFF_DUAL_SECTION_ID, pageWidth: 969, columnCount: 6, gutter: 11.27,
    contentX: bounds.x, contentWidth: bounds.width };
  const compact = resolveCliffDualSectionLayout({ ...input, contentY: bounds.y, contentHeight: bounds.height }).slots;
  const matches = (slots: typeof compact) => stories.every(story => {
    const slot = slots.find(s => s.storyNumber === story.templateStoryNumber);
    return story.compositionSettings.editorialTemplateId === CLIFF_DUAL_SECTION_ID && slot &&
      (["x", "y", "width", "height"] as const).every(key => Math.abs(story[key] - slot[key]) <= .01);
  });
  if (matches(compact)) return null;
  const previousStarts = [Math.max(REFERENCE_BOUNDS.y, (headerHeightPt ?? INSIDE_HEADER_HEIGHT_PT) + 10),
    Math.max(INSIDE_HEADER_HEIGHT_PT + 4, (headerHeightPt ?? INSIDE_HEADER_HEIGHT_PT) + 4), previousContentY];
  if (!previousStarts.some(y => Number.isFinite(y) && matches(resolveCliffDualSectionLayout({ ...input,
    contentY: y!, contentHeight: 1483.68 - y! }).slots))) return null;
  return stories.map(story => {
    const slot = compact.find(s => s.storyNumber === story.templateStoryNumber)!;
    return { ...story, x: slot.x, y: slot.y, width: slot.width, height: slot.height,
      compositionDirty: true, renderDirty: true };
  });
}

/** Complete words, natural spacing, and similar visual measures for centered pairs. */
export function fitCliffDualSectionHeadline(input: {
  text: string; width: number; style: ArticleTextStyle; maxFontSize: number;
  preferSingleLine: boolean; heightBudget: number; fallback: HeadlineFitResult;
}): HeadlineFitResult {
  const text = input.text.replace(/\s+/gu, " ").trim();
  if (!text) return input.fallback;
  const words = text.split(" ");
  const width = Math.max(1, input.width - 1);
  const maxSize = Math.max(1, Math.min(input.maxFontSize, input.heightBudget / input.style.lineHeight));
  const measure = (value: string, fontSize: number) => measureTextWidth({ text: value,
    fontFamily: input.style.fontFamily, fontStyle: input.style.fontStyle, fontSize,
    letterSpacing: input.style.letterSpacing, wordSpacing: input.style.wordSpacing });
  const singleWidth = measure(text, maxSize);
  const singleSize = Math.min(maxSize, maxSize * width / Math.max(1, singleWidth));
  let firstLineWords = 0;
  while (firstLineWords < words.length && measure(words.slice(0, firstLineWords + 1).join(" "), maxSize) <= width) firstLineWords++;
  const shortTail = firstLineWords > 0 && measure(words.slice(firstLineWords).join(" "), maxSize) <= width * .2;
  const single = singleWidth <= width || words.length === 1 ||
    (input.preferSingleLine && singleSize >= Math.min(maxSize * .7, 20)) || (shortTail && singleSize >= maxSize * .8);
  let chosen = [text], fontSize = singleSize, bestScore = Infinity;
  if (!single) {
    const pairMaxSize = Math.min(maxSize, input.heightBudget / (2 * input.style.lineHeight));
    for (let split = 1; split < words.length; split++) {
      const pair = [words.slice(0, split).join(" "), words.slice(split).join(" ")];
      const measures = pair.map(line => measure(line, pairMaxSize));
      const size = Math.min(pairMaxSize, pairMaxSize * width / Math.max(...measures, 1));
      const imbalance = 1 - Math.min(...measures) / Math.max(...measures, 1);
      // Prefer a slightly longer first line when two breaks balance equally.
      const score = imbalance + (1 - size / pairMaxSize) * .65 + (measures[0] < measures[1] ? .015 : 0);
      if (score < bestScore) { bestScore = score; chosen = pair; fontSize = size; }
    }
  }
  // Recheck at the final size: fixed tracking and font rounding need not scale linearly.
  while (fontSize > 1 && chosen.some(line => measure(line, fontSize) > width)) fontSize = Math.max(1, fontSize - .1);
  let start = 0;
  const lines: TypographyLine[] = chosen.map(line => {
    const result = { text: line, width: measure(line, fontSize), start, end: start + line.length };
    start = result.end + 1; return result;
  });
  const consumedWidth = Math.max(...lines.map(line => line.width));
  const height = lines.length * fontSize * input.style.lineHeight;
  return { ...input.fallback, lines, wrappedLines: chosen, lineCount: lines.length, fullLineCount: lines.length,
    fontSize, consumedWidth, consumedHeight: height, paragraphWidth: consumedWidth, paragraphHeight: height,
    overflow: false, selectedLayout: chosen, candidateLayouts: [chosen], topCandidateScores: [],
    visualBalanceScore: Number.isFinite(bestScore) ? bestScore : 0, balanceScore: Number.isFinite(bestScore) ? bestScore : 0,
    selectedCandidateScore: Number.isFinite(bestScore) ? bestScore : 0, selectedCandidateType: "balanced",
    selectedCandidateReason: "Cliff centered headline: whole words and balanced visual measures" };
}

/** Fit a centered pair with a longer first row, without stretching either row. */
export function fitCliffCenteredHeadlinePair(text: string, width: number, style: ArticleTextStyle):
    (TypographyResult & { fontSize: number }) | null {
  if (style.align !== "center") return null;
  const words = text.replace(/\s+/gu, " ").trim().split(" ");
  const available = Math.max(1, width - 1), maxSize = style.fontSize;
  const measure = (value: string, fontSize: number) => measureTextWidth({ text: value,
    fontFamily: style.fontFamily, fontStyle: style.fontStyle, fontSize,
    letterSpacing: style.letterSpacing, wordSpacing: style.wordSpacing });
  let best: { lines: string[]; fontSize: number; score: number } | null = null;
  for (let split = 1; split < words.length - 1; split++) {
    const lines = [words.slice(0, split).join(" "), words.slice(split).join(" ")];
    const widths = lines.map(line => measure(line, maxSize));
    // Reject an inverted pair and a stranded, very short ending. The current
    // layout remains the fallback when no readable whole-word pair exists.
    if (widths[0] <= widths[1] + 1 || widths[1] / widths[0] < .35) continue;
    let fontSize = Math.min(maxSize, maxSize * available / Math.max(...widths, 1));
    while (fontSize > 1 && lines.some(line => measure(line, fontSize) > available)) fontSize = Math.max(1, fontSize - .1);
    const finalWidths = lines.map(line => measure(line, fontSize));
    if (finalWidths[0] <= finalWidths[1] + .5) continue;
    const dangling = /\b(?:a|an|the|of|to|for|with|in|on|at|by|from|and|or)$/iu.test(lines[0]);
    const score = 1 - finalWidths[1] / finalWidths[0] + (1 - fontSize / maxSize) * .65 + (dangling ? .12 : 0);
    if (!best || score < best.score) best = { lines, fontSize, score };
  }
  if (!best) return null;
  let start = 0;
  const lines = best.lines.map(text => {
    const line = { text, start, end: start + text.length, width: measure(text, best!.fontSize) };
    start = line.end + 1; return line;
  });
  const height = 2 * best.fontSize * style.lineHeight, measuredWidth = Math.max(...lines.map(line => line.width));
  return { lines, wrappedLines: best.lines, fontSize: best.fontSize, lineCount: 2, fullLineCount: 2,
    consumedHeight: height, paragraphHeight: height, consumedWidth: measuredWidth, paragraphWidth: measuredWidth, overflow: false };
}

export function validateCliffSectionCategories(categories: readonly string[]): [string, string] {
  const pair = categories.map(s => s.trim()).filter(Boolean);
  if (pair.length !== 2 || pair[0].toLowerCase() === pair[1].toLowerCase()) {
    throw new Error("Choose two different categories: three stories for the upper section and three for the lower section.");
  }
  return [pair[0], pair[1]];
}

/** Rank only within a section. Manual entries retain their exact box. Never borrow from another category. */
export function assignCliffSectionArticles(articles: readonly NewswireStory[], categories: readonly string[]): Map<number, NewswireStory> {
  const pair = validateCliffSectionCategories(categories);
  const placed = new Map<number, NewswireStory>(), used = new Set<string>();
  for (const article of articles) {
    const number = article.manualTargetStoryNumber;
    if (!article.manualPinned || !number || number < 1 || number > 6) continue;
    if (placed.has(number) || used.has(article.id)) throw new Error("A manual article is assigned more than once.");
    placed.set(number, article); used.add(article.id);
  }
  // Portal manual articles may be page-level entries without a numbered box.
  // Preserve their input order, preferring their own category when supplied.
  for (const article of articles.filter(a => a.manualPinned && !a.manualTargetStoryNumber)) {
    const section = pair.findIndex(c => c.toLowerCase() === article.category.trim().toLowerCase());
    const numbers = section === 0 ? [1, 2, 3] : section === 1 ? [4, 5, 6] : [1, 2, 3, 4, 5, 6];
    const number = numbers.find(n => !placed.has(n));
    if (!number || used.has(article.id)) throw new Error("Too many manual articles for this section, or a duplicate manual article.");
    placed.set(number, article); used.add(article.id);
  }
  const length = (a: NewswireStory) => Math.max(...[a.body, a.longBody, a.mediumBody].map(s => (s || "").split(/\s+/u).length));
  [[3, 1, 2], [6, 4, 5]].forEach((numbers, section) => {
    const pool = articles.filter(a => !a.manualPinned && !used.has(a.id) && a.category.trim().toLowerCase() === pair[section].toLowerCase())
      .sort((a, b) => length(b) - length(a));
    for (const number of numbers) {
      if (placed.has(number)) continue;
      const article = pool.find(a => !used.has(a.id));
      if (!article) throw new Error(`Not enough ${pair[section]} articles for its three-story section. Add a manual story or load more news.`);
      placed.set(number, article); used.add(article.id);
    }
  });
  return placed;
}

/** Initial styling only. Saved stories restore their edited type, crop and geometry. */
export function prepareCliffDualSectionStory(story: StoryFrame, hasImage: boolean, category?: string): StoryFrame {
  const slot = CLIFF_DUAL_SECTION_SLOTS.find(s => s.number === story.templateStoryNumber)!;
  if (!slot) return story;
  const english = story.contentLanguage === "english";
  const scale = story.width / slot.width;
  const containers = normalizeContainerStyles(story.articleData.containerStyles);
  return { ...story, category: category ?? story.category,
    imageEnabled: hasImage, imageHeight: hasImage ? slot.imageHeight * scale : 0,
    imageHeightMode: "fixed", imageHeightPreset: "custom", imageHeightProtection: false,
    imageColumnSpan: 1, imageColumnStart: 2, imageAlignment: "top-left", imageWrapMode: "newspaper", autoSizeImage: false,
    imageShapeType: "rectangle", imageCrop: { ...story.imageCrop!, x: story.imageCrop?.x || 0,
      y: story.imageCrop?.y || 0, zoom: story.imageCrop?.zoom || 1, rotation: story.imageCrop?.rotation || 0, opacity: 1 },
    headlineFontSize: slot.headlineSize * scale, bodyFontSize: english ? 9.58 : 11.5,
    headlineWeight: [2, 3, 4, 5].includes(slot.number) ? "400" : "700",
    autoFitHeadline: true, autoBalanceHeadline: true, forceFullWidthHeadlines: false, headlineLayoutMode: "balanced",
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: CLIFF_DUAL_SECTION_ID,
      cliffSectionCategory: category ?? story.category ?? (slot.number <= 3 ? "Sports" : "Business"),
      headlineMaxLines: 2, suppressColumnRules: true, suppressSubheadline: true, suppressInlineSubheadings: true,
      suppressArticleContainerBorder: true, enableFactBox: false, enablePullQuote: false,
      articleEndBreathingSpaceEnabled: false, tightBylineToBodyGap: false, tightTwoColumnBylineToBodyGap: true,
      dynamicImageBalancing: { enabled: false },
      youthUpdateEnglishBodyFontFamily: '"Tinos", "Times New Roman", serif',
      insidePageStyle: { headlineHeightBudget: .25, imageHeightBudget: .6,
        padding: { top: slot.number === 4 ? 36 * scale : 2, bottom: 0, left: 1, right: 1 },
        suppressCaptions: true, suppressInlineSubheadingsAtOrBelowColumns: 8, alwaysLeaveTextColumnBesideImage: true,
        alignBodyToPageBaselineGrid: true, bodyType: { fontSizePt: english ? 9.58 : 11.5, lineHeight: english ? 12 / 8.28 : 1.3 },
        headlineTrailingLeadingTrim: .5, narrowBoxTitle: { useSubheadline: false, trailingLeadingTrim: .5, fillMeasure: false },
        subheadlineBannerSingleLine: false, headlineMaxLines: 2, headlineToBodyGap: 2 },
    },
    articleData: { ...story.articleData, columnCount: slot.columns, headlineColor: CLIFF_DUAL_SECTION_COLORS.ink,
      inlineSubheadingEnabled: false, badgeKickerEnabled: false,
      kicker: { ...story.articleData.kicker, enabled: false }, strap: { ...story.articleData.strap, enabled: false },
      subheadlineBanner: { ...story.articleData.subheadlineBanner, mode: "none" },
      caption: { ...story.articleData.caption, enabled: false },
      typography: { ...story.articleData.typography, headlineAlignment: "center", bodyAlignment: "justify" },
      containerStyles: { ...containers, article: { ...containers.article!, mode: "none", frameMode: "none",
        frameBorderWidth: 0, containerBorderWidth: 0, containerBorderRadius: 0,
        containerBackgroundColor: slot.number === 6 ? CLIFF_DUAL_SECTION_COLORS.yellow : CLIFF_DUAL_SECTION_COLORS.paper,
        frameBackgroundColor: slot.number === 6 ? CLIFF_DUAL_SECTION_COLORS.yellow : CLIFF_DUAL_SECTION_COLORS.paper } },
    },
  };
}

/** Existing text/divider primitives are shared by canvas and PDF; no new page header. */
export function decorateCliffSection(layout: ArticleLayout, box: ArticleBoxModel & { templateStoryNumber?: number; contentLanguage?: string }, settings: ArticleCompositionSettings): ArticleLayout {
  if (settings.editorialTemplateId !== CLIFF_DUAL_SECTION_ID) return layout;
  // Preserve natural headline measures for both canvas and PDF.
  layout = { ...layout, headline: { ...layout.headline, lineBoxes: layout.headline.lineBoxes.map(line => ({
    ...line, scaleX: Math.min(1, line.scaleX ?? 1),
  })) }, image: layout.image ? { ...layout.image, cornerRadius: 0 } : null };
  if (box.templateStoryNumber !== 4) return layout;
  const text = settings.cliffSectionCategory || "Business";
  const scale = box.width / CLIFF_DUAL_SECTION_SLOTS[3].width;
  const style = { fontFamily: '"Tinos", serif', fontSize: 24 * scale, fontStyle: "700", lineHeight: 1, fill: CLIFF_DUAL_SECTION_COLORS.ink, align: "center" as const };
  const textWidth = Math.min(box.width * .8, measureTextWidth({ text, ...style }) + 24 * scale);
  const x = (box.width - textWidth) / 2;
  const block: ArticleLayoutTextBlock = { x, y: 2 * scale, width: textWidth, height: 29 * scale, text, style,
    wrappedLines: [text], lineCount: 1, overflow: false, lineBoxes: [{ x, y: 2 * scale, width: textWidth, height: 24 * scale, text, style }] };
  const divider = { y: 14 * scale, strokeWidth: 27 * scale, color: CLIFF_DUAL_SECTION_COLORS.blue, style: "solid" as const, dotSpacing: 0, dotSize: 0 };
  return { ...layout, inlineSubheadline: [block, ...(layout.inlineSubheadline || [])],
    decorativeDividers: [{ ...divider, x: 0, width: x - 6 * scale },
      { ...divider, x: x + textWidth + 6 * scale, width: x - 6 * scale }, ...(layout.decorativeDividers || [])] };
}
