import { readFileSync } from "fs";
import { join } from "path";
import { composeUrduBox } from "./UrduComposeBox";
import { composeUrduPage, urduStoryPalette } from "./drawUrduPage";
import { URDU_INSIDE_LAYOUTS } from "./UrduLayouts";
import type { StoryFrame } from "@/types/editor";
import type { UrduMeasureInk } from "./UrduHeadlineFitter";
import type { UrduMeasure } from "./UrduTextShaper";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

const RECORD = JSON.parse(
  readFileSync(join(process.cwd(), "src/engines/Urdu/__fixtures__urduRecord.json"), "utf8"),
);
const HEADLINE: string = RECORD.ui_urdu.title;
const BODY: string = RECORD.ui_urdu.long_500;
const KICKER: string = RECORD.ui_urdu.secondary_headline;
const SUBHEAD: string = (RECORD.ui_urdu.subheadings ?? [])[0] ?? "";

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

const measureInk: UrduMeasureInk = (text, font) => {
  const size = Number((font.match(/([\d.]+)px/) || [])[1]) || 10;
  const width = measure(text, font);
  const nastaliq = font.includes("Nastaliq");
  return {
    ascent: size * (nastaliq ? 1.993 : 0.675),
    descent: size * (nastaliq ? 0.45 : 0.275),
    right: size * (nastaliq ? 0.2 : 0.02),
    left: width - size * (nastaliq ? 0.2 : 0.02),
  };
};

const REGION = { x: 60, y: 50, width: 1080, height: 940 };
const base = {
  headline: HEADLINE, kicker: KICKER, subheadline: SUBHEAD,
  place: RECORD.ui_urdu.place_name, byline: "GE News Hub",
  newspaperName: "دی کلف نیوز",
  body: BODY, region: REGION, columns: 4, columnGapPx: 22,
  headlineMaxPx: 46, bodySizePx: 10, measure, measureInk, justify: true,
};

const box = composeUrduBox(base);

// --- every part is present ---
assert(box.kicker.length === 1, "the kicker sets on one line");
assert(box.headline.length >= 1, "the headline sets");
assert(box.subheadline.length >= 1, "the standfirst sets");
assert(box.byline.length === 2, "the byline sets as two runs on one line");
assert(box.body.length > 20, "real body copy sets to many lines");
assert(!box.headlineOverset, "a real headline fits a full-width lead box");

// --- RTL geometry: lines start at the RIGHT edge and run leftward ---
const regionRight = REGION.x + REGION.width;
assert(box.kicker[0].xRight === regionRight, "the kicker starts at the region's right edge");

// The byline is CENTRED rather than flush right — and centred in the FIRST
// body column, the rightmost one in reading order, not across the measure and
// not across the span of columns it heads.
const bylineRight = Math.max(...box.byline.map((line) => line.xRight));
const bylineLeft = Math.min(...box.byline.map((line) => line.xRight - line.width));
const bylineCentre = (bylineLeft + bylineRight) / 2;
const firstColumnWidth = (REGION.width - 22 * (4 - 1)) / 4;
const firstColumnCentre = REGION.x + REGION.width - firstColumnWidth / 2;
assert(
  Math.abs(bylineCentre - firstColumnCentre) < 1,
  `the byline is centred in the first body column (off by ${(bylineCentre - firstColumnCentre).toFixed(2)}px)`,
);
assert(
  bylineLeft >= REGION.x + REGION.width - firstColumnWidth - 1,
  "the byline stays inside that first column",
);
assert(bylineRight < regionRight, "the byline no longer runs to the right edge");
assert(box.byline.length === 2, "the byline is two runs: masthead name and place");
assert(box.bylineDot !== null, "a name-and-place byline carries the red separator dot");
assert(box.bylineDot!.fill === "#b42318", "the dot matches the Hindi/English pages' red");
assert(
  box.bylineDot!.cx < box.byline[0].xRight && box.bylineDot!.cx > bylineLeft,
  "the dot sits between the two runs",
);
assert(
  Math.abs(box.bylineDot!.radius / 8.5 - 0.22) < 0.01,
  "the dot's radius stays proportional to the byline type size (0.22em), as measured off the Hindi page",
);
assert(
  box.headline[0].xRight <= regionRight && box.headline[0].xRight >= regionRight - 30,
  "the headline is inset from the right edge by its measured ink overhang, not by a guess",
);
assert(
  box.headline[0].xRight === regionRight - box.headlineFit.inkRightOverhangPx,
  "the headline inset is exactly the measured overhang",
);

// --- column order: column 0 is the RIGHTMOST ---
const columnEdges = [...new Set(box.body.map((line) => Math.round(line.xRight)))].sort((a, b) => b - a);
assert(columnEdges.length === 4, `all four columns must be used, got ${columnEdges.length}`);
assert(columnEdges[0] === regionRight, "the first column is the rightmost one");
assert(columnEdges[0] > columnEdges[3], "columns run right to left");
assert(
  box.body[0].xRight > box.body[box.body.length - 1].xRight,
  "reading order starts in the rightmost column",
);

// --- balance: no column may be left empty while another is full ---
// Filling column-by-column to the region's height produced 35/35/6/0 on this
// exact story — a white hole a quarter of the box wide.
const perColumn = new Map<number, number>();
box.body.forEach((line) => {
  const key = Math.round(line.xRight);
  perColumn.set(key, (perColumn.get(key) ?? 0) + 1);
});
const counts = [...perColumn.values()];
assert(counts.length === 4, "every column receives copy");
assert(
  Math.max(...counts) - Math.min(...counts) <= 1,
  `columns must be balanced within one line, got ${counts.join("/")}`,
);

// --- containment ---
assert(
  box.body.every((line) => line.baselineY <= REGION.y + REGION.height),
  "no body line may sit below the region",
);
assert(
  box.headline.every((line) => line.baselineY > REGION.y),
  "no headline line may sit above the region",
);
assert(
  box.headline[0].baselineY - REGION.y >= box.headlineFit.fontSizePx,
  "the first headline baseline leaves room for the ascender",
);

// --- justification ---
const justified = box.body.filter((line) => line.wordSpacingPx > 0);
assert(justified.length > box.body.length * 0.5, "most body lines are justified");
assert(
  box.body.every((line) => line.wordSpacingPx <= 10 * 0.5 + 0.001),
  "word spacing is capped rather than pulling a line apart",
);
const lastPerColumn = [...perColumn.keys()].map((x) => {
  const inColumn = box.body.filter((line) => Math.round(line.xRight) === x);
  return inColumn[inColumn.length - 1];
});
assert(
  lastPerColumn.every((line) => line.wordSpacingPx === 0),
  "the last line of every column is left ragged, never stretched",
);

// --- ragged mode ---
const ragged = composeUrduBox({ ...base, justify: false });
assert(
  ragged.body.every((line) => line.wordSpacingPx === 0),
  "justify:false leaves every line ragged",
);

// --- overflow is reported, never silently dropped ---
const tiny = composeUrduBox({ ...base, region: { ...REGION, height: 300 } });
assert(tiny.overflow.length > 0, "copy that does not fit a short box is returned as overflow");
const tinyWords =
  tiny.body.flatMap((l) => l.text.split(" ")).filter(Boolean).length +
  tiny.overflow.split(/\s+/u).filter(Boolean).length;
const allWords = BODY.split(/\s+/u).filter(Boolean).length;
assert(tinyWords === allWords, `set copy plus overflow must account for every word (${tinyWords} vs ${allWords})`);

// --- degenerate regions ---
const flat = composeUrduBox({ ...base, region: { ...REGION, height: 0 } });
assert(flat.body.length === 0, "a zero-height region sets no body");
assert(flat.overflow.length > 0, "a zero-height region reports all copy as overflow");

// --- a single-column box still works ---
const single = composeUrduBox({ ...base, columns: 1, region: { x: 0, y: 0, width: 260, height: 600 } });
assert(single.body.length > 0, "a single narrow column still sets");
assert(
  new Set(single.body.map((l) => Math.round(l.xRight))).size === 1,
  "a one-column box uses one column edge",
);

// Exercise the page entry point used by both canvas and PDF, including the
// six-column footer and narrow shoulders that previously got full-width photos.
for (const pointsPerInch of [72, 100]) {
  for (const aspect of [0.7, 1.5, 2.4]) {
    for (const layout of URDU_INSIDE_LAYOUTS) {
      const stories = layout.slots.map((slot) => ({
        id: `photo-${slot.storyNumber}`,
        articleData: { headline: HEADLINE, body: BODY.repeat(3), kicker: { text: KICKER }, subheadline: SUBHEAD },
      })) as StoryFrame[];
      const images = Object.fromEntries(stories.map((story) => [story.id, {
        src: `https://example.test/${story.id}.jpg`, width: aspect * 600, height: 600,
      } as unknown as CanvasImageSource]));
      const page = composeUrduPage({
        stories, images, pointsPerInch, pageKind: "inside", layoutId: layout.id,
      }, { measure, measureInk });
      assert(page?.boxes.length === layout.storyCount, `${layout.id}: every story is composed`);
      for (const { slot, box } of page!.boxes) {
        const label = `${layout.id}/${slot.storyNumber} at ${pointsPerInch}ppi, aspect ${aspect}`;
        const boxedLabels = !("editionDesign" in layout) || slot.labelStyle === "boxed";
        if (slot.priority !== "brief" && boxedLabels) {
          assert(!!box.kickerStrip?.border, `${label}: kicker gets a coloured border`);
          assert(box.kickerStrip?.fill === (slot.inverse ? "#111111" : "#800080"), `${label}: kicker colour respects the story background`);
        }
        if (slot.priority === "lead") {
          assert(!!box.subheadlineStrip?.border, `${label}: subheadline gets a coloured border`);
          assert(box.subheadlineStrip?.fill === "#ff0000", `${label}: subheadline uses the front-page red`);
        }
        if (slot.inverse) {
          const { background, ...inks } = urduStoryPalette(slot);
          assert(background === "#111111" && Object.values(inks).every(ink => ink === "#ffffff"), `${label}: every inverse text role is white`);
        }
        for (const [strip, lines] of [[box.kickerStrip, box.kicker], [box.subheadlineStrip, box.subheadline]] as const) {
          if (!strip) continue;
          for (const line of lines) {
            assert(Math.abs(line.xRight - line.width / 2 - (strip.x + strip.width / 2)) < 0.01,
              `${label}: label text is centred within its band`);
          }
        }
        if (box.headlineFit.lines.length === 2) {
          assert(box.headlineFit.lines[1].width >= (slot.rect.width - 0.12 * pointsPerInch) * 0.75,
            `${label}: a short second headline line is refitted on one line`);
        }
        const edges = new Set(box.body.map((line) => Math.round(line.xRight * 100)));
        assert(edges.size === slot.columnSpan, `${label}: copy follows the inside page grid`);
        if (slot.columnSpan === 1) {
          assert(!box.image, `${label}: single-column briefs stay text-only`);
          continue;
        }
        assert(!!box.image, `${label}: the photograph is retained`);
        const photo = box.image!;
        const regionWidth = slot.rect.width - 0.12 * pointsPerInch;
        assert(photo.width < regionWidth - 1, `${label}: a photo must leave a text column beside it`);
        assert(Math.abs(photo.x + photo.width - (slot.rect.x + slot.rect.width - 0.06 * pointsPerInch)) < 0.01,
          `${label}: the photo aligns to the RTL edge`);
        assert(box.body.some((line) => line.xRight < photo.x && line.baselineY > photo.y && line.baselineY < photo.y + photo.height),
          `${label}: text actually flows beside the photograph`);
        for (const line of box.body) {
          const ink = measureInk(line.text, line.font);
          const inPhotoColumns = line.xRight > photo.x && line.xRight - line.width < photo.x + photo.width;
          assert(!inPhotoColumns || line.baselineY - ink.ascent >= photo.y + photo.height - 0.01,
            `${label}: body ink never overlaps the photograph`);
        }
      }
    }
  }
}

console.log("Urdu compose box tests passed");
