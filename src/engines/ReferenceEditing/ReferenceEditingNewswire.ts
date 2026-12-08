import type { ArticleData, StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { normalizeParagraphTypography } from "@/engines/ParagraphTypography/ParagraphTypographyEngine";
import { recordReferenceEdit, replaceReferencePlainText } from "./ReferenceEditingModel";
import * as BhopalPage2 from "@/engines/BhopalPage2/BhopalPage2Story";
import * as SwadeshPage1 from "@/engines/SwadeshPage1/SwadeshPage1Story";
import * as SwadeshPage3 from "@/engines/SwadeshPage3/SwadeshPage3Story";
import * as SwadeshPage4 from "@/engines/SwadeshPage4/SwadeshPage4Story";
import * as SwadeshPage5 from "@/engines/SwadeshPage5/SwadeshPage5Story";
import * as SwadeshPage6 from "@/engines/SwadeshPage6/SwadeshPage6Story";
import * as SwadeshPage7 from "@/engines/SwadeshPage7/SwadeshPage7Story";
import * as SwadeshPage8 from "@/engines/SwadeshPage8/SwadeshPage8Story";
import * as ShabdPage1 from "@/engines/ShabdPage1/ShabdPage1Story";
import * as ShabdPage2 from "@/engines/ShabdPage2/ShabdPage2Story";
import * as ShabdPage3 from "@/engines/ShabdPage3/ShabdPage3Story";
import * as ShabdPage4 from "@/engines/ShabdPage4/ShabdPage4Story";
import * as ShabdPage5 from "@/engines/ShabdPage5/ShabdPage5Story";
import * as ShabdPage6 from "@/engines/ShabdPage6/ShabdPage6Story";
import * as ShabdPage7 from "@/engines/ShabdPage7/ShabdPage7Story";
import * as ShabdPage8 from "@/engines/ShabdPage8/ShabdPage8Story";
type Config = { prepare: (story: StoryFrame, photo: boolean) => StoryFrame; headline?: (source: NewswireStory, slot: number, language: "hindi" | "english") => string; copy?: (source: NewswireStory, slot: number, language: "hindi" | "english") => Partial<ArticleData> };
const configs: Record<string, Config> = {
  "BhopalCityPage2": { prepare: BhopalPage2.prepareBhopalPage2Story },
  "SwadeshJyotiPage1": { prepare: SwadeshPage1.prepareSwadeshPage1Story, headline: SwadeshPage1.selectSwadeshPage1Headline, copy: (source, slot, language) => ({ swadeshPage1: SwadeshPage1.createSwadeshPage1Copy(source, slot, language) }) },
  "SwadeshJyotiPage3": { prepare: SwadeshPage3.prepareSwadeshPage3Story, headline: SwadeshPage3.selectSwadeshPage3Headline, copy: (source, slot, language) => ({ swadeshPage3: SwadeshPage3.createSwadeshPage3Copy(source, slot, language) }) },
  "SwadeshJyotiPage4": { prepare: SwadeshPage4.prepareSwadeshPage4Story, headline: SwadeshPage4.selectSwadeshPage4Headline, copy: (source, slot, language) => ({ swadeshPage4: SwadeshPage4.createSwadeshPage4Copy(source, slot, language) }) },
  "SwadeshJyotiPage5": { prepare: SwadeshPage5.prepareSwadeshPage5Story, headline: SwadeshPage5.selectSwadeshPage5Headline, copy: (source, slot, language) => ({ swadeshPage5: SwadeshPage5.createSwadeshPage5Copy(source, slot, language) }) },
  "SwadeshJyotiPage6": { prepare: SwadeshPage6.prepareSwadeshPage6Story, headline: SwadeshPage6.selectSwadeshPage6Headline, copy: (source, slot, language) => ({ swadeshPage6: SwadeshPage6.createSwadeshPage6Copy(source, slot, language) }) },
  "SwadeshJyotiPage7": { prepare: SwadeshPage7.prepareSwadeshPage7Story, headline: SwadeshPage7.selectSwadeshPage7Headline, copy: (source, slot, language) => ({ swadeshPage7: SwadeshPage7.createSwadeshPage7Copy(source, slot, language) }) },
  "SwadeshJyotiPage8": { prepare: SwadeshPage8.prepareSwadeshPage8Story, headline: SwadeshPage8.selectSwadeshPage8Headline, copy: (source, slot, language) => ({ swadeshPage8: SwadeshPage8.createSwadeshPage8Copy(source, slot, language) }) },
  "ShabdTodayPage1": { prepare: ShabdPage1.prepareShabdPage1Story, headline: ShabdPage1.selectShabdPage1Headline },
  "ShabdTodayPage2": { prepare: ShabdPage2.prepareShabdPage2Story, headline: ShabdPage2.selectShabdPage2Headline },
  "ShabdTodayPage3": { prepare: ShabdPage3.prepareShabdPage3Story, headline: ShabdPage3.selectShabdPage3Headline },
  "ShabdTodayPage4": { prepare: ShabdPage4.prepareShabdPage4Story, headline: ShabdPage4.selectShabdPage4Headline },
  "ShabdTodayPage5": { prepare: ShabdPage5.prepareShabdPage5Story, headline: ShabdPage5.selectShabdPage5Headline },
  "ShabdTodayPage6": { prepare: ShabdPage6.prepareShabdPage6Story, headline: ShabdPage6.selectShabdPage6Headline },
  "ShabdTodayPage7": { prepare: ShabdPage7.prepareShabdPage7Story, headline: ShabdPage7.selectShabdPage7Headline },
  "ShabdTodayPage8": { prepare: ShabdPage8.prepareShabdPage8Story, headline: ShabdPage8.selectShabdPage8Headline },
};

/** Replacing one native article keeps its frame and editor choices, uses the
 * new article's own longest copy/photo, and refreshes its supporting copy. */
export function adaptReferenceReplacement(story: StoryFrame, source: NewswireStory, proposed: ArticleData, language: "hindi" | "english") {
  const config = configs[story.compositionSettings.editorialTemplateId || ""];
  if (!config) return { articleData: proposed, imageEnabled: story.imageEnabled, imageHeight: story.imageHeight };
  const manual = Boolean(source.manualPinned), slot = story.templateStoryNumber || 1;
  const localized = source.localized?.[language];
  const sameLanguage = manual || language === "hindi" || source.language === language;
  const local = localized ?? (sameLanguage ? source : undefined);
  const body = [local?.longBody, local?.body, local?.mediumBody, local?.shortBody].filter((text): text is string => Boolean(text?.trim())).sort((a,b) => b.trim().split(/\s+/u).length - a.trim().split(/\s+/u).length)[0] ?? richTextToPlainText(proposed.body);
  const headline = manual ? source.headline : config.headline?.(source, slot, language) ?? richTextToPlainText(proposed.headline);
  const supporting = !manual && config.copy ? config.copy(source, slot, language) : {};
  const preserve = (key: "headline" | "subheadline" | "body", text: string) => manual && story.articleData.referenceEdits?.fields.includes(`data.${key}`) ? replaceReferencePlainText(story.articleData[key], text) : text;
  let data: ArticleData = { ...story.articleData, ...proposed, ...supporting,
    headline: preserve("headline", headline), subheadline: preserve("subheadline", richTextToPlainText(proposed.subheadline)), body: preserve("body", body),
    summaryBullets: manual ? story.articleData.summaryBullets : localized?.subheadings?.length ? localized.subheadings : source.summary || [],
  };
  const nextEdits = recordReferenceEdit(story, "data", "headline", data.headline).referenceEdits!;
  data.referenceEdits = { ...nextEdits, mainBodyScoped: false, sourceBody: structuredClone(data.body), streams: manual ? nextEdits.streams : nextEdits.streams && Object.fromEntries(Object.entries(nextEdits.streams).map(([key, edit]) => [key, { ...edit, content: undefined }])), fields: [...new Set([...nextEdits.fields, "data.headline", "data.subheadline", "data.body", ...(manual && source.imageUrl ? ["image.imageEnabled"] : [])])],
    text: manual ? nextEdits.text : nextEdits.text && Object.fromEntries(Object.entries(nextEdits.text).map(([key, edit]) => [key, { ...edit, content: undefined }])),
    images: nextEdits.images && Object.fromEntries(Object.entries(nextEdits.images).map(([key, edit]) => [key, key === "main" ? { ...edit, source: undefined, hidden: !source.imageUrl } : edit])),
  };
  data.bodyParagraphs = normalizeParagraphTypography({ content: data.body, existing: story.articleData.bodyParagraphs });
  data.referenceEdits.bodyParagraphs = data.bodyParagraphs;
  const prepared = config.prepare({ ...story, articleData: data }, Boolean(source.imageUrl));
  const imageEnabled = manual ? Boolean(source.imageUrl) : prepared.imageEnabled;
  return { articleData: data, imageEnabled, imageHeight: story.imageHeight || prepared.imageHeight || Math.min(180, story.height * .3) };
}
