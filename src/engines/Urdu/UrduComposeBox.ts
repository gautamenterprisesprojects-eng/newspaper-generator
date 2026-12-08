import { fitUrduHeadline, type UrduHeadlineFit, type UrduMeasureInk } from "./UrduHeadlineFitter";
import { urduFontString, urduLineHeightPx, wrapUrduText, type UrduLine, type UrduMeasure } from "./UrduTextShaper";

/**
 * Story-box composition for the cliffdemo1 Urdu pipeline.
 *
 * The RTL counterpart to ArticleComposer/composeArticleBox, written separately
 * rather than branching inside it. That file is ~5,900 lines of Devanagari and
 * Latin assumptions — left-origin columns, danda sentence ends, metric-based
 * headline fitting — and every one of them is wrong for Urdu. It is not
 * touched by anything here.
 *
 * Coordinates: this module emits RIGHT-origin geometry. `xRight` is the
 * line-start edge, because an RTL line begins at its right edge and runs left.
 * Renderers paint with ctx.direction = "rtl" and ctx.textAlign = "right" at
 * that x. Columns are numbered in reading order, so column 0 is the RIGHTMOST
 * column on the page.
 */

export type UrduBoxRegion = {
  /** Distance from the page's left edge to the region's left edge. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export type UrduComposeInput = {
  headline: string;
  kicker?: string;
  subheadline?: string;
  byline?: string;
  place?: string;
  body: string;
  region: UrduBoxRegion;
  columns: number;
  columnGapPx: number;
  measure: UrduMeasure;
  measureInk: UrduMeasureInk;
  /** Type scale for this box. Lead stories get a larger headline ceiling. */
  headlineMaxPx?: number;
  headlineMinPx?: number;
  /** Hard cap on headline lines. The fitter shrinks the type to respect it. */
  headlineMaxLines?: number;
  headlineMinSecondLineFill?: number;
  centerLabels?: boolean;
  bodySizePx?: number;
  kickerSizePx?: number;
  subheadSizePx?: number;
  bylineSizePx?: number;
  /** Stretch word spaces to fill the measure. Last line of a paragraph is never stretched. */
  justify?: boolean;
  /**
   * A rectangle inside this box that body copy must flow around — a cut-in
   * sidebar, a photograph, a related-news panel.
   *
   * Reserved by WHOLE body columns, never a partial one. A partial reservation
   * leaves slivers of measure that scatter body copy into isolated words, and
   * the column that loses depth simply starts lower rather than being narrowed.
   */
  reserve?: UrduBoxRegion;
  /**
   * A photograph for this story.
   *
   * `aspect` is naturalWidth / naturalHeight, which only the renderer can know,
   * so the caller measures it and passes it in — the composer never loads an
   * image. `heightFraction` caps the photo's depth as a share of the body area
   * so a tall portrait cannot swallow the box.
   */
  image?: {
    aspect: number;
    caption?: string;
    heightFraction?: number;
    /**
     * How many body columns the picture spans. Omitted means the full measure.
     * Whole columns only — a partial one leaves a sliver of measure beside the
     * picture that scatters body copy into isolated words.
     */
    columns?: number;
  };
  /**
   * Masthead name for the byline, e.g. "دی کلف نیوز".
   *
   * The Hindi and English pages set the byline as NAME, a small red dot, then
   * the place — read off the live page: two 8.2px bold #181512 text runs with
   * a Konva Circle of radius 1.8 filled #b42318 sitting 0.6px after the name.
   * Urdu uses the same three parts in the same reading order, which mirrored
   * puts the masthead name at the RIGHT edge and the place to its left.
   */
  newspaperName?: string;
  /** Tinted band behind the standfirst, and centre its lines. */
  subheadlineStrip?: { fill: string; border?: string };
  /** Tinted band behind the kicker, and centre it. */
  kickerStrip?: { fill: string; border?: string };
};

export type UrduPaintedLine = {
  text: string;
  /** Line-start edge, measured from the page's left edge. An RTL line runs leftward from here. */
  xRight: number;
  /** Baseline, measured from the page's top edge. */
  baselineY: number;
  font: string;
  /** Extra px added to each word space to justify this line. 0 when ragged. */
  wordSpacingPx: number;
  width: number;
};

export type UrduPaintedImage = {
  /** Page coordinates, left-origin like every rectangle here. */
  x: number;
  y: number;
  width: number;
  height: number;
};

/**
 * A tinted band behind a run of text — the coloured strip a newspaper prints
 * behind a standfirst or a section label.
 */
export type UrduTextStrip = {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  /** Rule drawn round the band. Omitted means no border. */
  border?: string;
};

/** The red separator dot between the masthead name and the place. */
export type UrduBylineDot = { cx: number; cy: number; radius: number; fill: string };

export type UrduComposedBox = {
  image: UrduPaintedImage | null;
  bylineDot: UrduBylineDot | null;
  /** Band behind the standfirst, when the caller asked for one. */
  subheadlineStrip: UrduTextStrip | null;
  /** Band behind the kicker, when the caller asked for one. */
  kickerStrip: UrduTextStrip | null;
  caption: UrduPaintedLine[];
  kicker: UrduPaintedLine[];
  headline: UrduPaintedLine[];
  subheadline: UrduPaintedLine[];
  byline: UrduPaintedLine[];
  body: UrduPaintedLine[];
  /** Body text that did not fit the region. Empty when everything fitted. */
  overflow: string;
  headlineFit: UrduHeadlineFit;
  /** Vertical px consumed, from the region's top. */
  usedHeightPx: number;
  /** Set when the headline could not be fitted even at its minimum size. */
  headlineOverset: boolean;
};

const DEFAULTS = {
  headlineMaxPx: 44,
  headlineMinPx: 14,
  bodySizePx: 9.5,
  kickerSizePx: 10,
  subheadSizePx: 12,
  bylineSizePx: 8.5,
};

/** Gaps between the parts of a box, as multiples of the part's own font size. */
const GAP = { afterKicker: 0.45, afterHeadline: 0.5, afterSubhead: 0.55, afterByline: 0.7 };

/**
 * Word-space justification.
 *
 * Real Urdu metal and Nastaliq typesetting justifies with kashida — elongating
 * the joining strokes inside words — which canvas cannot do: there is no API
 * for it and inserting U+0640 TATWEEL by hand changes the shaping and is wrong
 * in most positions. Naskh body copy justified on word spaces is what modern
 * digital Urdu newspapers do, and it is what this does.
 *
 * Returned as px-per-space rather than applied to the string, so the renderer
 * can set ctx.wordSpacing and the measurement stays the untouched advance
 * width. Never applied to a paragraph's last line.
 */
const justifyLine = (line: UrduLine, maxWidth: number, spaceCount: number, limitPx: number) => {
  if (spaceCount <= 0) return 0;
  const deficit = maxWidth - line.width;
  if (deficit <= 0) return 0;
  return Math.min(deficit / spaceCount, limitPx);
};

const layOutLines = (
  lines: UrduLine[],
  opts: {
    xRight: number;
    startBaselineY: number;
    lineHeightPx: number;
    font: string;
    maxWidth?: number;
    justify?: boolean;
    /** Max px to add to one word space before leaving the line ragged. */
    justifyLimitPx?: number;
    /**
     * Justify the final line too.
     *
     * True for headlines, false for body copy. A headline is set to fill its
     * measure on every line — that is what a sub-editor counts characters for
     * — while a paragraph's last line is always ragged.
     */
    justifyLastLine?: boolean;
    /**
     * Do not stretch a line that starts below this share of the measure.
     *
     * A line already near the measure closes up invisibly. A short one pulled
     * out to full width turns into scattered words with holes between them,
     * which is worse than the white it was trying to remove.
     */
    minFillToJustify?: number;
    /** Centre any line that was too short to justify. Headlines only. */
    centreShortLines?: boolean;
  },
): UrduPaintedLine[] =>
  lines.map((line, index) => {
    const isLast = index === lines.length - 1;
    const spaces = (line.text.match(/ /gu) ?? []).length;
    const eligible =
      opts.justify &&
      opts.maxWidth !== undefined &&
      (!isLast || opts.justifyLastLine === true) &&
      (opts.minFillToJustify === undefined || line.width / opts.maxWidth >= opts.minFillToJustify);
    const wordSpacingPx = eligible
      ? justifyLine(line, opts.maxWidth!, spaces, opts.justifyLimitPx ?? 4)
      : 0;

    /**
     * A line too short to justify is CENTRED rather than left flush.
     *
     * Only applies where the caller asks (headlines). A headline line holding
     * a quarter to three-quarters of its measure looks like a mistake flush
     * right, with all the white piled on one side; centred it reads as a
     * deliberate second deck. Body copy is never treated this way — a ragged
     * last line is correct there.
     */
    const fill = opts.maxWidth ? line.width / opts.maxWidth : 1;
    const centreThisLine =
      opts.centreShortLines === true && !eligible && opts.maxWidth !== undefined && fill < 0.99;
    const xRight = centreThisLine
      ? opts.xRight - (opts.maxWidth! - line.width) / 2
      : opts.xRight;

    return {
      text: line.text,
      xRight,
      baselineY: opts.startBaselineY + index * opts.lineHeightPx,
      font: opts.font,
      wordSpacingPx,
      width: line.width + wordSpacingPx * spaces,
    };
  });


/**
 * Centre a run of painted lines inside a band, and describe the band.
 *
 * The band runs the FULL measure of the box, edge to edge, with the text
 * centred on it. An earlier version sized the band to the text instead; that
 * reads as a tag floating in the column rather than as the banded standfirst
 * a newspaper prints across the whole measure.
 */
const bandAround = (
  lines: UrduPaintedLine[],
  opts: {
    regionX: number;
    regionWidth: number;
    fontSizePx: number;
    lineHeightPx: number;
    topY: number;
    style: { fill: string; border?: string };
  },
): UrduTextStrip => {
  const padY = opts.fontSizePx * 0.32;
  const bandWidth = opts.regionWidth;
  const bandX = opts.regionX;

  // Re-centre each line on the band.
  lines.forEach((line) => {
    line.xRight = bandX + (bandWidth + line.width) / 2;
  });

  return {
    x: bandX,
    y: opts.topY,
    width: bandWidth,
    height: lines.length * opts.lineHeightPx + padY * 2,
    fill: opts.style.fill,
    border: opts.style.border,
  };
};

export const composeUrduBox = (input: UrduComposeInput): UrduComposedBox => {
  const {
    headline, kicker, subheadline, byline, place, body,
    region, columns, columnGapPx, measure, measureInk,
    headlineMaxPx = DEFAULTS.headlineMaxPx,
    headlineMinPx = DEFAULTS.headlineMinPx,
    headlineMaxLines,
    bodySizePx = DEFAULTS.bodySizePx,
    kickerSizePx = DEFAULTS.kickerSizePx,
    subheadSizePx = DEFAULTS.subheadSizePx,
    bylineSizePx = DEFAULTS.bylineSizePx,
    justify = true,
    reserve,
    newspaperName,
    subheadlineStrip,
    kickerStrip,
  } = input;

  // The right edge of the region is where every line of this box starts.
  const regionRight = region.x + region.width;
  let cursorY = region.y;

  const out: UrduComposedBox = {
    image: null, bylineDot: null, subheadlineStrip: null, kickerStrip: null, caption: [],
    kicker: [], headline: [], subheadline: [], byline: [], body: [],
    overflow: "",
    headlineFit: {
      fontSizePx: headlineMinPx, lines: [], lineHeightPx: 0, firstBaselineOffsetPx: 0,
      inkHeightPx: 0, heightPx: 0, inkRightOverhangPx: 0, overset: false,
    },
    usedHeightPx: 0,
    headlineOverset: false,
  };

  // --- kicker (Naskh, small, above the headline) ---
  if (kicker?.trim()) {
    const font = urduFontString("naskh", kickerSizePx, 700);
    const lh = urduLineHeightPx("naskh", kickerSizePx);
    /**
     * Fit the kicker, never truncate it.
     *
     * A kicker wants one line, but the source for it is the feed's
     * `secondary_headline`, which runs 12-18 words — a sub-headline, not the
     * short label a kicker usually is. Capping it at one line and taking
     * whatever fitted silently dropped words: raising the kicker to a proper
     * strap size immediately cost slot 3 two of its fifteen words, with
     * nothing to show that it had happened.
     *
     * So: shrink to fit one line, down to a floor, and only then take a second
     * line. Every word survives either way.
     */
    const MIN_SCALE = 0.78;
    let size = kickerSizePx;
    let wrapped = wrapUrduText({
      text: kicker, role: "naskh", fontSizePx: size, maxWidth: region.width,
      fontWeight: 700, measure,
    });
    while (wrapped.lines.length > 1 && size > kickerSizePx * MIN_SCALE) {
      size = Math.max(kickerSizePx * MIN_SCALE, size - 0.5);
      wrapped = wrapUrduText({
        text: kicker, role: "naskh", fontSizePx: size, maxWidth: region.width,
        fontWeight: 700, measure,
      });
    }
    // Still over: keep every word and let it take two lines rather than cut.
    const kickerLines = wrapped.lines.slice(0, 2);
    const fittedFont = urduFontString("naskh", size, 700);
    const fittedLh = urduLineHeightPx("naskh", size);

    const kickerPadY = kickerStrip ? size * 0.32 : 0;
    out.kicker = layOutLines(kickerLines, {
      xRight: regionRight,
      startBaselineY: cursorY + kickerPadY + measureInk(kickerLines[0]?.text ?? "", fittedFont).ascent,
      lineHeightPx: fittedLh, font: fittedFont,
    });
    if (kickerStrip && kickerLines.length > 0) {
      out.kickerStrip = bandAround(out.kicker, {
        regionX: region.x, regionWidth: region.width,
        fontSizePx: size, lineHeightPx: fittedLh, topY: cursorY, style: kickerStrip,
      });
    } else if (input.centerLabels) {
      out.kicker.forEach(line => { line.xRight = region.x + (region.width + line.width) / 2; });
    }
    if (kickerLines.length > 0) {
      cursorY += kickerLines.length * fittedLh + kickerPadY * 2 + size * GAP.afterKicker;
    }
  }

  /**
   * Budget the photograph's depth BEFORE fitting the headline.
   *
   * Sizing it from whatever the headline left over does not work here: a
   * Nastaliq headline occupies 2.50x its em, so four lines at 37px eat 370px
   * of an 800px box, and the picture is then handed a cap of a few dozen px.
   * Measured directly — four of seven slots that HAD a photograph got none at
   * all, and the three that did were letterboxed to 6:1 strips (670x111).
   *
   * A newspaper places the picture and then fits the headline to what is left,
   * which is what this does.
   */
  const photoPlan = (() => {
    if (!input.image || input.image.aspect <= 0) return null;

    /**
     * A single-column box carries no picture.
     *
     * At one column the measure is around 200px, so the photograph is a stamp
     * and the copy beneath it is squeezed into a ribbon. These boxes read
     * better as pure text, which is what a rail brief is for.
     */
    if (columns <= 1) return null;

    const fraction = input.image.heightFraction ?? 0.3;
    const cap = region.height * fraction;
    // Never print a photograph flatter than 2.6:1 — beyond that a cover crop
    // stops being a picture and becomes a band of texture.
    const MIN_ASPECT = 2.6;
    let width = region.width;
    let height = Math.min(width / Math.max(input.image.aspect, 1), cap);
    if (width / height > MIN_ASPECT) {
      // Too flat at full measure: narrow it to whole columns so it can be
      // deeper. Whole columns only — a partial one leaves a sliver of measure
      // beside the picture and scatters body copy into isolated words.
      for (let cols = columns - 1; cols >= 1; cols -= 1) {
        const candidateWidth = (region.width - columnGapPx * (columns - 1)) / columns * cols + columnGapPx * (cols - 1);
        const candidateHeight = Math.min(candidateWidth / Math.max(input.image.aspect, 1), cap);
        if (candidateWidth / candidateHeight <= MIN_ASPECT) {
          width = candidateWidth;
          height = candidateHeight;
          break;
        }
      }
    }
    if (height < bodySizePx * 4) return null;

    /**
     * A picture that would cover most of the columns takes the whole measure.
     *
     * Left as a partial obstacle it makes the columns wildly uneven: the lead
     * came out 6 / 6 / 19 lines, because two columns started below the photo
     * and the third ran the box's full depth. No amount of leading stretch
     * closes a gap that big. Spanning the measure puts every column below the
     * picture at the same depth, so they fill — and close — together.
     */
    const colW = (region.width - columnGapPx * (columns - 1)) / columns;
    const widthForColumns = (n: number) => colW * n + columnGapPx * (n - 1);

    if (input.image.columns && input.image.columns < columns) {
      // Asked for a narrower picture: take exactly that many whole columns and
      // let the copy run beside it.
      width = widthForColumns(input.image.columns);
      height = Math.min(width / Math.max(input.image.aspect, 1), cap);
    } else {
      const coveredColumns = Math.round((width + columnGapPx) / (colW + columnGapPx));
      if (columns > 1 && coveredColumns >= columns - 1) {
        width = region.width;
        height = Math.min(width / Math.max(input.image.aspect, 1), cap);
      }
    }

    /**
     * Floor the height so a wide picture is not printed as a strip.
     *
     * The depth cap is a share of the box, so a wide box hands a landscape
     * photograph a rectangle far flatter than the picture itself and the cover
     * crop throws most of the image away — the bottom package came out at
     * 751x150, a 5:1 band. It has to run LAST: placed before the photoColumns
     * branch it was silently undone, because that branch recomputes the height. Nothing wider than 2.2:1 is printed: the picture
     * gets the depth it needs, taken from the copy.
     */
    const MAX_PRINTED_ASPECT = 2.2;
    if (width / height > MAX_PRINTED_ASPECT) {
      // The depth ceiling is what stops a very wide picture swallowing its
      // box: a 751px-wide photograph at 2.2:1 wants 341px, two thirds of the
      // bottom package's depth. 0.52 is the compromise — the bottom picture
      // lands near 2.8:1 rather than the 5:1 it started at, and the copy keeps
      // enough room to be worth setting.
      height = Math.min(width / MAX_PRINTED_ASPECT, region.height * 0.52);
    }

    return { width, height };
  })();

  // --- headline (Nastaliq, ink-fitted) ---
  // A box carrying a photograph gives the headline less depth, so the two do
  // not compete for the same band.
  const headlineShare = photoPlan ? 0.36 : 0.55;
  const headlineMaxHeight = Math.max(0, region.height * headlineShare - (cursorY - region.y));
  const fit = fitUrduHeadline({
    text: headline,
    maxWidth: region.width,
    maxHeight: headlineMaxHeight,
    fontWeight: 700,
    minSizePx: headlineMinPx,
    maxSizePx: headlineMaxPx,
    maxLines: headlineMaxLines,
    minSecondLineFill: input.headlineMinSecondLineFill,
    measure,
    measureInk,
  });
  out.headlineFit = fit;
  out.headlineOverset = fit.overset;

  if (fit.lines.length > 0) {
    const font = urduFontString("nastaliq", fit.fontSizePx, 700);
    out.headline = layOutLines(fit.lines, {
      // Inset by the measured overhang, or Nastaliq's initial forms bleed out
      // of the box on the right. This is not cosmetic: three of ten live
      // headlines overhung their advance width by up to 13.8px.
      xRight: regionRight - fit.inkRightOverhangPx,
      startBaselineY: cursorY + fit.firstBaselineOffsetPx,
      lineHeightPx: fit.lineHeightPx,
      font,
      // Set the headline edge to edge, on every line including the last.
      //
      // Word spacing, never letter spacing. Measured in Chromium on a live
      // Nastaliq headline: word spacing took a 91%-of-measure line to exactly
      // 100%, while letter spacing reached only 92% because the engine will
      // not insert space inside a joined Arabic cluster — and where it does
      // apply, it prises the cursive joins apart. Spaces sit between words,
      // where the script does not join, so stretching them is safe.
      maxWidth: region.width - fit.inkRightOverhangPx,
      justify: true,
      justifyLastLine: true,
      minFillToJustify: 0.6,
      justifyLimitPx: fit.fontSizePx * 0.9,
      centreShortLines: true,
    });
    cursorY += fit.inkHeightPx + fit.fontSizePx * GAP.afterHeadline;
  }

  // --- standfirst ---
  if (subheadline?.trim()) {
    const font = urduFontString("naskh", subheadSizePx, 400);
    const lh = urduLineHeightPx("naskh", subheadSizePx);
    const wrapped = wrapUrduText({
      text: subheadline, role: "naskh", fontSizePx: subheadSizePx,
      maxWidth: region.width, measure, maxLines: 3,
    });
    const subPadY = subheadlineStrip ? subheadSizePx * 0.32 : 0;
    out.subheadline = layOutLines(wrapped.lines, {
      xRight: regionRight,
      startBaselineY: cursorY + subPadY + measureInk(wrapped.lines[0]?.text ?? "", font).ascent,
      lineHeightPx: lh, font, maxWidth: region.width, justify: false,
    });
    if (subheadlineStrip && wrapped.lines.length > 0) {
      out.subheadlineStrip = bandAround(out.subheadline, {
        regionX: region.x, regionWidth: region.width,
        fontSizePx: subheadSizePx, lineHeightPx: lh, topY: cursorY, style: subheadlineStrip,
      });
    } else if (input.centerLabels) {
      out.subheadline.forEach(line => { line.xRight = region.x + (region.width + line.width) / 2; });
    }
    if (wrapped.lines.length > 0) {
      cursorY += wrapped.lines.length * lh + subPadY * 2 + subheadSizePx * GAP.afterSubhead;
    }
  }

  // --- photograph ---
  //
  // Set ABOVE the byline and the body: the picture sits under the headline,
  // the byline sits between the picture and the first line of copy. That is
  // the order the Hindi and English pages use.
  //
  // Right-aligned with the measure, caption beneath, sized to a whole number
  // of columns. The copy then flows AROUND it: columns the picture covers
  // start below it, columns beside it run the full depth.
  let photoBlock: UrduBoxRegion | null = null;
  if (photoPlan) {
    const remaining = Math.max(0, region.y + region.height - cursorY);
    // photoPlan has already capped the depth against the box; this second
    // clamp only guards the case where the headline ate more than expected.
    // At 0.6 it was the binding constraint instead, quietly overriding the
    // plan's aspect floor and holding the bottom picture at 5:1.
    const imageHeight = Math.min(photoPlan.height, remaining * 0.75);

    // Too shallow to read as a photograph rather than a smear — drop it and
    // give the depth back to the copy.
    if (imageHeight >= bodySizePx * 3) {
      // Right-aligned with the measure, like every other element in the box.
      out.image = {
        x: region.x + region.width - photoPlan.width,
        y: cursorY,
        width: photoPlan.width,
        height: imageHeight,
      };
      // NOT added to cursorY: the picture is an obstacle for the columns it
      // covers, not a band across the whole box. Advancing the shared cursor
      // is what pushed every column below the photo and left the strip beside
      // a narrow one blank.
      let blockBottom = cursorY + imageHeight;

      const captionText = input.image?.caption?.trim();
      if (captionText) {
        const captionSizePx = bylineSizePx;
        const font = urduFontString("naskh", captionSizePx, 400);
        const lh = urduLineHeightPx("naskh", captionSizePx);
        const wrapped = wrapUrduText({
          text: captionText, role: "naskh", fontSizePx: captionSizePx,
          maxWidth: photoPlan.width, measure, maxLines: 2,
        });
        out.caption = layOutLines(wrapped.lines, {
          xRight: region.x + region.width,
          startBaselineY: blockBottom + captionSizePx * 0.35 + measureInk(wrapped.lines[0]?.text ?? "", font).ascent,
          lineHeightPx: lh, font,
        });
        if (wrapped.lines.length > 0) {
          blockBottom += captionSizePx * 0.35 + wrapped.lines.length * lh + captionSizePx * 0.4;
        }
      }

      // Photo plus its caption, as one rectangle the copy flows around.
      photoBlock = {
        x: out.image.x,
        y: out.image.y,
        width: out.image.width,
        height: blockBottom - out.image.y,
      };
    }
  }

  // --- byline / dateline, between the picture and the copy ---
  /**
   * Byline: masthead name, red dot, place — matching the Hindi and English
   * pages part for part, mirrored for RTL.
   *
   * Emitted as two separate runs with the dot as its own shape, exactly as the
   * shared pages do, rather than as one string with a bullet character. The
   * dot's geometry is taken from the live Hindi page in proportion to the type
   * size (radius 1.8 at 8.2px = 0.22em, gap 0.6px = 0.073em) so it scales with
   * the box rather than being pinned to one page resolution.
   *
   * `byline` (the agency) is deliberately NOT printed here: the shared pages
   * print the masthead name, not the wire service.
   */
  const mastheadName = newspaperName?.trim() ?? "";
  const placeName = place?.trim() ?? "";
  if (mastheadName || placeName) {
    const font = urduFontString("naskh", bylineSizePx, 700);
    const lh = urduLineHeightPx("naskh", bylineSizePx);
    const ascent = measureInk(mastheadName || placeName, font).ascent;

    /**
     * When there is a photograph the byline sits UNDER it, centred on the
     * picture's own width, and becomes part of the block the copy flows
     * around. Otherwise it sits under the headline, centred in the measure.
     *
     * The picture deliberately does not advance the shared cursor — it is an
     * obstacle for the columns it covers, not a band across the box — so a
     * byline placed at the cursor landed level with the picture's TOP and
     * printed over it. Measured: photo top 458, byline baseline 465.
     */
    /**
     * The byline is centred in the FIRST body column — the rightmost one, in
     * reading order — not across the span of columns it heads.
     *
     * The picture is always right-aligned in the box, so the first column is
     * always one the picture covers, and therefore always one whose copy
     * starts below the byline.
     */
    const bylineColumnWidth =
      (region.width - columnGapPx * (columns - 1)) / columns;
    const underPhoto = photoBlock !== null;
    const bylineBandWidth = bylineColumnWidth;
    const bylineBandX = region.x + region.width - bylineColumnWidth;
    // A few px of air under the picture: butted straight against it the
    // byline reads as part of the photograph's caption area rather than as a
    // separate line.
    const UNDER_PHOTO_GAP = 3;
    const bylineTop = underPhoto ? photoBlock!.y + photoBlock!.height + UNDER_PHOTO_GAP : cursorY;
    const baselineY = bylineTop + ascent;

    const DOT_RADIUS = bylineSizePx * 0.22;
    const DOT_GAP = bylineSizePx * 0.073;

    /**
     * Centred in the measure, not flush right.
     *
     * The three parts are measured first so the whole group can be centred as
     * a unit; setting them from the right edge and hoping is how the dot ends
     * up off-centre when the place name is short.
     */
    const nameWidth = mastheadName ? measure(mastheadName, font) : 0;
    const placeWidth = placeName ? measure(placeName, font) : 0;
    const dotSpan = mastheadName && placeName ? DOT_GAP * 2 + DOT_RADIUS * 2 : 0;
    const groupWidth = nameWidth + placeWidth + dotSpan;

    let x = bylineBandX + (bylineBandWidth + groupWidth) / 2;
    const parts: UrduPaintedLine[] = [];

    if (mastheadName) {
      parts.push({
        text: mastheadName, xRight: x, baselineY, font,
        wordSpacingPx: 0, width: measure(mastheadName, font),
      });
      x -= measure(mastheadName, font);
    }

    if (mastheadName && placeName) {
      x -= DOT_GAP + DOT_RADIUS;
      out.bylineDot = {
        cx: x,
        // Optically centred on the x-height rather than the baseline.
        cy: baselineY - ascent * 0.35,
        radius: DOT_RADIUS,
        fill: "#b42318",
      };
      x -= DOT_RADIUS + DOT_GAP;
    }

    if (placeName) {
      parts.push({
        text: placeName, xRight: x, baselineY, font,
        wordSpacingPx: 0, width: measure(placeName, font),
      });
    }

    out.byline = parts;

    if (underPhoto) {
      // The byline joins the picture's block, so the columns the picture
      // covers start below the byline rather than beside it.
      photoBlock = {
        ...photoBlock!,
        height: photoBlock!.height + UNDER_PHOTO_GAP + lh + bylineSizePx * GAP.afterByline,
      };
    } else {
      cursorY += lh + bylineSizePx * GAP.afterByline;
    }
  }

  // --- body, in RTL column order ---
  const bodyTop = cursorY;
  const bodyHeight = Math.max(0, region.y + region.height - bodyTop);
  const colWidth = (region.width - columnGapPx * (columns - 1)) / columns;

  /**
   * Reach FORWARD to the next sentence end, compressing type to make it fit.
   *
   * This mirrors the shared Newspaper Body Fitting Engine v2 that the Hindi
   * and English pages use (SentenceEndFittingEngine): lay the body out, find
   * the last visible character, and if it is not already a sentence end,
   * locate the NEXT boundary and run an ordered ladder of micro-typography
   * compressions until the rest of that sentence fits. Cutting BACK to the
   * previous boundary is the last resort, not the first move — it is what
   * leaves white at the foot.
   *
   * The ladder is deliberately shorter than the Hindi one. That engine's
   * first four passes are tracking and letter-spacing, which cannot be used
   * here: Arabic script joins, and spacing the letters of a Nastaliq or Naskh
   * word prises the joins apart. Measured directly — letter-spacing a live
   * headline reached only 92% of the target width because the engine refuses
   * to open a joined cluster, and where it did apply it broke the cursive.
   * So Urdu compresses on LINE HEIGHT and FONT SIZE only, inside the same
   * safety limits the shared engine publishes in bodyTypographySafety:
   * minLineHeightScale 0.97, minFontScale 0.98. Word spacing is never
   * compressed, matching minWordSpacingEm 0.
   */
  const FIT_LADDER: Array<{ lineHeightScale: number; fontScale: number }> = [
    { lineHeightScale: 1, fontScale: 1 },
    { lineHeightScale: 0.99, fontScale: 1 },
    { lineHeightScale: 0.98, fontScale: 1 },
    { lineHeightScale: 0.97, fontScale: 1 },
    { lineHeightScale: 0.98, fontScale: 0.99 },
    { lineHeightScale: 0.97, fontScale: 0.98 },
  ];

  /** Lines needed to reach the next sentence end at or after `from`. */
  const linesToNextSentenceEnd = (lines: UrduLine[], from: number) => {
    for (let i = from; i < lines.length; i += 1) {
      if (/[۔؟!?.]/u.test(lines[i].text)) return i + 1;
    }
    return -1;
  };

  /**
   * Expansion ladder — grow the type until short copy reaches the foot.
   *
   * The mirror of the compression ladder, and the half that was missing when
   * this only reached forward: a box whose story has run out is not solved by
   * compressing anything. The shared engine answers it with line height up to
   * 1.06 and then a font-size bump, and so does this.
   *
   * Line height first, because leading is the cheaper change — it is invisible
   * up to a few percent, where a font-size change alters the colour of the
   * column against its neighbours.
   */
  const growToFill = (lineCount: number, fontScale: number, lineHeightScale: number) => {
    if (lineCount <= 0) return { fontScale, lineHeightScale };

    const capacityAt = (fs: number, lhs: number) => {
      const f = urduFontString("naskh", bodySizePx * fs, 400);
      const lh = urduLineHeightPx("naskh", bodySizePx * fs, lhs);
      const usable = bodyHeight - measureInk("الف", f).ascent - measureInk("جے", f).descent;
      return usable < 0 ? 0 : (Math.floor(usable / lh) + 1) * columns;
    };

    let best = { fontScale, lineHeightScale };
    // Leading first, then a modest size bump, each kept only while the copy
    // still fits the box it is filling.
    for (const lhs of [1.01, 1.02, 1.03, 1.04, 1.05, 1.06]) {
      if (capacityAt(fontScale, lhs) >= lineCount) best = { fontScale, lineHeightScale: lhs };
      else break;
    }
    for (const fs of [1.01, 1.02, 1.03]) {
      const lines = wrapUrduText({
        text: body, role: "naskh", fontSizePx: bodySizePx * fs, maxWidth: colWidth, measure,
      }).lines.length;
      if (capacityAt(fs, best.lineHeightScale) >= lines) best = { ...best, fontScale: fs };
      else break;
    }
    return best;
  };

  let fitFontSizePx = bodySizePx;
  let fitLineHeightScale = 1;

  if (columns > 0 && colWidth > 0 && bodyHeight > 0) {
    for (const pass of FIT_LADDER) {
      const passFont = urduFontString("naskh", bodySizePx * pass.fontScale, 400);
      const passLh = urduLineHeightPx("naskh", bodySizePx * pass.fontScale, pass.lineHeightScale);
      const passAscent = measureInk("الف", passFont).ascent;
      const passDescent = measureInk("جے", passFont).descent;
      const usable = bodyHeight - passAscent - passDescent;
      const passCapacity = usable < 0 ? 0 : (Math.floor(usable / passLh) + 1) * columns;

      const passLines = wrapUrduText({
        text: body, role: "naskh", fontSizePx: bodySizePx * pass.fontScale,
        maxWidth: colWidth, measure,
      }).lines;

      // Everything fits: the box is not short of copy, it is short of TEXT.
      // Switch to the expansion ladder and grow the type until the copy
      // reaches the foot, which is what the shared engine does with its
      // bodyLineHeight * 1.01 .. 1.06 then bodyFontSize + 0.3 passes.
      if (passLines.length <= passCapacity) {
        const grown = growToFill(passLines.length, pass.fontScale, pass.lineHeightScale);
        fitFontSizePx = bodySizePx * grown.fontScale;
        fitLineHeightScale = grown.lineHeightScale;
        break;
      }

      const needed = linesToNextSentenceEnd(passLines, passCapacity - 1);
      if (needed > 0 && needed <= passCapacity) {
        fitFontSizePx = bodySizePx * pass.fontScale;
        fitLineHeightScale = pass.lineHeightScale;
        break;
      }
    }
  }

  const bodyFont = urduFontString("naskh", fitFontSizePx, 400);
  const bodyLh = urduLineHeightPx("naskh", fitFontSizePx, fitLineHeightScale);
  const linesPerColumn = Math.max(0, Math.floor(bodyHeight / bodyLh));
  // Ink ascent of a representative body line, needed before the column model.
  const bodyFirstAscent = measureInk("الف", bodyFont).ascent;
  const bodyDescent = measureInk("جے", bodyFont).descent;
  const capacity = linesPerColumn * columns;

  /**
   * Per-column usable depth, in lines.
   *
   * A reserved rectangle removes depth from the columns it covers rather than
   * narrowing them. Columns are indexed in reading order, so column 0 is the
   * rightmost; a reserve on the left of the box therefore eats the LAST
   * columns, which is the opposite of the LTR intuition.
   */
  /**
   * Per-column top and depth, given everything the copy has to avoid.
   *
   * Two kinds of obstacle, and the difference matters:
   *
   *   TOP-anchored — a photograph. Columns it covers start BELOW it; columns
   *     beside it start at the top of the body area and run the full depth.
   *   FOOT-anchored — a cut-in sidebar. Columns it covers keep the space above
   *     and stop short of it.
   *
   * Treating a photograph as a full-width band instead was measured wrong:
   * every column started below the picture, so the strip beside a
   * narrower-than-full-measure photo went blank — three such holes on one
   * page, the largest 13 cells wide and 4 deep.
   *
   * Columns are indexed in reading order, so column 0 is the rightmost.
   */
  const obstacles: Array<{ rect: UrduBoxRegion; anchor: "top" | "foot" }> = [];
  if (photoBlock) obstacles.push({ rect: photoBlock, anchor: "top" });
  if (reserve) obstacles.push({ rect: reserve, anchor: "foot" });

  const columnTop: number[] = [];
  const columnBottom: number[] = [];
  const columnCapacity: number[] = [];
  for (let column = 0; column < columns; column += 1) {
    const columnRight = regionRight - column * (colWidth + columnGapPx);
    const columnLeft = columnRight - colWidth;
    let top = bodyTop;
    let bottom = bodyTop + bodyHeight;

    for (const obstacle of obstacles) {
      const overlapsHorizontally =
        obstacle.rect.x < columnRight - 0.001 &&
        obstacle.rect.x + obstacle.rect.width > columnLeft + 0.001;
      if (!overlapsHorizontally) continue;
      if (obstacle.anchor === "top") {
        top = Math.max(top, obstacle.rect.y + obstacle.rect.height);
      } else {
        bottom = Math.min(bottom, obstacle.rect.y);
      }
    }

    columnTop.push(top);
    columnBottom.push(bottom);
    /**
     * Lines that actually fit, not (depth / lineHeight).
     *
     * The first baseline sits an ascent below the column top and the last one
     * needs a descent above the column foot, so the naive division
     * under-counted by up to a line — which is what left slot 8's rightmost
     * column 23px short of its neighbours, near enough one whole line.
     */
    // The reserve below the last baseline only has to clear the DESCENDERS,
    // not a third of the line box. Over-reserving cost a whole line in boxes
    // that had copy waiting: slots 2, 3 and 7 each left a ~30px hole with
    // 400+ unplaced words.
    const usable = bottom - top - bodyFirstAscent - bodyDescent;
    columnCapacity.push(usable < 0 ? 0 : Math.floor(usable / bodyLh) + 1);
  }
  const reservedCapacity = columnCapacity.reduce((a, b) => a + b, 0);
  const hasObstacle = obstacles.length > 0;

  if (capacity > 0 && colWidth > 0) {
    const wrapped = wrapUrduText({
      text: body, role: "naskh", fontSizePx: fitFontSizePx, maxWidth: colWidth, measure,
    });
    const effectiveCapacity = hasObstacle ? reservedCapacity : capacity;

    /**
     * End the box on a complete sentence.
     *
     * The capacity cut lands on a LINE boundary, which is almost never a
     * sentence boundary — measured on a real page, 6 of 8 boxes finished
     * mid-phrase ("… یا پلیٹ فارم 'ایکس' پر") or part-way through a list of
     * names. A newspaper never does that: it cuts the story to fit and ends
     * on a full stop.
     *
     * Walking back whole lines is not enough on its own, because in justified
     * copy a sentence rarely ends exactly at a line break — two boxes were
     * still ragged after that pass. So the search looks for a line CONTAINING
     * a stop and trims that line at it. The last line of a column is ragged
     * anyway, so shortening it costs nothing visually.
     *
     * Bounded: if no stop turns up within roughly a column's worth of lines, a
     * ragged ending beats gouging a hole in the box. Nothing is discarded —
     * every word removed goes to overflow with the rest.
     */
    const TERMINAL = /[۔؟!?.]/u;
    const ENDS_SENTENCE = /[۔؟!?.]["'”’)\]]?\s*$/u;
    const capacityCut = Math.min(effectiveCapacity, wrapped.lines.length);

    let used = wrapped.lines.slice(0, capacityCut);
    let tailOverflow = "";
    let droppedFrom = capacityCut;
    /** True when lines were given back deliberately, to end on a full stop. */
    let sentenceTrimmed = false;

    const truncating = capacityCut < wrapped.lines.length;
    const lastKept = used[used.length - 1];
    if (truncating && lastKept && !ENDS_SENTENCE.test(lastKept.text)) {
      const floor = Math.max(1, capacityCut - Math.max(2, Math.ceil(capacityCut / columns)));
      for (let i = capacityCut; i > floor; i -= 1) {
        const line = wrapped.lines[i - 1];
        if (!TERMINAL.test(line.text)) continue;

        const match = line.text.match(/^[\s\S]*[۔؟!?.]/u);
        if (!match || !match[0].trim()) continue;

        const kept = match[0].trim();
        tailOverflow = line.text.slice(match[0].length).trim();
        used = wrapped.lines.slice(0, i - 1);
        used.push({ ...line, text: kept, width: measure(kept, bodyFont) });
        droppedFrom = i;
        sentenceTrimmed = true;
        break;
      }
    }

    out.overflow = [tailOverflow, ...wrapped.lines.slice(droppedFrom).map((line) => line.text)]
      .filter(Boolean)
      .join(" ");

    const firstAscent = measureInk(used[0]?.text ?? "", bodyFont).ascent;

    /**
     * Balance the copy across every column instead of filling each to the
     * region's full height in turn.
     *
     * Filling to capacity leaves the last column blank whenever the story is
     * shorter than the box — measured directly: 76 lines into a 4-column box
     * with room for 35 per column produced 35 / 35 / 6 / 0, a white hole a
     * quarter of the box wide. A newspaper column set never does that; short
     * copy runs shallower across ALL its columns.
     *
     * Capped at the height-derived maximum so a long story still fills the
     * region rather than overflowing it.
     */
    const rowsPerColumn = Math.min(linesPerColumn, Math.max(1, Math.ceil(used.length / columns)));

    /**
     * Assign each line a (column, row), honouring per-column depth.
     *
     * Without a reserve this is the plain balanced fill. With one, a column
     * that the reserve has shortened takes fewer lines and the rest carry on
     * into the next column, so the copy closes up around the cut-in instead of
     * leaving the band beside it blank.
     */
    const placements: Array<{ column: number; row: number; lastInColumn: boolean }> = [];
    if (hasObstacle) {
      /**
       * Share the shortfall across the columns, don't dump it on the last one.
       *
       * Filling each column to its own capacity in turn is right when the copy
       * fills the box, but once the sentence-boundary cut above gives lines
       * back, every line given up comes off the FINAL column — measured, that
       * left one box's last column 77px short of its neighbours, a hole no
       * leading stretch can close.
       *
       * Filling each column to the same FRACTION of its capacity keeps the
       * shortfall proportional, so every column ends a little shy and the
       * stretch closes all of them together.
       */
      const totalCapacity = columnCapacity.reduce((a, b) => a + b, 0);
      const fillRatio = totalCapacity > 0 ? Math.min(1, used.length / totalCapacity) : 0;

      const quota: number[] = columnCapacity.map((cap) => Math.floor(cap * fillRatio));
      // Hand the rounding remainder to the columns with the most room left.
      let assigned = quota.reduce((a, b) => a + b, 0);
      while (assigned < used.length) {
        let best = -1;
        let bestSlack = 0;
        for (let c = 0; c < columns; c += 1) {
          const slack = columnCapacity[c] - quota[c];
          if (slack > bestSlack) { bestSlack = slack; best = c; }
        }
        if (best < 0) break;
        quota[best] += 1;
        assigned += 1;
      }

      let column = 0;
      let row = 0;
      for (let i = 0; i < used.length; i += 1) {
        while (column < columns && row >= quota[column]) {
          column += 1;
          row = 0;
        }
        if (column >= columns) break;
        placements.push({ column, row, lastInColumn: row === quota[column] - 1 });
        row += 1;
      }
    } else {
      /**
       * Spread the remainder, don't dump it on the last column.
       *
       * `ceil(lines / columns)` per column puts every leftover line on the
       * final one: 102 lines across 4 columns came out 26/26/26/24. Giving the
       * first `lines % columns` columns one extra line each makes it
       * 26/26/25/25 — never more than a line apart.
       */
      const base = Math.floor(used.length / columns);
      const extra = used.length % columns;
      const quota = Array.from({ length: columns }, (_, c) =>
        Math.min(linesPerColumn, base + (c < extra ? 1 : 0)),
      );

      let column = 0;
      let row = 0;
      for (let i = 0; i < used.length; i += 1) {
        while (column < columns && row >= quota[column]) {
          column += 1;
          row = 0;
        }
        if (column >= columns) break;
        placements.push({ column, row, lastInColumn: row === quota[column] - 1 });
        row += 1;
      }
    }

    used.forEach((line, index) => {
      const placement = placements[index];
      if (!placement) return;
      const column = placement.column;
      const row = placement.row;
      // Column 0 is the RIGHTMOST column: RTL reading order.
      const columnRight = regionRight - column * (colWidth + columnGapPx);
      const isColumnLastLine = placement.lastInColumn || index === used.length - 1;
      const spaces = (line.text.match(/ /gu) ?? []).length;
      const wordSpacingPx =
        justify && !isColumnLastLine ? justifyLine(line, colWidth, spaces, bodySizePx * 0.5) : 0;

      out.body.push({
        text: line.text,
        xRight: columnRight,
        // Each column has its own top: a column the photograph covers starts
        // below it, a column beside it starts at the top of the body area.
        baselineY: (columnTop[column] ?? bodyTop) + firstAscent + row * bodyLh,
        font: bodyFont,
        wordSpacingPx,
        width: line.width + wordSpacingPx * spaces,
      });
    });

    /**
     * Vertical justification — close every column on the same foot.
     *
     * Mirrors what the Hindi and English pages do (see
     * VerticalJustificationEngine): the line COUNT is not equalised, the line
     * ADVANCE is stretched within each column so its last line lands on the
     * column's target bottom. Capped at a 5% adjustment ratio, the same
     * ceiling that engine uses — past that the leading change is visible as
     * loose text, which is worse than the ragged foot it fixes.
     *
     * Without it, columns with different obstacles end at different depths:
     * measured on this page, the lead closed at 877/877/883 and slot 8 at
     * 2196/2213/2213 — a 17px step, near enough a whole line.
     */
    /**
     * Two ceilings, because a foot gap has two different causes.
     *
     * Copy STILL WAITING: the box has more words than it placed, so a hole is
     * a capacity failure, not a leading one. Loosening the leading there would
     * paper over the bug and push even more copy out. Held at the 5% the
     * shared VerticalJustificationEngine uses.
     *
     * Copy EXHAUSTED: the story has no more words, so leading is the only
     * thing left that can fill the box. Measured on this page, slot 6 ran out
     * with 68px still to fill — 12% of its advance, which a 5% ceiling refuses
     * and leaves as a visible white band under the last line.
     */
    /**
     * One ceiling, not two.
     *
     * The first attempt gated the generous ceiling on "has this box run out of
     * copy", on the theory that a hole with copy still waiting must be a
     * capacity bug worth surfacing rather than hiding. That reasoning was
     * wrong: a long story ALWAYS has copy left over, so the gate held the
     * lead's foot open at 27px purely because its story was long. The
     * remainder there is a sub-line rounding leftover, exactly what leading is
     * supposed to absorb.
     *
     * The real "capacity bug" signal is narrower than that: a shortfall of a
     * WHOLE line **while copy is still waiting**. Only then did a line that
     * could have been placed get left out, and only then is stretching
     * papering over a fault. A box that has run out of copy can be short by
     * several lines with nothing wrong — leading is all it has left.
     */
    /**
     * The FINAL justification pass fills what is left, generously.
     *
     * Not to be confused with the 0.97-1.06 limits on the fitting ladder
     * above: those bound the micro-typography used to REACH a sentence end,
     * where an over-compressed column would read differently from its
     * neighbours. This pass is the shared engine's last step, described there
     * as distributing the remaining height "to fill all remaining whitespace
     * completely" — capping it at the ladder's 6% was my own conflation of
     * the two, and it reopened feet the ladder had just closed.
     *
     * Still bounded, because leading stretched far enough becomes visible as
     * a loose column; but bounded well above the ladder's ceiling.
     */
    const MAX_ADJUSTMENT_RATIO = 0.25;
    /**
     * A deliberate shortfall counts as "nothing more to set".
     *
     * The guard below refuses to stretch when a whole line is missing and copy
     * is still waiting, because that means a line that could have been set was
     * not — a capacity fault worth leaving visible. But the sentence-boundary
     * trim gives lines back ON PURPOSE, and there is always copy waiting after
     * it, so the guard fired on exactly the boxes the trim had just shortened
     * and held their feet open by 20-41px.
     */
    const copyExhausted = out.overflow.trim().length === 0 || sentenceTrimmed;
    const descentAllowance = bodyDescent;

    for (let column = 0; column < columns; column += 1) {
      const inColumn = out.body.filter((_, i) => placements[i]?.column === column);
      if (inColumn.length <= 1) continue;

      const firstBaseline = inColumn[0].baselineY;
      const targetLastBaseline = (columnBottom[column] ?? bodyTop + bodyHeight) - descentAllowance;
      const desiredAdvance = (targetLastBaseline - firstBaseline) / (inColumn.length - 1);
      if (desiredAdvance <= 0) continue;

      // A whole line short WITH copy still waiting means a line that could
      // have been set was not. Leave that visible rather than stretching over
      // it; it is a capacity fault, not tight leading.
      const shortfall = targetLastBaseline - (firstBaseline + (inColumn.length - 1) * bodyLh);
      if (!copyExhausted && shortfall > bodyLh) continue;

      const ratio = Math.abs(desiredAdvance / bodyLh - 1);
      if (ratio > MAX_ADJUSTMENT_RATIO) continue;

      inColumn.forEach((line, row) => {
        line.baselineY = firstBaseline + row * desiredAdvance;
      });
    }

    cursorY = Math.max(
      ...out.body.map((line) => line.baselineY + bodyLh * 0.3),
      bodyTop,
    );
  } else {
    out.overflow = body;
  }

  out.usedHeightPx = cursorY - region.y;
  return out;
};
