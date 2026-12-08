import type { StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SHABD_PAGE4_ID, SHABD_PAGE4_SLOTS, SHABD_PAGE4_BODY_TYPE } from "./ShabdPage4Geometry";

/** These narrow source columns hold more copy than the generic width-based
 * estimate. Supply the longest available same-language API body; the measured
 * composer ends it at a source sentence without changing the stored article. */
export function selectShabdPage4Body(source: NewswireStory, language: "hindi" | "english") {
  const local = source.localized?.[language] || (language === "hindi" ? source : undefined);
  if (!local) return "";
  return [local.longBody, local.body, local.mediumBody, local.shortBody]
    .filter((text): text is string => Boolean(text))
    .sort((a, b) => b.trim().split(/\s+/u).length - a.trim().split(/\s+/u).length)[0] || "";
}

export function selectShabdPage4Headline(source: NewswireStory, number: number, language: "hindi" | "english") {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SHABD_PAGE4_SLOTS.find(slot => slot.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text, fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const limit = slot.headline.width * slot.headlineLines * 1.7;
  if (width(title) <= limit) return title;
  const alternatives = [...(local?.subheadings || []), ...(source.summary || [])].filter(Boolean);
  const fitting = alternatives.filter(text => width(text) <= limit).sort((a, b) => width(b) - width(a))[0];
  // A complete shorter line supplied by the same article is preferable to
  // squeezing a long headline into the reference's single-line feature band.
  return fitting || [title, ...alternatives].sort((a, b) => width(a) - width(b))[0];
}
export function prepareShabdPage4Story(story: StoryFrame, hasImage: boolean): StoryFrame {
  const slot = SHABD_PAGE4_SLOTS.find(slot => slot.number === story.templateStoryNumber);
  if (!slot) return story;
  const imageEnabled = hasImage && Boolean(slot.image);
  const type = SHABD_PAGE4_BODY_TYPE[slot.number - 1];
  return { ...story, name: slot.name, imageEnabled, bodyFontSize: type.size,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: type.advance / type.size,
    imageHeightMode: "fixed", imageHeight: imageEnabled ? slot.image!.height : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SHABD_PAGE4_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false },
  };
}
