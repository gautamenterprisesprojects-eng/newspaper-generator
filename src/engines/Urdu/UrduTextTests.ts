import { ensureEndsWithFullStop, trimToNearestFullStop } from "@/lib/newswire";
import {
  isUrduText,
  urduEnsureEndsWithFullStop,
  urduStripPhotoCaption,
  urduTrimToNearestFullStop,
} from "./UrduText";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

// Real copy from api.gautamenterprises.org?language=urdu, National, 2026-09-22.
const LIVE =
  "نئی دہلی۔ سنٹرل انفارمیشن کمیشن نے وزارت کھیل کو ایک اہم ہدایت جاری کرتے ہوئے پیرا ایتھلیٹ سرجیت کمار کو ان کے زیر التواء نقد انعامات سے متعلق ریکارڈ کا معائنہ کرنے کی اجازت دینے کو کہا ہے۔";

assert(isUrduText(LIVE), "live feed copy must read as Urdu");
assert(!isUrduText("प्रदेश में मानसून की दस्तक"), "Hindi copy must not read as Urdu");
assert(!isUrduText("Monsoon arrives across the state"), "English copy must not read as Urdu");
assert(!isUrduText(""), "empty text is not Urdu");

// --- the two bugs these helpers exist to avoid ---

// 1. The shared helper appends a Devanagari danda to Urdu prose, because
//    detectScript counts 0 Devanagari vs 0 Latin and returns "devanagari" on
//    the tie. This assertion documents the shared behaviour rather than
//    changing it — src/lib/newswire.ts is deliberately untouched.
assert(
  ensureEndsWithFullStop(LIVE).includes("।"),
  "shared helper is expected to mis-handle Urdu (danda appended); if this ever stops being true the Urdu helpers can be revisited",
);
assert(
  !urduEnsureEndsWithFullStop(LIVE).includes("।"),
  "the Urdu helper must never put a danda on Urdu copy",
);
assert(
  urduEnsureEndsWithFullStop(LIVE) === LIVE,
  "copy already ending in the Urdu full stop is returned unchanged",
);
assert(
  urduEnsureEndsWithFullStop("نئی دہلی میں بارش").endsWith("۔"),
  "unterminated Urdu copy gets the Urdu full stop",
);

// 2. The shared trimmer finds no sentence boundary in Urdu and cuts blind.
const WORDS = 12;
const urduTrimmed = urduTrimToNearestFullStop(LIVE, WORDS);
assert(urduTrimmed.endsWith("۔"), "Urdu trim lands on an Urdu sentence boundary");
assert(
  !trimToNearestFullStop(LIVE, WORDS).endsWith("۔"),
  "shared trim is expected NOT to land on an Urdu boundary",
);

// Short copy is returned whole, not padded or cut.
const SHORT = "بارش جاری ہے۔";
assert(urduTrimToNearestFullStop(SHORT, 100) === SHORT, "copy shorter than the target is untouched");
assert(urduTrimToNearestFullStop("", 50) === "", "empty copy stays empty");

// Photo captions.
const WITH_CAPTION = "وزارت کھیل نے جواب دیا۔ تصویر: سرجیت کمار فائل فوٹو";
assert(
  !urduStripPhotoCaption(WITH_CAPTION).includes("تصویر"),
  "the trailing photo caption is stripped from body copy",
);
assert(
  urduStripPhotoCaption(WITH_CAPTION).startsWith("وزارت"),
  "stripping the caption leaves the story text intact",
);
assert(urduStripPhotoCaption(LIVE) === LIVE, "copy with no caption is returned unchanged");

console.log("Urdu text helper tests passed");
