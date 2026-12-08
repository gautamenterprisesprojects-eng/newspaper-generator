import type { ArticleData, StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SWADESH_PAGE4_ID, SWADESH_PAGE4_SLOTS, SWADESH_PAGE4_PANEL_KEYS, mm } from "./SwadeshPage4Geometry";
import { createReferencePage4Rail, type Page4DailyRail } from "./SwadeshPage4Rail";

export type SwadeshPage4Copy = {
  eyebrow: string; callout: string; authorName?: string;
  panels: Record<string, { heading: string; body?: string; author?: string; portraitUrl?: string }>;
  rail?: Page4DailyRail;
};
export function createSwadeshPage4Copy(source: NewswireStory, slot: number, language: "hindi" | "english"): SwadeshPage4Copy {
  const local = source.localized?.[language], headings = local?.subheadings || source.summary || [];
  return { eyebrow: local?.kicker || source.kicker || "", callout: headings[0] || local?.subheadline || source.subheadline || "",
    authorName: source.bylineName || "", panels: Object.fromEntries((SWADESH_PAGE4_PANEL_KEYS[slot] || []).map((key, i) => [key, { heading: headings[i] || "" }])) };
}
export function selectSwadeshPage4Headline(source: NewswireStory, number: number, language: "hindi" | "english"): string {
  const local = source.localized?.[language], title = local?.headline || source.headline, slot = SWADESH_PAGE4_SLOTS.find(s => s.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text: text.replace(/\s+/gu, " "), fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const capacity = mm(slot.headline.width) * slot.headlineLines;
  if (width(title) <= capacity * 1.65) return title;
  const candidates = [...new Set([...(local?.subheadings || []), ...(source.summary || [])].filter(Boolean))];
  return candidates.filter(t => width(t) <= capacity * 1.5).sort((a, b) => width(b) - width(a))[0] || candidates.sort((a, b) => width(a) - width(b))[0] || title;
}
export function prepareSwadeshPage4Story(story: StoryFrame, hasImage: boolean, copy?: SwadeshPage4Copy): StoryFrame {
  const slot = SWADESH_PAGE4_SLOTS.find(s => s.number === story.templateStoryNumber);
  if (!slot) return story;
  const imageEnabled = Boolean(slot.image && hasImage);
  return { ...story, name: slot.name, imageEnabled, bodyFontSize: 11, bodyLineHeight: 11.5 / 11,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1,
    imageHeightMode: "fixed", imageHeight: imageEnabled ? mm(slot.image!.height) : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SWADESH_PAGE4_ID, opticalTypography: false,
      enableFactBox: false, enablePullQuote: false, suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false,
      ...(copy ? { swadeshPage4: copy } : slot.utility && !story.articleData.swadeshPage4 ? { swadeshPage4: { eyebrow: "", callout: "", panels: {}, rail: createReferencePage4Rail() } } : {}) },
  };
}
