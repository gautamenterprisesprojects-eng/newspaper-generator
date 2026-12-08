import type { StoryFrame } from "@/types/editor";
import { BHOPAL_PAGE2_ID, BHOPAL_PAGE2_SLOTS, BHOPAL_PAGE2_COLORS as C, mm } from "./BhopalPage2Geometry";

/** Applied only to frames created for the explicit new template selection. */
export function prepareBhopalPage2Story(story: StoryFrame, hasImage: boolean): StoryFrame {
  const slot = BHOPAL_PAGE2_SLOTS.find(s=>s.number===story.templateStoryNumber);
  if (!slot) return story;
  const imageEnabled = Boolean(slot.image && hasImage && !slot.noPhoto);
  return { ...story, name: slot.name, imageEnabled, bodyFontSize: 11,
    headlineFontSize: slot.headlineSize, subheadlineFontSize:20, headlineLineHeight: 1, bodyLineHeight: 11.5/11,
    imageHeightMode: "fixed", imageHeight: imageEnabled ? mm(slot.image!.height) : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: BHOPAL_PAGE2_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: C.ink, badgeKickerEnabled: false },
  };
}
