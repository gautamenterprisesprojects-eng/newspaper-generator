import type { ArticleLayoutRegion, ArticleTextStyle, EditorObjectType, ObjectContainerStyle, StoryFrame, StoryImageCropSettings } from "@/types/editor";
import type { RichTextContent } from "@/types/RichText";

/** Only explicit editor actions populate this record. Old and newly generated
 * reference pages therefore keep their original composition and artwork. */
export type ReferenceEdits = {
  version: 1;
  fields: string[];
  baseline?: {
    typography: StoryFrame["articleData"]["typography"];
    imageHeight: number;
    headlineFontSize: number;
    subheadlineFontSize: number;
    bodyFontSize: number;
    type?: Partial<StoryFrame>;
  };
  text?: Record<string, { content?: RichTextContent; style?: Partial<ArticleTextStyle>; frame?: Partial<ObjectContainerStyle> }>;
  streams?: ReferenceEdits["text"];
  sourceBody?: RichTextContent;
  mainBodyScoped?: boolean;
  images?: Record<string, { source?: string; crop?: StoryImageCropSettings; rect?: Partial<Pick<ArticleLayoutRegion, "x" | "y" | "width" | "height">>; hidden?: boolean }>;
  bodyColumns?: number;
  /** Horizontal character width in percent; 100 restores the native design. */
  horizontalScale?: Partial<Record<EditorObjectType, number>>;
  horizontalScaleFontSize?: Partial<Record<EditorObjectType, number>>;
  headlineColor?: string;
  bodyParagraphs?: StoryFrame["articleData"]["bodyParagraphs"];
  geometry?: { width: number; height: number };
};

export type ReferenceImagePart = { key: string; label: string; frame: ArticleLayoutRegion; source?: string; hidden?: boolean;
  /** Raster furniture has no native photo object to remove before replacement. */
  artwork?: boolean; pageArtwork?: boolean; eraseFrame?: Pick<ArticleLayoutRegion, "x" | "y" | "width" | "height"> & { fill: string } };
export type ReferenceTextObject = Extract<EditorObjectType, `referenceText:${number}`>;

export type ReferenceBodyStream = {
  key: string;
  label: string;
  content: RichTextContent;
  block: import("@/types/editor").ArticleLayoutTextBlock;
  sourceColumns: import("@/types/editor").ArticleLayoutBodyColumn[];
};
