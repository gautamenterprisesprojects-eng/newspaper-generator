import type { ArticleData, StoryFrame } from "@/types/editor";
import type { NewswireStory } from "@/lib/newswire";
import { measureTextWidth } from "@/engines/TypographyEngine/TextMeasure";
import { SWADESH_PAGE1_ID, SWADESH_PAGE1_PANEL_KEYS, SWADESH_PAGE1_SLOTS, mm } from "./SwadeshPage1Geometry";

/** Related panels belong to their article; they never borrow another wire story. */
export type SwadeshPage1Copy = {
  editionDetails?: string;
  ribbonLabel?: string;
  photos?: Record<string,{source:string;caption?:string}>;
  eyebrow: string;
  callout: string;
  panels: Record<string, { heading: string; body?: string }>;
};
function selectEyebrow(source: NewswireStory, slot: number, language: "hindi" | "english"): string {
  const local=source.localized?.[language],raw=local?.kicker||source.kicker||"";
  const strips:Record<number,[number,number]>={1:[193.17,19.08],3:[74.86,19.49],6:[70.69,19.49],7:[112.77,19.49],10:[108.71,20],11:[115,14.62]};
  const strip=strips[slot];if(!strip||source.manualPinned)return raw;
  const width=(text:string)=>measureTextWidth({text,fontFamily:language==="english"?"Tinos, serif":'"Cliff Noto Sans Devanagari", sans-serif',fontSize:strip[1],fontStyle:"bold"});
  const capacity=mm(strip[0]);if(width(raw)<=capacity*1.65)return raw;
  const prefix=raw.split(/[:：]/u)[0].trim();
  const candidates=[prefix,...(local?.subheadings||[]),...(source.summary||[])].filter(text=>text&&width(text)<=capacity*1.3);
  return candidates.sort((a,b)=>width(b)-width(a))[0]||prefix||raw;
}
export function createSwadeshPage1Copy(source: NewswireStory, slot: number, language: "hindi" | "english"): SwadeshPage1Copy {
  const local = source.localized?.[language];
  const headings = local?.subheadings || [];
  const bulletHeadings = new Set<string>();
  const fit=(value:string,width:number,lines:number,size:number,used?:Set<string>)=>{
    if(source.manualPinned)return value;
    const measure=(text:string)=>measureTextWidth({text,fontFamily:language==="english"?"Tinos, serif":'"Cliff Noto Sans Devanagari", sans-serif',fontSize:size,fontStyle:"bold"});
    const key=(text:string)=>text.replace(/[।.!?]\s*$/u,'').trim();
    const limit=mm(width)*lines*1.65;
    const candidates=[...headings,...(source.summary||[]),...(local?.kicker||source.kicker||'').split(/[:：]/u),...(local?.headline||source.headline).split(/[:：]/u)].map(t=>t.trim());
    const fits=(text:string)=>Boolean(text)&&measure(text)<=limit&&!used?.has(key(text));
    const selected=fits(value)?value:candidates.filter(fits).sort((a,b)=>measure(b)-measure(a))[0]||"";
    if(selected)used?.add(key(selected));
    return selected;
  };
  return {eyebrow:selectEyebrow(source,slot,language),callout:slot===7?fit(local?.subheadline||source.subheadline||"",31.23,3,13.65):"",panels:Object.fromEntries((SWADESH_PAGE1_PANEL_KEYS[slot]||[]).map((key,i)=>{
    const heading=headings[i]||(key==='bullet4'?local?.subheadline||source.subheadline||'':'');
    const dimensions:Record<string,[number,number,number]>={response:[37.05,2,13.65],investigation:[34.22,2,13.65],history:[43.16,2,14],bullet1:[43.5,2,13.5],bullet2:[43.5,2,13.5],bullet3:[43.5,2,13.5],bullet4:[43.5,2,13.5]};
    return [key,{heading:dimensions[key]?fit(heading,...dimensions[key],key.startsWith('bullet')?bulletHeadings:undefined):heading}];
  }))};
}
/** A very long wire title can otherwise become illegibly narrow at the source's
 * fixed headline size. Prefer a shorter title supplied by the SAME API article.
 * Manual titles are preserved verbatim and remain editable after import. */
export function selectSwadeshPage1Headline(source: NewswireStory, number: number, language: "hindi" | "english"): string {
  const local = source.localized?.[language], title = local?.headline || source.headline;
  const slot = SWADESH_PAGE1_SLOTS.find(s => s.number === number);
  if (!slot || source.manualPinned) return title;
  const width = (text: string) => measureTextWidth({ text: text.replace(/\s+/gu, " "), fontFamily: language === "english" ? "Tinos, serif" : '"Cliff Noto Sans Devanagari", sans-serif', fontSize: slot.headlineSize, fontStyle: "bold" });
  const capacity = mm(slot.headline.width) * slot.headlineLines;
  if (width(title) <= capacity * 1.65) return title;
  const candidates = [...new Set([...(local?.subheadings || []), ...(source.summary || [])].filter(Boolean))];
  const fitting = candidates.filter(text => width(text) <= capacity * 1.5);
  return fitting.sort((a, b) => width(b) - width(a))[0] || candidates.sort((a, b) => width(a) - width(b))[0] || title;
}
export function prepareSwadeshPage1Story(story: StoryFrame, hasImage: boolean, copy?: ArticleData["swadeshPage1"]): StoryFrame {
  const slot = SWADESH_PAGE1_SLOTS.find(s => s.number === story.templateStoryNumber);
  if (!slot) return story;
  return { ...story, name: slot.name, imageEnabled: hasImage && Boolean(slot.image), bodyFontSize: 11,
    headlineFontSize: slot.headlineSize, headlineLineHeight: 1, bodyLineHeight: 11.5 / 11,
    imageHeightMode: "fixed", imageHeight: hasImage && slot.image ? mm(slot.image.height) : 0,
    imageHeightProtection: true, autoSizeImage: false, imageWrapMode: "newspaper",
    imageCrop: { x: 0, y: 0, zoom: 1, rotation: 0, ...story.imageCrop, opacity: 1 },
    compositionSettings: { ...story.compositionSettings, editorialTemplateId: SWADESH_PAGE1_ID,
      opticalTypography: false, enableFactBox: false, enablePullQuote: false,
      suppressColumnRules: true, suppressArticleContainerBorder: true,
      suppressInlineSubheadings: true, dynamicImageBalancing: { enabled: false } },
    articleData: { ...story.articleData, headlineColor: "#231F20", badgeKickerEnabled: false,
      ...(copy ? { swadeshPage1: copy } : {}) },
  };
}
