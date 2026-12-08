import { readFileSync } from "fs";
import { join } from "path";
import { fitUrduHeadline, type UrduMeasureInk } from "./UrduHeadlineFitter";
import { urduLineHeightPx, type UrduMeasure } from "./UrduTextShaper";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

const HEADLINES: string[] = JSON.parse(
  readFileSync(join(process.cwd(), "src/engines/Urdu/__fixtures__urduHeadlines.json"), "utf8"),
);

const measure: UrduMeasure = (text, font) => {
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

/**
 * Ink measurer calibrated to live Chromium readings for Nastaliq.
 *
 * At 40px the real face gave ink ascent 79.72 against a font-box ascent of 76
 * — ink 1.05x the metric promise, which is the whole reason this fitter
 * exists. Horizontal overhang past the alignment point was measured between
 * 0 and 13.8px across ten live headlines at the sizes the fitter chose.
 */
const NASTALIQ_INK_ASCENT_RATIO = 79.72 / 40;
const NASTALIQ_INK_DESCENT_RATIO = 18 / 40;

const measureInk: UrduMeasureInk = (text, font) => {
  const size = Number((font.match(/([\d.]+)px/) || [])[1]) || 10;
  const width = measure(text, font);
  return {
    ascent: size * NASTALIQ_INK_ASCENT_RATIO,
    descent: size * NASTALIQ_INK_DESCENT_RATIO,
    // A right overhang proportional to size, as the live face shows.
    right: size * 0.2,
    left: width - size * 0.2,
  };
};

const SLOT_W = 520;
const SLOT_H = 150;
const fitOpts = { maxWidth: SLOT_W, maxHeight: SLOT_H, minSizePx: 14, maxSizePx: 60, measure, measureInk };

// --- the core contract: measured ink never exceeds the slot ---
for (const text of HEADLINES) {
  const fit = fitUrduHeadline({ text, ...fitOpts });
  assert(fit.lines.length > 0, "a real headline produces lines");
  assert(
    fit.inkHeightPx <= SLOT_H + 0.001 || fit.overset,
    `ink height must fit the slot or be flagged overset (${text.slice(0, 30)})`,
  );
  assert(
    fit.lines.every((line) => line.width <= SLOT_W + 0.001),
    "every line stays inside the measure",
  );
  assert(fit.inkRightOverhangPx >= 0, "the overhang the renderer must inset by is never negative");
  assert(
    fit.firstBaselineOffsetPx >= fit.fontSizePx,
    "the first baseline sits at least a full em down, so tall ascenders stay in the slot",
  );

  // No word may be lost, at any size, ever.
  const words = text.split(/\s+/u).filter(Boolean);
  const out = fit.lines.flatMap((l) => l.text.split(" ")).filter(Boolean);
  assert(out.join(" ") === words.join(" "), "fitting must never drop or reorder a word");
}

// --- ink height beats the metrics-only estimate, which is the point ---
const sample = HEADLINES[1] ?? HEADLINES[0];
const fitted = fitUrduHeadline({ text: sample, ...fitOpts });
const metricsOnlyEstimate = fitted.lines.length * fitted.lineHeightPx;
assert(
  fitted.inkHeightPx > metricsOnlyEstimate - fitted.lineHeightPx,
  "the ink estimate must not silently collapse to the metrics estimate",
);
assert(
  fitted.firstBaselineOffsetPx !== fitted.lineHeightPx,
  "the first baseline is derived from ink, not from one line height down",
);

// --- a headline that cannot fit is returned INTACT and flagged ---
const IMPOSSIBLE = HEADLINES.join(" ");
const overset = fitUrduHeadline({ text: IMPOSSIBLE, ...fitOpts, maxHeight: 40 });
assert(overset.overset, "an unfittable headline raises overset");
assert(overset.fontSizePx === 14, "overset falls back to the minimum permitted size");
assert(
  overset.lines.flatMap((l) => l.text.split(" ")).filter(Boolean).join(" ") ===
    IMPOSSIBLE.split(/\s+/u).filter(Boolean).join(" "),
  "an overset headline keeps every word; Urdu is never hyphenated so truncation is always wrong",
);

// --- a short headline grows, a long one shrinks ---
const short = fitUrduHeadline({ text: "بارش", ...fitOpts });
const long = fitUrduHeadline({ text: HEADLINES[0], ...fitOpts });
assert(short.fontSizePx > long.fontSizePx, "a short headline is set larger than a long one");
assert(short.fontSizePx <= 60, "the fitter respects the maximum size");
assert(long.fontSizePx >= 14, "the fitter respects the minimum size");

// --- maxLines ---
const capped = fitUrduHeadline({ text: HEADLINES[0], ...fitOpts, maxLines: 1 });
assert(capped.lines.length <= 1 || capped.overset, "maxLines is honoured or overset is raised");

// --- degenerate input ---
const empty = fitUrduHeadline({ text: "", ...fitOpts });
assert(empty.lines.length === 0 && !empty.overset, "empty text fits trivially");
assert(
  fitUrduHeadline({ text: HEADLINES[0], ...fitOpts, maxHeight: 0 }).lines.length === 0,
  "a zero-height slot yields nothing rather than looping",
);

// --- line height follows the Nastaliq line box ---
assert(
  Math.abs(fitted.lineHeightPx - urduLineHeightPx("nastaliq", fitted.fontSizePx)) < 0.001,
  "line height comes from the face's own 2.50x line box",
);

// Check the strict 75% boundary before justification, including a tier minimum
// that would otherwise prevent the complete headline fitting on one line.
for (const tailWidth of [74.9, 75, 75.1]) {
  const testMeasure: UrduMeasure = (text, font) => {
    const size = Number(font.match(/([\d.]+)px/)![1]);
    return text.split(" ").reduce((width, word, i) =>
      width + (word === "first" ? 100 : word ? tailWidth : 0) + (i ? 5 : 0), 0) * size / 20;
  };
  const testInk: UrduMeasureInk = (text, font) => ({
    ascent: 30, descent: 8, left: testMeasure(text, font), right: 0,
  });
  const options = {
    text: "first tail", maxWidth: 100, maxHeight: 200,
    minSizePx: 18, maxSizePx: 20, maxLines: 2,
    measure: testMeasure, measureInk: testInk,
  };
  const unchanged = fitUrduHeadline(options);
  const inside = fitUrduHeadline({ ...options, minSecondLineFill: 0.75 });
  assert(unchanged.lines.length === 2, "the default front-page behavior stays two lines");
  assert(inside.lines.length === (tailWidth < 75 ? 1 : 2), "only a second line strictly below 75% collapses");
  assert(!inside.overset && inside.lines.every(line => line.width <= 100), "the complete headline fits");
  assert(inside.lines.map(line => line.text).join(" ") === options.text, "single-line refitting preserves all words");
  if (tailWidth < 75) assert(inside.fontSizePx < options.minSizePx, "the inside rule can reduce below the tier minimum");
  else assert(inside.fontSizePx === unchanged.fontSizePx, "a sufficiently full second line retains its font size");
}

console.log("Urdu headline fitter tests passed");
