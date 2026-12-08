import { urduFontString, urduLineHeightPx, wrapUrduText, type UrduLine, type UrduMeasure } from "./UrduTextShaper";

/**
 * Headline fitting for Nastaliq.
 *
 * Why this cannot reuse HeadlineBalancerEngine: that fitter reasons in font
 * metrics — size, line count, line height — which is sound for Devanagari and
 * Latin, where the painted ink stays comfortably inside the font's own box.
 * Nastaliq does not. Measured live in Chromium at 40px: the font box reports
 * ascent 76 / descent 24, while the ink of a real Urdu headline reaches
 * ascent 79.72. The ink is ~5% TALLER than the box the metrics promise.
 *
 * A metrics-only fitter therefore reports a clean fit and then the glyph tails
 * get clipped by the slot edge — no overset flag, no visible error, just
 * shaved descenders. That is the same failure shape as the kicker clipping
 * bug, and it is why every vertical decision here is taken on measured ink.
 */

/**
 * Ink extent of one run relative to its baseline and alignment point, in px.
 *
 * `ascent` / `descent` are vertical, both positive. `left` / `right` are
 * horizontal, measured from the alignment point — which for right-aligned RTL
 * text is the line's right edge. `right` should ideally be zero or negative
 * there, and in Nastaliq it is not: measured live, a real headline's ink
 * reached 12px PAST the edge the advance width claimed. That overhang is
 * invisible to the wrapper, which only knows advance widths.
 */
export type UrduInk = { ascent: number; descent: number; left: number; right: number };
export type UrduMeasureInk = (text: string, font: string) => UrduInk;

export type UrduHeadlineFitInput = {
  text: string;
  maxWidth: number;
  maxHeight: number;
  fontWeight?: number;
  minSizePx?: number;
  maxSizePx?: number;
  /** Multiplier on the face's own line box. 1 is the tightest legal setting. */
  lineHeightScale?: number;
  maxLines?: number;
  /** Refit a two-line headline on one line when its natural second line is shorter. */
  minSecondLineFill?: number;
  measure: UrduMeasure;
  measureInk: UrduMeasureInk;
};

export type UrduHeadlineFit = {
  fontSizePx: number;
  lines: UrduLine[];
  lineHeightPx: number;
  /**
   * Distance from the top of the slot down to the FIRST baseline, derived from
   * measured ink. Painting at this offset is what keeps tall Nastaliq
   * ascenders inside the slot.
   */
  firstBaselineOffsetPx: number;
  /** Measured ink height of the whole block, top of line 1 to bottom of line n. */
  inkHeightPx: number;
  /** Height the block occupies in layout. */
  heightPx: number;
  /**
   * How far the widest line's ink overhangs the line-start edge, in px.
   *
   * The renderer must inset its paint origin by this much, or Nastaliq's
   * initial forms bleed out of the slot on the right. Measured, not assumed:
   * three of ten live headlines overhung by 1-12px at the sizes the fitter
   * chose, while every one of them passed the advance-width check.
   */
  inkRightOverhangPx: number;
  /**
   * True when even the smallest permitted size does not fit. The text is still
   * returned complete and unclipped — the caller shrinks the slot, drops a
   * line, or accepts the overflow. Nothing here ever truncates a headline.
   */
  overset: boolean;
};

const DEFAULT_MIN = 12;
const DEFAULT_MAX = 72;

/**
 * Measured ink height of a wrapped block.
 *
 * Only the FIRST line's ascent and the LAST line's descent can escape the
 * block: interior lines are separated by the line height, which already
 * exceeds their ink. So the block's true extent is
 *
 *     inkAscent(line 1) + lineHeight * (n - 1) + inkDescent(line n)
 *
 * rather than `n * lineHeight`, which is what a metrics-only fitter uses and
 * which under-reports by the amount the ink overshoots the box.
 */
const measureBlockInk = (
  lines: UrduLine[],
  font: string,
  lineHeightPx: number,
  measureInk: UrduMeasureInk,
) => {
  if (lines.length === 0) {
    return { inkHeightPx: 0, firstAscent: 0, lastDescent: 0, rightOverhang: 0, maxInkWidth: 0 };
  }
  const firstAscent = measureInk(lines[0].text, font).ascent;
  const lastDescent = measureInk(lines[lines.length - 1].text, font).descent;

  // Horizontal ink has to be checked on EVERY line, not just the widest by
  // advance width: the line with the greatest overhang is not necessarily the
  // one with the greatest advance.
  let rightOverhang = 0;
  let maxInkWidth = 0;
  for (const line of lines) {
    const ink = measureInk(line.text, font);
    rightOverhang = Math.max(rightOverhang, ink.right);
    maxInkWidth = Math.max(maxInkWidth, ink.left + ink.right);
  }

  return {
    inkHeightPx: firstAscent + lineHeightPx * (lines.length - 1) + lastDescent,
    firstAscent,
    lastDescent,
    rightOverhang: Math.max(0, rightOverhang),
    maxInkWidth,
  };
};

/**
 * Largest size at which the headline fits the slot without clipping.
 *
 * Steps down in whole- and half-px increments rather than doing a binary
 * search: wrapping is not monotonic in font size (a slightly smaller size can
 * add a line when a long word suddenly fits differently), so a bisection can
 * settle on a size whose neighbours both fit better.
 */
export const fitUrduHeadline = ({
  text,
  maxWidth,
  maxHeight,
  fontWeight = 700,
  minSizePx = DEFAULT_MIN,
  maxSizePx = DEFAULT_MAX,
  lineHeightScale = 1,
  maxLines,
  minSecondLineFill,
  measure,
  measureInk,
}: UrduHeadlineFitInput): UrduHeadlineFit => {
  const attempt = (fontSizePx: number) => {
    const font = urduFontString("nastaliq", fontSizePx, fontWeight);
    const lineHeightPx = urduLineHeightPx("nastaliq", fontSizePx, lineHeightScale);
    const wrapped = wrapUrduText({
      text,
      role: "nastaliq",
      fontSizePx,
      maxWidth,
      fontWeight,
      measure,
    });
    const { inkHeightPx, firstAscent, rightOverhang, maxInkWidth } = measureBlockInk(
      wrapped.lines,
      font,
      lineHeightPx,
      measureInk,
    );
    return {
      fontSizePx,
      lines: wrapped.lines,
      lineHeightPx,
      firstBaselineOffsetPx: firstAscent,
      inkHeightPx,
      heightPx: inkHeightPx,
      inkRightOverhangPx: rightOverhang,
      fits:
        inkHeightPx <= maxHeight &&
        (!maxLines || wrapped.lines.length <= maxLines) &&
        wrapped.lines.every((line) => line.width <= maxWidth + 0.001) &&
        // The painted ink, not just the advance width, has to fit the measure.
        maxInkWidth <= maxWidth + 0.001,
    };
  };

  if (!text.trim() || maxWidth <= 0 || maxHeight <= 0) {
    return {
      fontSizePx: minSizePx,
      lines: [],
      lineHeightPx: urduLineHeightPx("nastaliq", minSizePx, lineHeightScale),
      firstBaselineOffsetPx: 0,
      inkHeightPx: 0,
      heightPx: 0,
      inkRightOverhangPx: 0,
      overset: false,
    };
  }

  const steps: number[] = [];
  for (let size = maxSizePx; size >= minSizePx; size -= 1) steps.push(size);
  for (let size = maxSizePx - 0.5; size >= minSizePx; size -= 1) steps.push(size);
  steps.sort((a, b) => b - a);

  for (const size of steps) {
    const candidate = attempt(size);
    if (candidate.fits) {
      if (
        minSecondLineFill !== undefined && candidate.lines.length === 2 &&
        candidate.lines[1].width < maxWidth * minSecondLineFill
      ) {
        // A short second line is an editorial single-line headline. Allow a
        // smaller size than the tier floor without compressing Nastaliq joins.
        return fitUrduHeadline({
          text, maxWidth, maxHeight, fontWeight, lineHeightScale,
          minSizePx: Math.min(minSizePx, size / 3), maxSizePx: size,
          maxLines: 1, measure, measureInk,
        });
      }
      const { fits, ...rest } = candidate;
      void fits;
      return { ...rest, overset: false };
    }
  }

  // Nothing fits. Return the smallest permitted size with the headline INTACT
  // and the overset flag raised. Truncating an Urdu headline is never correct:
  // Urdu is not hyphenated, so a cut lands mid-word and changes the letterforms
  // on both sides of the cut.
  const floor = attempt(minSizePx);
  const { fits, ...rest } = floor;
  void fits;
  return { ...rest, overset: true };
};

/**
 * A DOM-canvas ink measurer. Browser only.
 *
 * `actualBoundingBoxAscent/Descent` is the measured ink of this specific
 * string, which is the whole point — `fontBoundingBox*` would hand back the
 * same under-reporting the font metrics already give.
 */
export const createUrduInkMeasure = (): UrduMeasureInk => {
  if (typeof document === "undefined") {
    throw new Error("Urdu ink measurement is unavailable in this runtime.");
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Urdu ink measurement is unavailable in this runtime.");
  }
  context.direction = "rtl";

  const memo = new Map<string, UrduInk>();

  return (text, font) => {
    const key = `${font}\u0000${text}`;
    const hit = memo.get(key);
    if (hit) return hit;

    context.font = font;
    const m = context.measureText(text);
    const ink: UrduInk = {
      ascent: m.actualBoundingBoxAscent ?? 0,
      descent: m.actualBoundingBoxDescent ?? 0,
      left: m.actualBoundingBoxLeft ?? 0,
      right: m.actualBoundingBoxRight ?? 0,
    };
    if (memo.size >= 20000) memo.clear();
    memo.set(key, ink);
    return ink;
  };
};
