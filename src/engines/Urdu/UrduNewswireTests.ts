import { readFileSync } from "fs";
import { join } from "path";
import {
  URDU_CATEGORIES,
  isUrduCategory,
  normalizeUrduRecord,
  selectUrduStories,
  type UrduNewswireStory,
} from "@/app/api/urdu-newswire/route";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

// An unmodified record from api.gautamenterprises.org?language=urdu&category=National,
// captured 2026-09-22. Kept as a file rather than inlined so the shape stays
// honest: if the upstream changes, this is what needs re-capturing.
const LIVE_RECORD = JSON.parse(
  readFileSync(join(process.cwd(), "src/engines/Urdu/__fixtures__urduRecord.json"), "utf8"),
);

// --- categories ---
assert(URDU_CATEGORIES.length === 7, "the Urdu feed serves seven categories");
assert(isUrduCategory("Madhya Pradesh"), "Madhya Pradesh is an Urdu category");
assert(isUrduCategory("Health"), "Health is an Urdu category");
assert(!isUrduCategory("Dharma"), "Dharma has no Urdu feed and must be refused");
assert(!isUrduCategory("NMS Bundle"), "cliffdemo3's bundle category is not an Urdu category");

// --- normalizing a real record ---
const story = normalizeUrduRecord(LIVE_RECORD, "National");
assert(story !== null, "a real Urdu record must normalize");
if (!story) throw new Error("unreachable");

assert(story.urduSource === true, "normalized stories carry the Urdu marker");
assert(
  !("language" in story) || story.language === undefined,
  "Urdu stories must NOT claim a shared ArticleLanguage; that union is hindi|english only",
);
assert(/[؀-ۿ]/.test(story.headline), "the headline comes through in Arabic script");
assert(story.headline === LIVE_RECORD.ui_urdu.title, "the headline is taken from ui_urdu, not a Hindi field");
assert(story.summary.length === 3, "the three subheadings come through");
assert(Boolean(story.kicker), "secondary_headline becomes the kicker");
assert(story.place === "نئی دہلی", "the Urdu place name comes through");

// The whole point of the Urdu text helpers: body copy terminates on U+06D4,
// never on a Devanagari danda.
for (const [name, body] of [
  ["shortBody", story.shortBody],
  ["mediumBody", story.mediumBody],
  ["longBody", story.longBody],
] as const) {
  assert(Boolean(body), `${name} must be populated`);
  assert(body!.trimEnd().endsWith("۔"), `${name} must end on the Urdu full stop`);
  assert(!body!.includes("।"), `${name} must contain no Devanagari danda`);
}
assert(
  story.shortBody!.length < story.longBody!.length,
  "the three body lengths must actually differ",
);

// A record with no usable copy is dropped rather than rendered empty.
assert(normalizeUrduRecord({ ui_urdu: {} }, "National") === null, "an empty record is dropped");
assert(
  normalizeUrduRecord({ ui_urdu: { title: "عنوان" } }, "National") === null,
  "a headline with no body is dropped",
);

// --- pool selection, against the real pool sizes ---
const makeStory = (id: string, hoursAgo: number): UrduNewswireStory => ({
  ...story,
  id,
  publishedAt: new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString(),
});

// Sports really does hold 2 stories against a page asking for 6.
const thin = [makeStory("s1", 1), makeStory("s2", 2)];
const thinPick = selectUrduStories(thin, 6);
assert(thinPick.picked.length === 2, "a thin category returns what it has");
assert(thinPick.poolCount === 2, "the pool size is reported honestly");
assert(
  new Set(thinPick.picked.map((s) => s.id)).size === 2,
  "a short result must not be padded by repeating a story within one page",
);

// A healthy category fills the request.
const healthy = Array.from({ length: 13 }, (_, i) => makeStory(`m${i}`, i));
const healthyPick = selectUrduStories(healthy, 6);
assert(healthyPick.picked.length === 6, "a healthy category fills the request");
assert(new Set(healthyPick.picked.map((s) => s.id)).size === 6, "picks within one page are distinct");

// Everything stale: the page still gets content rather than a hole. The Urdu
// pool is too small to ever prefer an empty page over an older story.
const stale = Array.from({ length: 4 }, (_, i) => makeStory(`old${i}`, 48 + i));
const stalePick = selectUrduStories(stale, 3);
assert(stalePick.freshCount === 0, "nothing in this pool is fresh");
assert(stalePick.picked.length === 3, "a stale pool still fills the page rather than returning nothing");

console.log("Urdu newswire tests passed");
