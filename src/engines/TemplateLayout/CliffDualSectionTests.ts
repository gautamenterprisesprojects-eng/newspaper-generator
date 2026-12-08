import assert from "node:assert/strict";
import { CLIFF_DUAL_SECTION_ID, CLIFF_DUAL_SECTION_MASTER as master, CLIFF_DUAL_SECTION_BOUNDS as bounds,
  CLIFF_DUAL_SECTION_SLOTS, getCliffDualSectionBounds, reflowCliffDualSectionHeader, assignCliffSectionArticles, prepareCliffDualSectionStory, validateCliffSectionCategories } from "./CliffDualSection";
import { generateTemplateLayout } from "./TemplateLayoutEngine";
import { createStoryFrame, loadStoriesForPage } from "@/store/editorStore";
import { createDocumentFromStoryFrames } from "@/engines/DocumentEngine/DocumentEngine";
import { prototypeArticle } from "@/data/prototypeArticle";
import type { NewswireStory } from "@/lib/newswire";
import type { StoryColumnSpan } from "@/types/editor";

export function runCliffDualSectionTests() {
  const layout = generateTemplateLayout({ templateId: CLIFF_DUAL_SECTION_ID, pageWidth: master.width * 72,
    contentX: bounds.x, contentY: bounds.y, contentWidth: bounds.width, contentHeight: bounds.height,
    columnCount: 6, gutter: 11.27 });
  assert.equal(layout.slots.length, 6);
  const tallerHeader = getCliffDualSectionBounds(116.36);
  assert.equal(bounds.y, 56, "The normal publisher header gets two points of clearance");
  assert.equal(tallerHeader.y, 118.36, "Tall publisher headers retain two points of clearance");
  assert.equal(getCliffDualSectionBounds(40).y, 42, "Trimmed header bands reclaim the unused artwork margin");
  assert.equal(tallerHeader.y + tallerHeader.height, bounds.y + bounds.height, "Taller headers preserve the page foot");
  assert.deepEqual(CLIFF_DUAL_SECTION_SLOTS.map(s => s.columns), [2, 3, 5, 3, 3, 2]);
  const frames = layout.slots.map(slot => prepareCliffDualSectionStory({ ...createStoryFrame({ ...slot,
    id: `dual-${slot.storyNumber}`, templateStoryNumber: slot.storyNumber,
    columnStart: slot.columnStart as StoryColumnSpan, columnSpan: slot.columnSpan as StoryColumnSpan,
    articleData: structuredClone(prototypeArticle) }), contentLanguage: "english" }, false,
    slot.storyNumber <= 3 ? "Sports" : "Business"));
  for (const frame of frames) {
    assert(frame.x >= bounds.x && frame.y >= bounds.y);
    assert(frame.x + frame.width <= bounds.x + bounds.width + .01);
    assert(frame.y + frame.height <= bounds.y + bounds.height + .01);
    for (const other of frames.filter(s => s.id !== frame.id)) {
      assert(!(Math.min(frame.x + frame.width, other.x + other.width) - Math.max(frame.x, other.x) > .01 &&
        Math.min(frame.y + frame.height, other.y + other.height) - Math.max(frame.y, other.y) > .01), "Story rectangles must not overlap");
    }
    const columnCm = (frame.width - (frame.articleData.columnCount - 1) * 11.27) / frame.articleData.columnCount / (72 / 2.54);
    assert(columnCm >= 4 && columnCm <= 8, "Reference column measures remain readable");
    assert.equal(frame.imageEnabled, false);
    assert.equal(frame.imageHeight, 0, "A missing photo reserves no image space");
    const photo = prepareCliffDualSectionStory(frame, true);
    assert.equal(photo.imageColumnStart, 2);
    assert.equal(photo.imageColumnSpan, 1);
    assert(photo.imageHeight > 0);
  }
  const make = (id: string, category: string, count: number) => ({ id, category, body: "Word ".repeat(count), headline: id } as NewswireStory);
  const articles = [make("s1", "Sports", 700), make("b1", "Business", 1100), make("s2", "Sports", 500),
    make("b2", "Business", 800), make("s3", "Sports", 1000), make("b3", "Business", 400)];
  const snapshot = JSON.stringify(articles);
  const assigned = assignCliffSectionArticles(articles, ["Sports", "Business"]);
  assert.equal(assigned.get(3)?.id, "s3");
  assert.equal(assigned.get(6)?.id, "b1");
  for (let i = 1; i <= 6; i++) assert.equal(assigned.get(i)?.category, i <= 3 ? "Sports" : "Business");
  assert.equal(new Set([...assigned.values()].map(a => a.id)).size, 6);
  assert.equal(JSON.stringify(articles), snapshot, "Section routing must not mutate API stories");
  assert.throws(() => assignCliffSectionArticles(articles.filter(a => a.id !== "s2"), ["Sports", "Business"]), /Not enough Sports/);
  assert.throws(() => validateCliffSectionCategories(["Sports", "sports"]), /two different/);
  const manual = { ...make("manual", "Manual", 200), manualPinned: true, manualTargetStoryNumber: 2 };
  assert.equal(assignCliffSectionArticles([manual, ...articles], ["Sports", "Business"]).get(2)?.id, "manual");
  const pageManual = { ...make("page-manual", "Business", 200), manualPinned: true };
  assert.equal(assignCliffSectionArticles([pageManual, ...articles], ["Sports", "Business"]).get(4)?.id, "page-manual");
  frames[1] = { ...frames[1], headlineFontSize: 31, imageHeight: 145,
    imageCrop: { x: .1, y: -.2, zoom: 1.3, rotation: 0, opacity: 1 } };
  const legacyLayout = generateTemplateLayout({ templateId: CLIFF_DUAL_SECTION_ID, pageWidth: master.width * 72,
    contentX: bounds.x, contentY: 72, contentWidth: bounds.width, contentHeight: 1483.68 - 72, columnCount: 6, gutter: 11.27 });
  const legacyFrames = frames.map(frame => {
    const slot = legacyLayout.slots.find(s => s.storyNumber === frame.templateStoryNumber)!;
    return { ...frame, x: slot.x, y: slot.y, width: slot.width, height: slot.height };
  });
  const migrated = reflowCliffDualSectionHeader(legacyFrames, 54)!;
  assert(migrated, "Previously generated untouched pages receive the compact header spacing");
  assert.equal(migrated[0].y, 56);
  assert.equal(migrated[1].headlineFontSize, 31);
  assert.equal(migrated[1].imageHeight, 145);
  assert.deepEqual(migrated[1].imageCrop, legacyFrames[1].imageCrop, "Header reflow preserves image edits");
  assert.equal(reflowCliffDualSectionHeader(migrated, 54), null, "Migration is idempotent");
  assert.equal(reflowCliffDualSectionHeader(legacyFrames.map((s, i) => i ? s : { ...s, y: s.y + 6 }), 54), null,
    "Publisher-positioned frames must not be moved");
  for (const start of [58, 56]) {
    const old = generateTemplateLayout({ templateId: CLIFF_DUAL_SECTION_ID, pageWidth: 969,
      contentX: bounds.x, contentY: start, contentWidth: bounds.width, contentHeight: 1483.68 - start, columnCount: 6, gutter: 11.27 });
    const savedFrames = frames.map(frame => ({ ...frame, ...["x", "y", "width", "height"].reduce((o, key) => ({ ...o,
      [key]: old.slots.find(s => s.storyNumber === frame.templateStoryNumber)![key as "x" | "y" | "width" | "height"] }), {}) }));
    const trimmed = reflowCliffDualSectionHeader(savedFrames, 40, start)!;
    assert.equal(trimmed[0].y, 42, "Already compact saved pages move to the visible header edge");
    assert(Math.abs(Math.max(...trimmed.map(s => s.y + s.height)) - 1483.68) < .001, "Reflow preserves the printable bottom");
    assert.deepEqual(trimmed[1].imageCrop, frames[1].imageCrop);
    assert.equal(reflowCliffDualSectionHeader(trimmed, 40, 42), null);
    assert.equal(reflowCliffDualSectionHeader(savedFrames.map((s, i) => i ? s : { ...s, x: s.x + 5 }), 40, start), null);
  }
  const document = createDocumentFromStoryFrames(frames);
  const restored = loadStoriesForPage(JSON.parse(JSON.stringify(document)), document.pages[0].id);
  assert.equal(restored.length, 6);
  restored.forEach((story, i) => {
    assert.equal(story.templateStoryNumber, frames[i].templateStoryNumber);
    assert.equal(story.compositionSettings.editorialTemplateId, CLIFF_DUAL_SECTION_ID);
    assert.deepEqual(story.compositionSettings, frames[i].compositionSettings, "Save/reload preserves section category and fitted styles");
    assert.equal(story.articleData.columnCount, frames[i].articleData.columnCount);
    assert.equal(story.headlineFontSize, frames[i].headlineFontSize);
    assert.equal(story.imageHeight, frames[i].imageHeight);
    assert.deepEqual(story.imageCrop, frames[i].imageCrop);
  });
  return { stories: 6, independentCategories: 2, routing: "passed", saveReload: "passed", geometry: "passed" };
}
if (typeof require !== "undefined" && require.main === module) console.log(runCliffDualSectionTests());
