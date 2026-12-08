import type { StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SHABD_PAGE5_ID, SHABD_PAGE5_SLOTS, SHABD_PAGE5_BODY_TYPE } from "./ShabdPage5Geometry";

/** Some Business wire image URLs are tracking pixels or site-wide badges,
 * rather than article photographs. Keep their stories, without photo frames. */
export function isShabdPage5ArticlePhoto(source?: string) {
  return Boolean(source) && !/(?:cts\.businesswire\.com\/ct\/|s\.tradingview\.com\/static\/images\/illustrations\/news-story\.jpg|vault\.drishticuet\.com\/english_file_uploads\/1724996992_new\.png|im\.rediff\.com\/worldrediff\/pix\/livelisting1\.jpg)/iu.test(source!);
}
export function prepareShabdPage5Newswire(source: NewswireStory): NewswireStory {
  if (!source.imageUrl || isShabdPage5ArticlePhoto(source.imageUrl)) return source;
  return { ...source, imageUrl: "", localized: source.localized && Object.fromEntries(
    Object.entries(source.localized).map(([language, local]) => [language, local ? { ...local, imageUrl: isShabdPage5ArticlePhoto(local.imageUrl) ? local.imageUrl : "" } : local]),
  ) };
}
export function selectShabdPage5Topics(source: NewswireStory, language: "hindi" | "english") {
  const local = source.localized?.[language];
  const sameLanguage = language === "hindi" || source.language === language;
  const prefix = (local?.kicker || (sameLanguage ? source.kicker : "") || "").split(/\s*[:：]\s*/u)[0].trim();
  return [...new Set([...(local?.subheadings || []), ...(sameLanguage ? source.summary || [] : []), prefix].filter(Boolean))];
}

/** These narrow source columns hold more copy than the generic width-based
 * estimate. Supply the longest available same-language API body; the measured
 * composer ends it at a source sentence without changing the stored article. */
export function selectShabdPage5Body(source: NewswireStory, language: "hindi" | "english") {
  const local = source.localized?.[language] || (language === "hindi" ? source : undefined);
  if (!local) return "";
  return [local.longBody, local.body, local.mediumBody, local.shortBody]
    .filter((text): text is string => Boolean(text))
    .sort((a, b) => b.trim().split(/\s+/u).length - a.trim().split(/\s+/u).length)[0] || "";
}

export function selectShabdPage5Headline(source: NewswireStory, number: number, language: "hindi" | "english") {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SHABD_PAGE5_SLOTS.find(slot => slot.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text, fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const limit = slot.headline.width * slot.headlineLines * 1.7;
  if (width(title) <= limit) return title;
  const alternatives = [...(local?.subheadings || []), ...(language === "hindi" || source.language === language ? source.summary || [] : [])].filter(Boolean);
  const fitting = alternatives.filter(text => width(text) <= limit).sort((a, b) => width(b) - width(a))[0];
  // A complete shorter line supplied by the same article is preferable to
  // squeezing a long headline into the reference's single-line feature band.
  return fitting || [title, ...alternatives].sort((a, b) => width(a) - width(b))[0];
}
export function prepareShabdPage5Story(story: StoryFrame, hasImage: boolean): StoryFrame {
  const slot = SHABD_PAGE5_SLOTS.find(slot => slot.number === story.templateStoryNumber);
  if (!slot) return story;
  const imageEnabled = hasImage && Boolean(slot.image);
  const type = SHABD_PAGE5_BODY_TYPE[slot.number - 1];
  return { ...story, name: slot.name, imageEnabled, bodyFontSize: type.size,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: type.advance / type.size,
    imageHeightMode: "fixed", imageHeight: imageEnabled ? slot.image!.height : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SHABD_PAGE5_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false },
  };
}
