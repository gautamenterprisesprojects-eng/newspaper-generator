import { URDU_FONT_METRICS, URDU_FONT_STACKS, type UrduFontRole } from "./UrduFonts";

/**
 * RTL line breaking and measurement for the cliffdemo1 Urdu pipeline.
 *
 * Deliberately NOT built on TypographyEngine/TextMeasure: that provider throws
 * when there is no DOM canvas, memoises on width alone, and primes itself by
 * painting "मानसून Aa". Urdu needs an injectable measurer so the breaking logic
 * can be tested outside a browser, and needs the vertical metrics that provider
 * is typed not to return.
 *
 * What this does NOT do, on purpose: shaping and bidi. Arabic joining,
 * contextual forms and visual reordering are the browser text engine's job.
 * Canvas `measureText` reports the shaped width and `fillText` with
 * `ctx.direction = "rtl"` paints the correctly ordered, correctly joined run.
 * Hand-rolling either would be slower, wronger, and would disagree with what
 * actually gets painted.
 */

/** Measures the advance width of one run at one font. */
export type UrduMeasure = (text: string, font: string) => number;

export type UrduLine = {
  text: string;
  width: number;
  /** True when the line was forced to break inside a word (no space fitted). */
  overlong: boolean;
};

export type UrduWrapInput = {
  text: string;
  role: UrduFontRole;
  fontSizePx: number;
  /** Column measure in px. */
  maxWidth: number;
  fontWeight?: number;
  measure: UrduMeasure;
  /** Hard cap; the caller decides what to do with the remainder. */
  maxLines?: number;
};

export type UrduWrapResult = {
  lines: UrduLine[];
  /** Text that did not fit within maxLines. Empty when everything fitted. */
  overflow: string;
  lineHeightPx: number;
  /** Total painted height: lines * lineHeight. */
  heightPx: number;
};

export const urduFontString = (role: UrduFontRole, fontSizePx: number, fontWeight = 400) =>
  `${fontWeight} ${fontSizePx}px ${URDU_FONT_STACKS[role]}`;

/**
 * Line height in px for a role.
 *
 * Nastaliq's design line box is 2.50x its em against Naskh's 1.70x, so a slot
 * sized from Hindi metrics has roughly half the room a Nastaliq line needs.
 * `extra` is a multiplier on top, for slots that want air rather than the
 * tightest legal setting.
 */
export const urduLineHeightPx = (role: UrduFontRole, fontSizePx: number, extra = 1) =>
  fontSizePx * URDU_FONT_METRICS[role].lineBoxRatio * extra;

/**
 * Urdu words are space-separated, so breaking is far simpler than Devanagari:
 * no matra rules, no conjunct handling. The one Urdu-specific piece is the
 * zero-width non-joiner (U+200C), which sits INSIDE a word and must never be
 * treated as a break opportunity — breaking there would change the letterforms
 * on both sides of the break.
 */
const WORD_SPLIT = /[ \t ]+/u;

/** Characters that may not begin a line. Urdu punctuation trails its clause. */
const NO_LINE_START = /^[۔،؛؟!?.,:;)\]}»]/u;

export const splitUrduWords = (text: string): string[] =>
  text
    .replace(/\r/g, "")
    .split(/\n+/u)
    .flatMap((paragraph) => paragraph.split(WORD_SPLIT))
    .filter(Boolean);

/**
 * Break one long word that cannot fit the measure on its own.
 *
 * Urdu is never hyphenated, so there is no correct place to split a word — the
 * only honest options are to overflow or to cut. This cuts at the widest prefix
 * that fits and reports `overlong`, so the caller can choose to shrink the type
 * instead. It cuts on whole code points, never inside a joining sequence that
 * a combining mark belongs to.
 */
const breakLongWord = (
  word: string,
  font: string,
  maxWidth: number,
  measure: UrduMeasure,
): { head: string; tail: string } => {
  const chars = [...word];
  let fitted = "";
  for (let i = 0; i < chars.length; i += 1) {
    const next = fitted + chars[i];
    // Never strand a combining mark at the start of the next line.
    if (/[ً-ْٰۖ-ۭ‌‍]/u.test(chars[i]) === false && measure(next, font) > maxWidth) {
      if (!fitted) {
        // Even one character overflows. Emit it anyway rather than loop forever.
        return { head: chars[0], tail: chars.slice(1).join("") };
      }
      return { head: fitted, tail: chars.slice(i).join("") };
    }
    fitted = next;
  }
  return { head: word, tail: "" };
};

/**
 * Wrap Urdu text to a column measure.
 *
 * Widths are accumulated word by word rather than by re-measuring the whole
 * candidate line each time. That is only sound because a space breaks Arabic
 * joining, so a word's shaped width does not depend on its neighbours — which
 * is verified directly in UrduShaperTests against the live browser measurer,
 * not assumed.
 */
export const wrapUrduText = ({
  text,
  role,
  fontSizePx,
  maxWidth,
  fontWeight = 400,
  measure,
  maxLines,
}: UrduWrapInput): UrduWrapResult => {
  const font = urduFontString(role, fontSizePx, fontWeight);
  const lineHeightPx = urduLineHeightPx(role, fontSizePx);

  const emptyResult = (): UrduWrapResult => ({ lines: [], overflow: "", lineHeightPx, heightPx: 0 });
  if (!text.trim() || maxWidth <= 0) return emptyResult();

  const spaceWidth = measure(" ", font);
  const words = splitUrduWords(text);
  const lines: UrduLine[] = [];

  let current: string[] = [];
  let currentWidth = 0;
  let overlong = false;

  const flush = () => {
    if (current.length === 0) return;
    lines.push({ text: current.join(" "), width: currentWidth, overlong });
    current = [];
    currentWidth = 0;
    overlong = false;
  };

  for (let i = 0; i < words.length; i += 1) {
    let word = words[i];
    let wordWidth = measure(word, font);

    // A word wider than the whole measure can never fit on any line.
    while (wordWidth > maxWidth) {
      flush();
      const { head, tail } = breakLongWord(word, font, maxWidth, measure);
      lines.push({ text: head, width: measure(head, font), overlong: true });
      if (!tail) {
        word = "";
        wordWidth = 0;
        break;
      }
      word = tail;
      wordWidth = measure(word, font);
    }
    if (!word) continue;

    const withGap = current.length === 0 ? wordWidth : currentWidth + spaceWidth + wordWidth;

    if (withGap <= maxWidth || current.length === 0) {
      current.push(word);
      currentWidth = withGap;
      continue;
    }

    // Urdu punctuation must not start a line; pull it back onto the previous
    // one even though that line is already at its measure.
    if (NO_LINE_START.test(word) && current.length > 0) {
      current.push(word);
      currentWidth = withGap;
      flush();
      continue;
    }

    flush();
    current.push(word);
    currentWidth = wordWidth;
  }
  flush();

  if (maxLines && lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const dropped = lines.slice(maxLines).map((line) => line.text).join(" ");
    return {
      lines: kept,
      overflow: dropped,
      lineHeightPx,
      heightPx: kept.length * lineHeightPx,
    };
  }

  return { lines, overflow: "", lineHeightPx, heightPx: lines.length * lineHeightPx };
};

/**
 * A DOM-canvas measurer. Browser only.
 *
 * `ctx.direction` is set to "rtl" to match how the text is painted, though it
 * was verified not to change the measured advance width: the probe string came
 * back at 499.24px under both directions. It is set anyway so measurement and
 * painting cannot drift apart if that ever stops being true.
 *
 * Must be a document canvas, not OffscreenCanvas — Chromium's offscreen 2D
 * context often ignores CSS @font-face and would measure the fallback face.
 */
export const createUrduMeasure = (): UrduMeasure => {
  if (typeof document === "undefined") {
    throw new Error("Urdu canvas measurement is unavailable in this runtime.");
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Urdu canvas measurement is unavailable in this runtime.");
  }
  context.direction = "rtl";

  const memo = new Map<string, number>();
  const MAX = 20000;

  return (text, font) => {
    const key = `${font}\u0000${text}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;

    context.font = font;
    const width = context.measureText(text).width;
    if (memo.size >= MAX) memo.clear();
    memo.set(key, width);
    return width;
  };
};
