import type { StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SHABD_PAGE2_ID, SHABD_PAGE2_SLOTS } from "./ShabdPage2Geometry";

export function selectShabdPage2Headline(source: NewswireStory, number: number, language: "hindi" | "english") {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SHABD_PAGE2_SLOTS.find(slot => slot.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text, fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const limit = slot.headline.width * slot.headlineLines * 1.7;
  if (width(title) <= limit) return title;
  return [...(local?.subheadings || []), ...(source.summary || [])]
    .filter(text => text && width(text) <= limit)
    .sort((a, b) => width(b) - width(a))[0] || title;
}
export function prepareShabdPage2Story(story: StoryFrame, hasImage: boolean): StoryFrame {
  const slot = SHABD_PAGE2_SLOTS.find(slot => slot.number === story.templateStoryNumber);
  if (!slot) return story;
  const imageEnabled = hasImage && Boolean(slot.image);
  return { ...story, name: slot.name, imageEnabled, bodyFontSize: 11.48,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: 11.93 / 11.48,
    imageHeightMode: "fixed", imageHeight: imageEnabled ? slot.image!.height : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SHABD_PAGE2_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false },
  };
}
