import type { ArticleData, StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SWADESH_PAGE8_ID, SWADESH_PAGE8_PANEL_KEYS, SWADESH_PAGE8_SLOTS, mm } from "./SwadeshPage8Geometry";

/** Related panels belong to their article; they never borrow another wire story. */
export type SwadeshPage8Copy = {
  eyebrow: string;
  callout: string;
  panels: Record<string, { heading: string; body?: string }>;
};
function selectEyebrow(source: NewswireStory, slot: number, language: "hindi" | "english"): string {
  const local=source.localized?.[language],raw=local?.kicker||source.kicker||"";
  const strips:Record<number,[number,number]>={8:[72.87,19],13:[195,19]};
  const strip=strips[slot];if(!strip||source.manualPinned)return raw;
  const width=(text:string)=>measureTextWidth({text,fontFamily:language==="english"?"Tinos, serif":'"Cliff Noto Sans Devanagari", sans-serif',fontSize:strip[1],fontStyle:"bold"});
  const capacity=mm(strip[0]);if(width(raw)<=capacity*1.65)return raw;
  const prefix=raw.split(/[:：]/u)[0].trim();
  const candidates=[prefix,...(local?.subheadings||[]),...(source.summary||[])].filter(text=>text&&width(text)<=capacity*1.3);
  return candidates.sort((a,b)=>width(b)-width(a))[0]||prefix||raw;
}
export function createSwadeshPage8Copy(source: NewswireStory, slot: number, language: "hindi" | "english"): SwadeshPage8Copy {
  const local = source.localized?.[language];
  const headings = local?.subheadings || [];
  // Very narrow source insets need a short, source-supplied heading. Do not
  // squeeze a full wire headline into the reference's one-line quote label.
  const fitHeading = (value: string, width: number, lines: number, size: number) => {
    if (source.manualPinned) return value;
    const measure = (text: string) => measureTextWidth({text, fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize:size,fontStyle:"bold"});
    const capacity=mm(width)*lines*1.65;
    if(measure(value)<=capacity)return value;
    const kicker=(local?.kicker||source.kicker||"").split(/[:：]/u)[0].trim();
    return [kicker,...headings,...(source.summary||[])].filter(text=>text&&measure(text)<=capacity).sort((a,b)=>measure(b)-measure(a))[0]||"";
  };
  const callout = ([6, 7, 10].includes(slot) ? headings[2] || source.summary?.[2] : "") || source.summary?.[0] || local?.subheadline || source.subheadline || "";
  const calloutRect:Record<number,[number,number,number]>={6:[40.8,3,13.53],7:[23.29,5,16],10:[24.23,2,16.31]};
  const budget=calloutRect[slot];
  return {
    eyebrow: selectEyebrow(source,slot,language),
    callout: budget ? fitHeading(callout,...budget) : "",
    panels: Object.fromEntries((SWADESH_PAGE8_PANEL_KEYS[slot] || []).map((key, i) => [key, { heading: key === "response" ? fitHeading(headings[i]||"",24.11,1,16) : headings[i] || "" }])),
  };
}
/** A very long wire title can otherwise become illegibly narrow at the source's
 * fixed headline size. Prefer a shorter title supplied by the SAME API article.
 * Manual titles are preserved verbatim and remain editable after import. */
export function selectSwadeshPage8Headline(source: NewswireStory, number: number, language: "hindi" | "english"): string {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SWADESH_PAGE8_SLOTS.find(s => s.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text: text.replace(/\s+/gu, " "), fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const capacity = mm(slot.headline.width) * slot.headlineLines;
  if (width(title) <= capacity * 1.65) return title;
  const candidates = [...new Set([...(local?.subheadings || []), ...(source.summary || [])].filter(Boolean))];
  const fitting = candidates.filter(text => width(text) <= capacity * 1.5);
  return fitting.sort((a, b) => width(b) - width(a))[0] || candidates.sort((a, b) => width(a) - width(b))[0] || title;
}
export function prepareSwadeshPage8Story(story: StoryFrame, hasImage: boolean, copy?: ArticleData["swadeshPage8"]): StoryFrame {
  const slot = SWADESH_PAGE8_SLOTS.find(s => s.number === story.templateStoryNumber);
  if (!slot) return story;
  return { ...story, name: slot.name, imageEnabled: hasImage && Boolean(slot.image), bodyFontSize: 11,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: 11.5 / 11,
    imageHeightMode: "fixed", imageHeight: hasImage && slot.image ? mm(slot.image.height) : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SWADESH_PAGE8_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false,
      ...(copy ? { swadeshPage8: copy } : {}) },
  };
}
