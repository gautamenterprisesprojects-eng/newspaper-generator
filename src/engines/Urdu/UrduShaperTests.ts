import { readFileSync } from "fs";
import { join } from "path";
import { URDU_FONT_METRICS } from "./UrduFonts";
import {
  splitUrduWords,
  urduFontString,
  urduLineHeightPx,
  wrapUrduText,
  type UrduMeasure,
} from "./UrduTextShaper";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

const RECORD = JSON.parse(
  readFileSync(join(process.cwd(), "src/engines/Urdu/__fixtures__urduRecord.json"), "utf8"),
);
const BODY: string = RECORD.ui_urdu.long_500;
const HEADLINE: string = RECORD.ui_urdu.title;

/**
 * A stand-in measurer for the node test runner, which has no canvas.
 *
 * Proportional-per-character rather than monospace, so the wrapping logic is
 * exercised against uneven widths the way it will be in a browser. This is
 * sound ONLY because advance widths were verified to be exactly additive
 * across spaces in the real browser, for both faces: measuring 8 words of live
 * Naskh gave 356.900px whole against 356.900px summed, and 6 words of live
 * Nastaliq gave 472.320px against 472.320px — 0.000px error in both. If that
 * ever stops holding, this test file is measuring something the renderer does
 * not do, and scratch/urdu-shaper-probe.mjs is what re-checks it.
 */
const fakeMeasure: UrduMeasure = (text, font) => {
  const size = Number((font.match(/([\d.]+)px/) || [])[1]) || 10;
  let units = 0;
  for (const ch of text) {
    if (ch === " ") units += 0.28;
    else if (/[ً-ْٰ‌‍]/u.test(ch)) units += 0;
    else if (/[اءآأإى]/u.test(ch)) units += 0.32;
    else units += 0.55;
  }
  return units * size;
};

// --- font string + line height ---
assert(
  urduFontString("nastaliq", 34, 700).startsWith("700 34px"),
  "font strings carry weight and size in canvas order",
);
assert(
  urduFontString("naskh", 9.5).includes("Cliff Noto Naskh Arabic"),
  "font strings name the Urdu family",
);
assert(
  urduLineHeightPx("nastaliq", 34) === 34 * URDU_FONT_METRICS.nastaliq.lineBoxRatio,
  "nastaliq line height follows its own 2.50x line box",
);
// Verified live in Chromium: 34px Nastaliq wrapped at 85.00px per line.
assert(urduLineHeightPx("nastaliq", 34) === 85, "34px nastaliq is 85px per line");
assert(
  urduLineHeightPx("nastaliq", 20) > urduLineHeightPx("naskh", 20) * 1.4,
  "a nastaliq line is far taller than a naskh line at the same size; headline slots must budget for it",
);

// --- word splitting ---
const words = splitUrduWords(BODY);
assert(words.length > 100, "real body copy splits into many words");
assert(!words.some((w) => w.includes(" ")), "no word contains a space");
assert(!words.some((w) => w === ""), "no empty words");
// The zero-width non-joiner sits INSIDE a word; breaking there would change
// the letterforms on both sides.
assert(
  splitUrduWords("میں‌سے").length === 1,
  "a ZWNJ is not a word break",
);
assert(splitUrduWords("a b").length === 2, "a non-breaking space still separates words");

// --- wrapping body copy ---
const COL = 150;
const body = wrapUrduText({ text: BODY, role: "naskh", fontSizePx: 9.5, maxWidth: COL, measure: fakeMeasure });
assert(body.lines.length > 20, "real body copy wraps to many lines");
assert(body.lines.every((line) => line.width <= COL + 0.001), "no line may exceed the column measure");
assert(body.overflow === "", "with no maxLines nothing overflows");
assert(
  Math.abs(body.heightPx - body.lines.length * body.lineHeightPx) < 0.001,
  "height is lines times line height",
);
assert(body.lines.every((line) => line.text.trim() === line.text), "lines carry no edge whitespace");

// Every word survives the wrap — nothing is silently dropped.
const wrappedWords = body.lines.flatMap((line) => line.text.split(" ")).filter(Boolean);
assert(
  wrappedWords.length === words.length,
  `every word must survive wrapping (${wrappedWords.length} vs ${words.length})`,
);
assert(wrappedWords.join(" ") === words.join(" "), "word order is preserved exactly");

// --- headlines ---
const head = wrapUrduText({
  text: HEADLINE, role: "nastaliq", fontSizePx: 34, maxWidth: 560, fontWeight: 700, measure: fakeMeasure,
});
assert(head.lines.length >= 2, "a real headline takes more than one line at this measure");
assert(head.lines.every((line) => line.width <= 560.001), "headline lines stay inside the measure");

// --- maxLines / overflow contract ---
const capped = wrapUrduText({
  text: BODY, role: "naskh", fontSizePx: 9.5, maxWidth: COL, measure: fakeMeasure, maxLines: 10,
});
assert(capped.lines.length === 10, "maxLines is respected exactly");
assert(capped.overflow.length > 0, "text beyond maxLines is returned, never discarded silently");
assert(
  capped.lines.flatMap((l) => l.text.split(" ")).filter(Boolean).length +
    capped.overflow.split(/\s+/u).filter(Boolean).length ===
    words.length,
  "kept lines plus overflow account for every word",
);

// --- degenerate inputs ---
assert(wrapUrduText({ text: "", role: "naskh", fontSizePx: 10, maxWidth: 100, measure: fakeMeasure }).lines.length === 0, "empty text wraps to nothing");
assert(wrapUrduText({ text: "   ", role: "naskh", fontSizePx: 10, maxWidth: 100, measure: fakeMeasure }).lines.length === 0, "whitespace wraps to nothing");
assert(wrapUrduText({ text: BODY, role: "naskh", fontSizePx: 10, maxWidth: 0, measure: fakeMeasure }).lines.length === 0, "a zero measure wraps to nothing rather than looping");

// A single word wider than the whole measure must terminate and be flagged,
// not loop forever. Urdu is never hyphenated, so a cut is the honest outcome.
const LONG_WORD = "انفارمیشنکمیشنریکارڈ";
const tiny = wrapUrduText({ text: LONG_WORD, role: "naskh", fontSizePx: 20, maxWidth: 30, measure: fakeMeasure });
assert(tiny.lines.length > 1, "an over-wide word is broken across lines rather than overflowing");
assert(tiny.lines.some((line) => line.overlong), "the forced break is reported as overlong");
assert(
  tiny.lines.map((l) => l.text).join("") === LONG_WORD,
  "breaking a long word loses no characters",
);

// Urdu punctuation must never begin a line.
const PUNCT = `${"بارش ".repeat(20)}۔`;
const punct = wrapUrduText({ text: PUNCT, role: "naskh", fontSizePx: 12, maxWidth: 80, measure: fakeMeasure });
assert(
  !punct.lines.some((line) => /^[۔،؟]/u.test(line.text)),
  "no line may start with Urdu terminal punctuation",
);

console.log("Urdu shaper tests passed");
