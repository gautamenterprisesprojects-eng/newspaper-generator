import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { prototypeArticle } from "@/data/prototypeArticle";
import { getDefaultStoryTypographySettings } from "@/engines/StoryHierarchy/StoryHierarchyEngine";
import type { ArticleCompositionSettings, FrontPageArticleStyle } from "@/types/editor";
import { generateTemplateLayout } from "./TemplateLayoutEngine";
import { isCompactEnglishIndianInsidePage, ENGLISH_INDIAN_INSIDE_ROW_GAP_PT } from "./EnglishIndianInsidePolicy";

// Use actual browser canvas metrics in visual checks and stable widths in Node.
if (typeof document === "undefined") {
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    createElement: () => ({ getContext: () => ({ font: "", measureText(text: string) {
      const size = Number(/([0-9]+(?:[.][0-9]+)?)px/u.exec(this.font)?.[1] ?? 16);
      return { width: Array.from(text).reduce((sum,c) => sum+size*(/\s/u.test(c) ? .28 : /[A-Z]/u.test(c) ? .58 : .5),0) };
    } }) }),
  } });
}

export const createEnglishIndianInsideBadgeFixture = (columns = 2) => {
  const insidePageStyle: FrontPageArticleStyle = {
    headlineHeightBudget: .32, imageHeightBudget: .4,
    padding: { top: 5, right: 8, bottom: 0, left: 8 }, suppressCaptions: false,
    suppressInlineSubheadingsAtOrBelowColumns: 2, alwaysLeaveTextColumnBesideImage: true,
    alignBodyToPageBaselineGrid: true, bodyType: { fontSizePt: 9.3, lineHeight: 12/9.3 },
    headlineTrailingLeadingTrim: .75, narrowBoxTitle: { useSubheadline: true, trailingLeadingTrim: 1, fillMeasure: true },
    subheadlineBannerSingleLine: true, headlineMaxLines: 2, headlineToBodyGap: -5,
  };
  return {
    box: { x: 26, y: 180, width: columns*150-2, height: 432,
      ...getDefaultStoryTypographySettings("secondary"), priority: "secondary" as const,
      contentLanguage: "english" as const, columnSpan: columns, imageEnabled: true,
      imageAlignment: "top-right" as const, imageColumnSpan: 1 as const,
      imageHeight: 100, imageHeightMode: "fixed" as const, autoSizeImage: false,
      imageSizeLocked: true, imageWrapMode: "newspaper" as const },
    data: { ...prototypeArticle, headline: "Officials announce new development projects for residents",
      subheadline: "", body: "The government announced new projects for the state. Officials shared details of the plans with local residents. ".repeat(30),
      author: "The Cliff News", location: "Bhopal", agency: "", columnCount: columns,
      badgeKickerEnabled: true,
      kicker: { ...prototypeArticle.kicker, enabled: true, text: "Development: Officials review the plans" } },
    settings: { showRegionDebug: false, headlineScale: .8, baselineGridSize: 6,
      enableDropCap: false, enableFactBox: false, enablePullQuote: false, opticalTypography: true,
      insidePageStyle, editorialTemplateId: "IndianFront7B" } satisfies ArticleCompositionSettings,
  };
};

export const runEnglishIndianInsidePolicyTests = () => {
  let passed = 0;
  for (const templateId of ["IndianFront7A", "IndianFront7B", "IndianBalance6A"] as const) {
    for (const pageKind of ["inside", "front", "editorial"]) for (const language of ["english", "hindi", "bilingual"]) {
      const enabled = isCompactEnglishIndianInsidePage(templateId, pageKind, language);
      if (enabled !== (pageKind === "inside" && language === "english")) throw Error("Spacing scope changed");
      passed++;
    }
    const input = { templateId, pageWidth: 972, contentX: 36, contentY: 85, contentWidth: 900, contentHeight: 1370, columnCount: 6, gutter: 8.5 };
    const layout = generateTemplateLayout({ ...input, rowGapPt: ENGLISH_INDIAN_INSIDE_ROW_GAP_PT });
    const rows = [...new Set(layout.slots.map(s => s.y))].sort((a,b) => a-b);
    for (let i=1; i<rows.length; i++) {
      const upper = layout.slots.filter(s => s.y === rows[i-1]);
      const bottom = Math.max(...upper.map(s => s.y+s.height));
      const gap = rows[i]-bottom;
      if (Math.abs(gap-ENGLISH_INDIAN_INSIDE_ROW_GAP_PT) > .001) throw Error("Incorrect English row spacing");
      // Two centered 1 pt outlines use 1 pt of the box-edge gap.
      if (gap-1 < 2-.001) throw Error("Visible border clearance must be at least 2 pt");
      passed++;
    }
    if (Math.abs(Math.max(...layout.slots.map(s => s.y+s.height))-1455) > .001) throw Error("Printable bottom changed");
  }
  for (const id of ["SwadeshJyotiPage7", "ShabdTodayPage7", "CliffInsideDualSection6A", undefined]) {
    if (isCompactEnglishIndianInsidePage(id, "inside", "english")) throw Error("Excluded template changed");
    passed++;
  }
  const f = createEnglishIndianInsideBadgeFixture(2);
  const data = { ...f.data, badgeKickerEnabled: true };
  const settings = f.settings;
  const source = JSON.stringify(data);
  const a = composeArticleBox({ ...f.box, contentLanguage: "english" }, data, settings);
  if (a.kicker) throw Error("English Indian inside badge still visible");
  if (a.containerStyles?.article?.containerBorderWidth !== 1) throw Error("Existing article outline removed");
  if (a.headline.y > 10) throw Error("Hidden badge still reserves headline space");
  const hindi = composeArticleBox({ ...f.box, contentLanguage: "hindi" }, data, settings);
  if (!hindi.kicker) throw Error("Hindi badge changed");
  const front = composeArticleBox(f.box, data, { ...f.settings, insidePageStyle: undefined, frontPageStyle: f.settings.insidePageStyle });
  if (!front.kicker) throw Error("Front badge changed");
  if (JSON.stringify(data) !== source) throw Error("Source article mutated");
  return { passed: passed+6 };
};

if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  console.log("EnglishIndianInsidePolicyTests passed:", runEnglishIndianInsidePolicyTests().passed);
}
