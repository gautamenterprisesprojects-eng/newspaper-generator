/**
 * Urdu font table for cliffdemo1 — deliberately separate from
 * NEWSPAPER_FONT_DEFINITIONS in FontManagerEngine.
 *
 * Not merged into the Devanagari registry for two reasons:
 *   1. FontManagerEngine blocks composition outright when the required
 *      Devanagari faces are not painting. Urdu must not inherit that gate, and
 *      that gate must not be widened to know about Urdu.
 *   2. Anything in the shared table is reachable by every publisher. Anything
 *      here is reachable only from src/engines/Urdu/*.
 *
 * The @font-face declarations live at the end of the font block in
 * src/app/globals.css, next to the Tinos precedent.
 */

export const URDU_FONT_FAMILIES = {
  /** Headlines, kickers, masthead furniture. */
  nastaliq: "Cliff Noto Nastaliq Urdu",
  /** Body copy, captions, bylines, standfirsts. */
  naskh: "Cliff Noto Naskh Arabic",
} as const;

export const URDU_FONT_STACKS = {
  nastaliq: `"${URDU_FONT_FAMILIES.nastaliq}", "Noto Nastaliq Urdu", serif`,
  naskh: `"${URDU_FONT_FAMILIES.naskh}", "Noto Naskh Arabic", serif`,
} as const;

export type UrduFontRole = keyof typeof URDU_FONT_FAMILIES;

/**
 * Measured from the shipped files with fontkit, not copied from a spec sheet.
 *
 *   lineBoxRatio = (ascent - descent) / unitsPerEm
 *
 * Nastaliq's 2.50 is the single most consequential number in the Urdu
 * pipeline. A Devanagari or Latin face sits near 1.2-1.4, so a headline slot
 * sized for Hindi has roughly HALF the vertical room a Nastaliq headline of
 * the same px size needs, and the overflow lands as clipped glyph tails rather
 * than as an obvious overset. Urdu headline geometry is derived from these
 * ratios; it is never inherited from the Hindi slot heights.
 */
export const URDU_FONT_METRICS = {
  nastaliq: {
    unitsPerEm: 1000,
    ascent: 1904,
    descent: -596,
    lineBoxRatio: 2.5,
    weightAxis: [400, 700] as const,
  },
  naskh: {
    unitsPerEm: 1000,
    ascent: 1069,
    descent: -634,
    lineBoxRatio: 1.703,
    weightAxis: [400, 700] as const,
  },
} as const;

export const URDU_FONT_SOURCES = {
  nastaliq: "/fonts/urdu/NotoNastaliqUrdu-Variable.ttf",
  naskh: "/fonts/urdu/NotoNaskhArabic-Variable.ttf",
} as const;

/**
 * Minimum line height that will not clip, as a multiple of font size.
 *
 * A small cushion over the raw ratio: the ratio covers the design line box,
 * while real Nastaliq strings stack kashida and dot marks that can reach a
 * touch past it.
 */
export const urduMinLineHeight = (role: UrduFontRole) =>
  Number((URDU_FONT_METRICS[role].lineBoxRatio * 1.02).toFixed(3));

/**
 * A short Urdu string whose correct rendering is unmistakable. Used by the
 * font probe: if the shaping engine or the face is wrong, this measures
 * noticeably narrower (unjoined letterforms) than when it is right.
 */
export const URDU_PROBE_TEXT = "سنٹرل انفارمیشن کمیشن کی ہدایت";


/**
 * True when the Urdu face is actually painting rather than silently falling back.
 *
 * Keyed on the VERTICAL ink box, not on width. Measured live in Chromium: the
 * probe string's advance width came out at 438.60 in Nastaliq against 438.34
 * in plain `serif` and 439.94 in the Devanagari stack — a 0.06% spread that
 * would pass any width-based liveness check while proving nothing at all. The
 * vertical metrics separate cleanly in that same measurement: ink ascent 79.72
 * for Nastaliq against 33 for both controls.
 *
 * Browsers substitute a missing family silently, and for Urdu the substitute
 * still draws readable Arabic script — so the screenshot looks right while
 * every measurement behind it is wrong.
 */
export const isUrduFaceLoaded = (
  measureInkHeight: (text: string, font: string) => number,
  role: UrduFontRole,
  fontSizePx = 40,
) => {
  const subject = measureInkHeight(URDU_PROBE_TEXT, `${fontSizePx}px ${URDU_FONT_STACKS[role]}`);
  const control = measureInkHeight(URDU_PROBE_TEXT, `${fontSizePx}px serif`);
  if (!subject || !control) return false;
  const expected = URDU_FONT_METRICS[role].lineBoxRatio * fontSizePx;
  return (
    Math.abs(subject - expected) / expected < 0.3 &&
    Math.abs(subject - control) / control > 0.1
  );
};
