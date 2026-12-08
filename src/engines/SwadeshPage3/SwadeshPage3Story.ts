import type { ArticleData, StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SWADESH_PAGE3_ID, SWADESH_PAGE3_PANEL_KEYS, SWADESH_PAGE3_SLOTS, mm } from "./SwadeshPage3Geometry";

/** Related panels belong to their article; they never borrow another wire story. */
export type SwadeshPage3Copy = {
  eyebrow: string;
  callout: string;
  panels: Record<string, { heading: string; body?: string }>;
};
export function createSwadeshPage3Copy(source: NewswireStory, slot: number, language: "hindi" | "english"): SwadeshPage3Copy {
  const local = source.localized?.[language];
  const headings = local?.subheadings || [];
  return {
    eyebrow: local?.kicker || source.kicker || "",
    callout: ([2, 5, 6].includes(slot) ? headings[2] || source.summary?.[2] : "") || source.summary?.[0] || local?.subheadline || source.subheadline || "",
    panels: Object.fromEntries((SWADESH_PAGE3_PANEL_KEYS[slot] || []).map((key, i) => [key, { heading: headings[i] || "" }])),
  };
}
/** A very long wire title can otherwise become illegibly narrow at the source's
 * fixed headline size. Prefer a shorter title supplied by the SAME API article.
 * Manual titles are preserved verbatim and remain editable after import. */
export function selectSwadeshPage3Headline(source: NewswireStory, number: number, language: "hindi" | "english"): string {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SWADESH_PAGE3_SLOTS.find(s => s.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text: text.replace(/\s+/gu, " "), fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const capacity = mm(slot.headline.width) * slot.headlineLines;
  if (width(title) <= capacity * 1.65) return title;
  const candidates = [...new Set([...(local?.subheadings || []), ...(source.summary || [])].filter(Boolean))];
  const fitting = candidates.filter(text => width(text) <= capacity * 1.5);
  return fitting.sort((a, b) => width(b) - width(a))[0] || candidates.sort((a, b) => width(a) - width(b))[0] || title;
}
export function prepareSwadeshPage3Story(story: StoryFrame, hasImage: boolean, copy?: ArticleData["swadeshPage3"]): StoryFrame {
  const slot = SWADESH_PAGE3_SLOTS.find(s => s.number === story.templateStoryNumber);
  if (!slot) return story;
  return { ...story, name: slot.name, imageEnabled: hasImage, bodyFontSize: 11,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: 11.5 / 11,
    imageHeightMode: "fixed", imageHeight: hasImage ? mm(slot.image.height) : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SWADESH_PAGE3_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false,
      ...(copy ? { swadeshPage3: copy } : {}) },
  };
}
