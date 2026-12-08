import type { PageMaster } from "@/types/page";
import type { StoryFrame, StoryColumnSpan } from "@/types/editor";
import type { TemplateDefinition, TemplateStoryFrameSlot } from "./TemplateTypes";
import { compilePromptToBlueprint, generateCustomLayoutFromBlueprint, determineInternalTextColumnCount } from "@/engines/CustomLayoutGenerator/CustomLayoutGeneratorEngine";
import { normalizeContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { SWADESH_PAGE5_MASTER, SWADESH_PAGE5_COLORS } from "@/engines/SwadeshPage5/SwadeshPage5Geometry";
import { INSIDE_HEADER_HEIGHT_PT } from "@/engines/HeaderSystem/HeaderGeometry";

export const SWADESH_PLAIN_NINE_ID = "SwadeshPlainNineA" as const;
export const SWADESH_PLAIN_NINE_MASTER: PageMaster = {
  ...SWADESH_PAGE5_MASTER,
  id: "swadesh-plain-nine-335x525",
  columns: 6,
  headerHeight: INSIDE_HEADER_HEIGHT_PT / 72,
  contentY: (INSIDE_HEADER_HEIGHT_PT + 4) / 72,
  contentHeight: SWADESH_PAGE5_MASTER.contentY + SWADESH_PAGE5_MASTER.contentHeight - (INSIDE_HEADER_HEIGHT_PT + 4) / 72,
};
export const SWADESH_PLAIN_NINE_COLORS = SWADESH_PAGE5_COLORS;
const fittedHeaders = new Map<string, Promise<string>>();

/** Remove the SVG artwork's own horizontal white margin on this layout only. */
export function fitSwadeshPlainNineHeaderSource(source: string): Promise<string> {
  if (typeof document === "undefined" || !source.startsWith("data:image/svg+xml")) return Promise.resolve(source);
  const cached = fittedHeaders.get(source);
  if (cached) return cached;
  const fitted = new Promise<string>(resolve => {
    const image = new Image();
    image.onerror = () => resolve(source);
    image.onload = () => {
      try {
        const width = image.naturalWidth, height = image.naturalHeight;
        const canvas = document.createElement("canvas");
        canvas.width = width * 2; canvas.height = height * 2;
        const ctx = canvas.getContext("2d");
        if (!ctx || !width || !height) return resolve(source);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let left = canvas.width, right = -1;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          const i = (y * canvas.width + x) * 4;
          if (pixels[i + 3] >= 128 && Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 220) {
            left = Math.min(left, x); right = Math.max(right, x);
          }
        }
        if (right <= left || (left === 0 && right === canvas.width - 1)) return resolve(source);
        const cropX = left / 2, cropWidth = (right - left + 1) / 2;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cropWidth}" height="${height}" viewBox="${cropX} 0 ${cropWidth} ${height}"><image width="${width}" height="${height}" preserveAspectRatio="none" href="${source}"/></svg>`;
        resolve(`data:image/svg+xml;base64,${btoa(svg)}`);
      } catch { resolve(source); }
    };
    image.src = source;
  });
  if (fittedHeaders.size >= 12) fittedHeaders.delete(fittedHeaders.keys().next().value!);
  fittedHeaders.set(source, fitted);
  return fitted;
}

export const SWADESH_PLAIN_NINE_BOUNDS = {
  x: SWADESH_PLAIN_NINE_MASTER.contentX * 72,
  y: SWADESH_PLAIN_NINE_MASTER.contentY * 72,
  width: SWADESH_PLAIN_NINE_MASTER.contentWidth * 72,
  height: SWADESH_PLAIN_NINE_MASTER.contentHeight * 72,
};

const generated = generateCustomLayoutFromBlueprint(compilePromptToBlueprint({
  id: SWADESH_PLAIN_NINE_ID,
  name: "Swadesh Jyoti — Plain 9 Box",
  totalColumns: 6,
  rowLayouts: [
    { heightPercent: 32, colSpans: [4, 2], priorities: ["lead", "secondary"] },
    { heightPercent: 26, colSpans: [2, 4], priorities: ["secondary", "major"] },
    { heightPercent: 22, colSpans: [3, 1, 2], priorities: ["major", "brief", "secondary"] },
    { heightPercent: 20, colSpans: [2, 4], priorities: ["secondary", "major"] },
  ],
}), SWADESH_PLAIN_NINE_BOUNDS.width, SWADESH_PLAIN_NINE_BOUNDS.height);

/** A normal grid template: English copyfit, editing and export use the shared engines. */
export const SWADESH_PLAIN_NINE_TEMPLATE: TemplateDefinition = {
  ...generated.template,
  id: SWADESH_PLAIN_NINE_ID,
  columnCount: 6,
  // The sheet has measured band proportions; generic priority floors must not
  // enlarge the lead band and squeeze the lower stories.
  rowRhythm: generated.template.rowRhythm?.map(row => ({ ...row, minimumHeight: 1 })),
};

/** Upgrade only the original, unmodified nine-box geometry; keep all story edits. */
export function reflowSwadeshPlainNineHeader(stories: readonly StoryFrame[], legacySlots: readonly TemplateStoryFrameSlot[], compactSlots: readonly TemplateStoryFrameSlot[]): StoryFrame[] | null {
  if (stories.length !== 9 || new Set(stories.map(story => story.templateStoryNumber)).size !== 9) return null;
  const legacy = new Map(legacySlots.map(slot => [slot.storyNumber, slot]));
  const compact = new Map(compactSlots.map(slot => [slot.storyNumber, slot]));
  if (stories.some(story => {
    const slot = legacy.get(story.templateStoryNumber ?? 0);
    return story.compositionSettings.editorialTemplateId !== SWADESH_PLAIN_NINE_ID || !slot || !compact.has(slot.storyNumber) ||
      (["x", "y", "width", "height"] as const).some(key => Math.abs(story[key] - slot[key]) > .01);
  })) return null;
  return stories.map(story => {
    const slot = compact.get(story.templateStoryNumber!)!;
    return { ...story, x: slot.x, y: slot.y, width: slot.width, height: slot.height, compositionDirty: true, renderDirty: true };
  });
}

/** Initial presentation only. Later editor changes use the existing controls. */
export function prepareSwadeshPlainNineStory(story: StoryFrame, hasImage: boolean): StoryFrame {
  const colors = SWADESH_PLAIN_NINE_COLORS;
  const columns = determineInternalTextColumnCount(story.width);
  const imageEnabled = hasImage && [1, 4, 5, 9].includes(story.templateStoryNumber ?? 0);
  const containers = normalizeContainerStyles(story.articleData.containerStyles);
  return {
    ...story,
    imageEnabled,
    imageHeightMode: "fixed",
    imageHeightPreset: "custom",
    imageHeight: imageEnabled ? Math.min(132, story.height * .29) : 0,
    imageColumnSpan: Math.max(1, columns - 1) as StoryColumnSpan,
    imageAlignment: "top-left",
    imageWrapMode: "newspaper",
    autoSizeImage: false,
    headlineFontSize: story.priority === "lead" ? 32 : columns === 1 ? 17 : 24,
    autoFitHeadline: true,
    autoBalanceHeadline: true,
    compositionSettings: {
      ...story.compositionSettings,
      editorialTemplateId: SWADESH_PLAIN_NINE_ID,
      headlineMaxLines: 2,
      articleEndBreathingSpaceEnabled: false,
      suppressArticleContainerBorder: false,
    },
    articleData: {
      ...story.articleData,
      columnCount: columns,
      headlineColor: colors.ink,
      inlineSubheadingColor: colors.red,
      kickerLabelColor: colors.red,
      badgeKickerEnabled: false,
      subheadlineBanner: { ...story.articleData.subheadlineBanner, mode: "none" },
      containerStyles: {
        ...containers,
        article: {
          ...containers.headline,
          mode: "frame", frameMode: "frame",
          frameBorderWidth: .6, frameBorderColor: colors.gray,
          frameBackgroundColor: colors.paper, frameRadius: 0,
          framePaddingTop: 5, framePaddingBottom: 0,
          framePaddingLeft: 8, framePaddingRight: 8,
          containerBorderWidth: 0, containerBorderRadius: 0,
          containerBackgroundColor: colors.paper,
        },
      },
    },
  };
}
