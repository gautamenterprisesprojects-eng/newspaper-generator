import {
  URDU_FONT_FAMILIES,
  URDU_FONT_METRICS,
  URDU_FONT_SOURCES,
  URDU_PROBE_TEXT,
  isUrduFaceLoaded,
  urduMinLineHeight,
} from "./UrduFonts";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

assert(URDU_FONT_FAMILIES.nastaliq === "Cliff Noto Nastaliq Urdu", "nastaliq family name must match globals.css");
assert(URDU_FONT_FAMILIES.naskh === "Cliff Noto Naskh Arabic", "naskh family name must match globals.css");
assert(URDU_FONT_SOURCES.nastaliq.startsWith("/fonts/urdu/"), "urdu faces live under /fonts/urdu/");
assert(URDU_FONT_SOURCES.naskh.startsWith("/fonts/urdu/"), "urdu faces live under /fonts/urdu/");

// Measured from the shipped TTFs, and confirmed independently by Chromium's
// fontBoundingBox at 40px (Nastaliq 76+24=100 -> 2.50, Naskh 43+25=68 -> 1.70).
assert(URDU_FONT_METRICS.nastaliq.lineBoxRatio === 2.5, "nastaliq line box is 2.50x em");
assert(Math.abs(URDU_FONT_METRICS.naskh.lineBoxRatio - 1.703) < 0.001, "naskh line box is 1.703x em");
assert(
  URDU_FONT_METRICS.nastaliq.lineBoxRatio > URDU_FONT_METRICS.naskh.lineBoxRatio * 1.4,
  "nastaliq must stay recorded as dramatically taller than naskh; this ratio drives headline slot geometry",
);
assert(urduMinLineHeight("nastaliq") > 2.5, "nastaliq min line height clears its own line box");
assert(urduMinLineHeight("naskh") > 1.7, "naskh min line height clears its own line box");
assert(/[؀-ۿ]/.test(URDU_PROBE_TEXT), "probe text must be Arabic-script");

// --- liveness helper, against the real measurements taken in Chromium ---
const CHROMIUM_INK_AT_40 = { nastaliq: 100, naskh: 68, serif: 45 };
const realMeasure = (_t: string, font: string) => {
  if (font.includes("Nastaliq")) return CHROMIUM_INK_AT_40.nastaliq;
  if (font.includes("Naskh")) return CHROMIUM_INK_AT_40.naskh;
  return CHROMIUM_INK_AT_40.serif;
};
assert(isUrduFaceLoaded(realMeasure, "nastaliq"), "live nastaliq metrics must read as loaded");
assert(isUrduFaceLoaded(realMeasure, "naskh"), "live naskh metrics must read as loaded");

// The failure this helper exists to catch: the face is missing and everything
// silently resolves to the generic serif.
const fallbackMeasure = () => CHROMIUM_INK_AT_40.serif;
assert(!isUrduFaceLoaded(fallbackMeasure, "nastaliq"), "a silent fallback must NOT read as loaded");
assert(!isUrduFaceLoaded(fallbackMeasure, "naskh"), "a silent fallback must NOT read as loaded");
assert(!isUrduFaceLoaded(() => 0, "nastaliq"), "an unmeasurable face is not loaded");

console.log("Urdu font tests passed");
