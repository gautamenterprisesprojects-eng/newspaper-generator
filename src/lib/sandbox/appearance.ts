import { storyContent } from "./newsLibrary";
import type { StoryBinding } from "./pageState";
import { applyStyleToRange, normalizeRichText, richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { defaultContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import type { ArticleData, ArticleLayout } from "@/types/editor";
import type { RichTextDocument } from "@/types/RichText";
import type { SandboxArticle } from "./types";
import { pt, resolveAuto } from "./model";

export const sandboxColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export function validateHeadlineFormatting(value: unknown): asserts value is RichTextDocument {
  const spans = (value as RichTextDocument)?.spans;
  if (!Array.isArray(spans) || spans.length > 800 || !spans.length || spans.some(s => !s || typeof s.text !== "string" || Object.keys(s).some(k => k !== "text" && k !== "color") || (s.color !== undefined && !sandboxColor(s.color))) || spans.reduce((n,s) => n+s.text.length,0)>400000) throw new Error("Invalid saved headline colours.");
}
export function colorHeadlineWords(content: string | RichTextDocument, start: number, end: number, color: string) {
  if (!sandboxColor(color) || !Number.isInteger(start) || !Number.isInteger(end) || start<0 || end<=start || end>richTextToPlainText(content).length) throw new Error("Select headline words to colour.");
  return applyStyleToRange(content,start,end,{color});
}
export function styleSandboxArticle(data: ArticleData, appearance: SandboxArticle["appearance"]): ArticleData {
  const result={...data,typography:{...data.typography,
    ...(appearance?.bodyAlignment ? {bodyAlignment:appearance.bodyAlignment} : {}),
    // Paragraph-ending lines must retain natural spacing in the manual page.
    bodyJustifyMode:"justify-except-last" as const,justifyMode:"justify-except-last" as const}};
  if(appearance?.headlineColor) result.headline={spans:normalizeRichText(data.headline).spans.map(span=>({...span,color:span.color||appearance.headlineColor}))};
  if(appearance?.backgroundColor) result.containerStyles={...data.containerStyles,article:{...defaultContainerStyles.article!,...data.containerStyles.article,mode:"frame",frameMode:"frame",frameBackgroundColor:appearance.backgroundColor,containerBackgroundColor:appearance.backgroundColor}};
  for(const [key,color] of [["headline",appearance?.headlineBackgroundColor],["subheadline",appearance?.subheadlineBackgroundColor]] as const) if(color) {
    result.containerStyles={...result.containerStyles,[key]:{...defaultContainerStyles[key],...result.containerStyles[key],mode:"frame",frameMode:"frame",frameBackgroundColor:color,containerBackgroundColor:color}};
  }
  return result;
}
export function bodyColumnAvailable(article: SandboxArticle, width: number, count: number, pageGutter: number) {
  return count===1 || (width-2*resolveAuto(article.padding,pt(1.5))-(count-1)*resolveAuto(article.gutter,pageGutter))/count>=pt(40);
}

/** Body tint is separate from the article and headline. Native preview and PDF
 * paint this region before the real photograph and text. */
export function styleSandboxLayout(layout:ArticleLayout,appearance:SandboxArticle["appearance"]):ArticleLayout {
 return appearance?.bodyBackgroundColor?{...layout,body:{...layout.body,fill:appearance.bodyBackgroundColor}}:layout;
}

export function sandboxByline(binding:StoryBinding) {
 const author=binding.edits?.newspaperName??"";
 const location=binding.edits?.location??storyContent(binding.source,binding.language)?.place??binding.source.place??"";
 const agency="";
 return {author,location,agency};
}
