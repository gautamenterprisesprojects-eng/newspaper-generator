import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import type { StoryFrame } from "@/types/editor";
import { composeUrduBox, type UrduComposedBox } from "./UrduComposeBox";
import { createUrduInkMeasure, type UrduMeasureInk } from "./UrduHeadlineFitter";
import {
  URDU_BODY_COLUMNS,
  URDU_INSIDE_LABEL_STRIPS,
  URDU_TYPE_SCALE,
  getUrduFrontLayout,
  getUrduInsideLayout,
  orderUrduSlotsByCapacity,
  resolveUrduFrontPage,
  resolveUrduInsidePage,
  type UrduResolvedSlot,
  type UrduSlot,
} from "./UrduLayouts";
import { createUrduMeasure, type UrduMeasure } from "./UrduTextShaper";

/**
 * The single Urdu page-drawing routine, shared by the editor canvas and the
 * PDF export.
 *
 * This exists as one function on purpose. The export builds its OWN 2D canvas
 * rather than reusing the Konva preview, and every preview-vs-PDF bug this
 * repo has had — the missing drop cap, the masthead teaser showing a different
 * story, the font falling back — came from one path being changed and the
 * other not. Two callers, one routine, so they cannot drift.
 */

export type UrduPageInput = {
  stories: StoryFrame[];
  /** Canvas units per inch. The editor canvas and the export both use points. */
  pointsPerInch: number;
  /** Decoded image per story id. Anything missing simply draws no picture. */
  images?: Record<string, CanvasImageSource | undefined>;
  layoutId?: string;
  newspaperName?: string;
  /**
   * Which page this is. The front reserves a 2.4in masthead band; an inside
   * page reserves the 0.75in folio and so has ~1.65in more depth. Rendering an
   * inside page with the front's geometry leaves that band empty across the
   * top and crushes the rows below it.
   */
  pageKind?: "front" | "inside";
};

/** Type scale is authored at 100 px/inch; scale it to the caller's unit. */
const scaleFor = (pointsPerInch: number) => pointsPerInch / 100;

const plain = (value: unknown): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  try {
    return richTextToPlainText(value as never) ?? "";
  } catch {
    return "";
  }
};

/** The source URL of a decoded image, when it has one. */
const imageKey = (image: CanvasImageSource | undefined): string =>
  image ? String((image as HTMLImageElement).src ?? "") : "";

const naturalAspect = (image: CanvasImageSource | undefined): number => {
  if (!image) return 0;
  const w = (image as HTMLImageElement).naturalWidth ?? (image as { width?: number }).width ?? 0;
  const h = (image as HTMLImageElement).naturalHeight ?? (image as { height?: number }).height ?? 0;
  return h > 0 ? Number(w) / Number(h) : 0;
};

export type UrduComposedPage = {
  pageWidthPx: number;
  pageHeightPx: number;
  boxes: Array<{ slot: UrduResolvedSlot; box: UrduComposedBox; image?: CanvasImageSource }>;
};

/**
 * Compose every box of an Urdu page. Pure geometry and text — no drawing.
 *
 * Returns null when there is nothing to draw or no canvas to measure with, so
 * a caller in a runtime without a DOM degrades to drawing nothing rather than
 * throwing.
 */
export const composeUrduPage = (
  input: UrduPageInput,
  measurers?: { measure: UrduMeasure; measureInk: UrduMeasureInk },
): UrduComposedPage | null => {
  const { stories, pointsPerInch, images, layoutId } = input;
  if (stories.length === 0) return null;

  let measure: UrduMeasure;
  let measureInk: UrduMeasureInk;
  if (measurers) {
    ({ measure, measureInk } = measurers);
  } else {
    try {
      measure = createUrduMeasure();
      measureInk = createUrduInkMeasure();
    } catch {
      return null;
    }
  }

  const isInside = input.pageKind === "inside";
  const layout = isInside ? getUrduInsideLayout(layoutId) : getUrduFrontLayout(layoutId);
  const editionDesign = "editionDesign" in layout && layout.editionDesign;
  const page = isInside
    ? resolveUrduInsidePage(pointsPerInch, undefined, layout.rows, layout.slots)
    : resolveUrduFrontPage(pointsPerInch, undefined, layout.rows, layout.slots);
  const k = scaleFor(pointsPerInch);
  const pad = 0.06 * pointsPerInch;

  /**
   * Assign stories to boxes on two axes: length, and whether they have a photo.
   *
   * Length first, because every fill failure measured over 272 live
   * compositions was a short story in a wide slot, which no leading or font
   * change can close.
   *
   * But length alone wastes pictures. A single-column brief prints no
   * photograph — at ~200pt of measure it would be a stamp over a ribbon of
   * copy — so a picture-bearing story sent to a brief loses its picture
   * entirely. Measured on a real page: 5 of 8 stories had a photo, 2 of them
   * landed in briefs, and only 3 pictures reached the page.
   *
   * So photo-capable boxes take photo-bearing stories first, and the briefs
   * take what is left. Within each group the longest story still goes to the
   * biggest box.
   */
  const words = (story: StoryFrame) => plain(story.articleData?.body).split(/\s+/u).filter(Boolean).length;
  const hasPhoto = (story: StoryFrame) => naturalAspect(images?.[story.id]) > 0;
  const byLength = (a: StoryFrame, b: StoryFrame) => words(b) - words(a);

  /**
   * One photograph, one page.
   *
   * The wire genuinely reuses pictures across stories — measured on Madhya
   * Pradesh: 12 stories carrying an image, but only 8 distinct URLs, four of
   * them duplicated. Without this the same group photo printed twice on one
   * page, once in row 2 and again at the foot.
   *
   * The first story to claim a picture keeps it; a later story pointing at the
   * same file is treated as having none, so it is laid out as a text box
   * rather than repeating the image.
   */
  const claimedImages = new Set<string>();
  const uniquePhoto = (story: StoryFrame) => {
    const key = imageKey(images?.[story.id]);
    if (!key || !hasPhoto(story)) return false;
    if (claimedImages.has(key)) return false;
    claimedImages.add(key);
    return true;
  };

  const withPhoto = stories.filter(uniquePhoto).sort(byLength);
  const photoIds = new Set(withPhoto.map((story) => story.id));
  const withoutPhoto = stories.filter((story) => !photoIds.has(story.id)).sort(byLength);

  const byCapacity = orderUrduSlotsByCapacity(page.slots, URDU_BODY_COLUMNS);
  const photoCapable = byCapacity.filter((slot) => URDU_BODY_COLUMNS[slot.priority] > 1);
  const textOnly = byCapacity.filter((slot) => URDU_BODY_COLUMNS[slot.priority] <= 1);

  const assignment = new Map<number, StoryFrame>();
  const photoPool = [...withPhoto];
  const plainPool = [...withoutPhoto];

  // Photo-capable boxes: a story with a picture if one is left, else any.
  for (const slot of photoCapable) {
    const story = photoPool.shift() ?? plainPool.shift();
    if (story) assignment.set(slot.storyNumber, story);
  }
  // Briefs: whatever remains, preferring stories whose picture is not wasted.
  for (const slot of textOnly) {
    const story = plainPool.shift() ?? photoPool.shift();
    if (story) assignment.set(slot.storyNumber, story);
  }

  /**
   * A slot with no story gives its width to its row-mates.
   *
   * The wizard sizes its fetch from the HINDI template the publisher picked,
   * so the story count and the Urdu layout's slot count need not agree —
   * measured: an inside page arrived with 6 stories for a 7-slot layout and
   * left a hole in row 2. Rather than print a hole, the slots that DID get a
   * story grow to cover the row, keeping their relative widths.
   *
   * Only peers are widened; a stacked or cut-in slot inherits from its parent
   * and is left alone.
   */
  const rowsTouched = new Set(page.slots.map((slot) => slot.row));
  for (const row of rowsTouched) {
    const peers = page.slots.filter(
      (slot) => slot.row === row && !slot.stackInto && !slot.cutInto,
    );
    if (peers.length < 2) continue;

    const filled = peers.filter((slot) => assignment.has(slot.storyNumber));
    if (filled.length === 0 || filled.length === peers.length) continue;

    const left = Math.min(...peers.map((slot) => slot.rect.x));
    const right = Math.max(...peers.map((slot) => slot.rect.x + slot.rect.width));
    const available = right - left - page.gutterPx * (filled.length - 1);
    const spanTotal = filled.reduce((sum, slot) => sum + slot.columnSpan, 0);

    // Re-tile left to right so the gutters stay exact.
    let x = left;
    for (const slot of [...filled].sort((a, b) => a.rect.x - b.rect.x)) {
      const width = (slot.columnSpan / spanTotal) * available;
      slot.rect.x = x;
      slot.rect.width = width;
      x += width + page.gutterPx;
    }
  }

  const boxes: UrduComposedPage["boxes"] = [];

  for (const slot of page.slots) {
    const story = assignment.get(slot.storyNumber);
    if (!story) continue;

    const scale = URDU_TYPE_SCALE[slot.priority];
    const region = {
      x: slot.rect.x + pad,
      y: slot.rect.y + pad,
      width: slot.rect.width - pad * 2,
      height: slot.rect.height - pad * 2,
    };

    // Only a story that won a unique picture prints one.
    const image = photoIds.has(story.id) ? images?.[story.id] : undefined;
    const aspect = naturalAspect(image);
    const labelStrips = slot.inverse
      ? { kicker: { fill: "#111111", border: "#ffffff" }, subheadline: { fill: "#111111", border: "#ffffff" } }
      : URDU_INSIDE_LABEL_STRIPS;
    const boxedLabels = editionDesign ? slot.labelStyle === "boxed" : isInside;

    boxes.push({
      slot,
      image: aspect > 0 ? image : undefined,
      box: composeUrduBox({
        headline: plain(story.articleData?.headline),
        /* `articleData.kicker` is an EditorialInlineLabelData object, not rich
           text — passing the object itself to plain() silently yielded "" and
           no Urdu page ever printed a kicker. The text lives on `.text`. We
           deliberately ignore its `.enabled` flag: that is set by the Hindi
           mapping's `wantsKicker`, which drops a kicker whenever the frame is
           under 90pt tall — a threshold tuned to Hindi boxes, not to this
           page's geometry. */
        kicker: slot.priority === "brief" ? "" : plain(story.articleData?.kicker?.text),
        subheadline: slot.priority === "lead" ? plain(story.articleData?.subheadline) : "",
        place: story.articleData?.agency ?? "",
        byline: story.articleData?.author ?? "",
        newspaperName: input.newspaperName ?? "دی کلف نیوز",
        body: plain(story.articleData?.body),
        region,
        reserve: slot.reserve,
        image: aspect > 0
          ? {
              aspect,
              heightFraction:
                slot.priority === "lead" ? 0.34 : slot.priority === "brief" ? 0.26 : 0.3,
              columns: slot.photoColumns,
            }
          : undefined,
        // Inside copy follows the page grid, like CliffInsideSixColumn7A.
        // Six-column footers need six readable Naskh columns, not two wide ones.
        columns: isInside || editionDesign ? slot.columnSpan : URDU_BODY_COLUMNS[slot.priority],
        columnGapPx: page.gutterPx,
        headlineMaxPx: scale.headlineMax * k,
        headlineMinPx: scale.headlineMin * k,
        headlineMaxLines: slot.headlineMaxLines ?? scale.headlineMaxLines,
        headlineMinSecondLineFill: isInside || editionDesign ? 0.75 : undefined,
        centerLabels: editionDesign,
        bodySizePx: scale.body * k,
        kickerSizePx: scale.kicker * k,
        subheadSizePx: scale.subhead * k,
        bylineSizePx: scale.byline * k,
        subheadlineStrip: boxedLabels ? labelStrips.subheadline : slot.subheadStrip,
        kickerStrip: boxedLabels ? labelStrips.kicker : slot.kickerStrip,
        measure,
        measureInk,
        justify: true,
      }),
    });
  }

  return { pageWidthPx: page.pageWidthPx, pageHeightPx: page.pageHeightPx, boxes };
};

/** One palette for every text role: inverse stories must never retain dark labels. */
export const urduStoryPalette = (slot: UrduSlot) => ({
  background: slot.inverse ? "#111111" : slot.tint,
  headline: slot.inverse ? "#ffffff" : slot.headlineColor ?? "#11100d",
  kicker: slot.inverse ? "#ffffff" : "#b42318",
  subheadline: slot.inverse ? "#ffffff" : "#2a2a2a",
  byline: slot.inverse ? "#ffffff" : "#181512",
  caption: slot.inverse ? "#ffffff" : "#444444",
  body: slot.inverse ? "#ffffff" : "#111111",
  rule: slot.inverse ? "#ffffff" : "#111111",
  imageBorder: slot.inverse ? "#ffffff" : "#333",
});

/** Paint a composed Urdu page onto any 2D context. */
export const paintUrduPage = (
  ctx: CanvasRenderingContext2D,
  composed: UrduComposedPage,
): void => {
  const paint = (lines: UrduComposedBox["body"], color: string) => {
    ctx.save();
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    for (const line of lines) {
      ctx.font = line.font;
      ctx.wordSpacing = `${line.wordSpacingPx}px`;
      ctx.fillText(line.text, line.xRight, line.baselineY);
    }
    ctx.restore();
  };

  for (const { slot, box, image } of composed.boxes) {
    const palette = urduStoryPalette(slot);
    if (palette.background) {
      ctx.fillStyle = palette.background;
      ctx.fillRect(slot.rect.x, slot.rect.y, slot.rect.width, slot.rect.height);
    }

    if (image && box.image) {
      const r = box.image;
      try {
        ctx.drawImage(image, r.x, r.y, r.width, r.height);
      } catch {
        // A tainted or undecoded image must not take the whole page down.
      }
      ctx.strokeStyle = palette.imageBorder;
      ctx.lineWidth = 0.5;
      ctx.strokeRect(r.x, r.y, r.width, r.height);
    }

    for (const strip of [box.kickerStrip, box.subheadlineStrip]) {
      if (!strip) continue;
      ctx.fillStyle = strip.fill;
      ctx.fillRect(strip.x, strip.y, strip.width, strip.height);
      if (strip.border) {
        ctx.strokeStyle = strip.border;
        ctx.lineWidth = 0.6;
        ctx.strokeRect(strip.x, strip.y, strip.width, strip.height);
      }
    }

    paint(box.kicker, box.kickerStrip ? "#ffffff" : palette.kicker);
    paint(box.headline, palette.headline);
    paint(box.subheadline, box.subheadlineStrip ? "#ffffff" : palette.subheadline);
    paint(box.byline, palette.byline);
    paint(box.caption, palette.caption);
    paint(box.body, palette.body);

    if (box.bylineDot) {
      ctx.beginPath();
      ctx.fillStyle = slot.inverse ? "#ffffff" : box.bylineDot.fill;
      ctx.arc(box.bylineDot.cx, box.bylineDot.cy, box.bylineDot.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (slot.subheadStrip || slot.kickerStrip) {
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(slot.rect.x + 1, slot.rect.y + 1, slot.rect.width - 2, slot.rect.height - 2, 5);
      ctx.stroke();
    }

    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(slot.rect.x, slot.rect.y + slot.rect.height);
    ctx.lineTo(slot.rect.x + slot.rect.width, slot.rect.y + slot.rect.height);
    ctx.stroke();
  }
};

/** Compose and paint in one call. Returns false when there was nothing to draw. */
export const drawUrduPage = (ctx: CanvasRenderingContext2D, input: UrduPageInput): boolean => {
  const composed = composeUrduPage(input);
  if (!composed) return false;
  paintUrduPage(ctx, composed);
  return true;
};
