import assert from "node:assert/strict";
import { generateTemplateLayout } from "./TemplateLayoutEngine";
import { SWADESH_PLAIN_NINE_ID, SWADESH_PLAIN_NINE_MASTER as master, SWADESH_PLAIN_NINE_BOUNDS as bounds, prepareSwadeshPlainNineStory, reflowSwadeshPlainNineHeader } from "./SwadeshPlainNine";
import { SWADESH_PAGE5_MASTER } from "@/engines/SwadeshPage5/SwadeshPage5Geometry";
import { createStoryFrame } from "@/store/editorStore";
import { prototypeArticle } from "@/data/prototypeArticle";
import { determineInternalTextColumnCount } from "@/engines/CustomLayoutGenerator/CustomLayoutGeneratorEngine";
import type { StoryColumnSpan } from "@/types/editor";

export function runSwadeshPlainNineTests() {
  const layout = generateTemplateLayout({ templateId: SWADESH_PLAIN_NINE_ID, pageWidth: master.width * 72,
    contentX: bounds.x, contentY: bounds.y, contentWidth: bounds.width, contentHeight: bounds.height,
    columnCount: master.columns, gutter: master.gutter * 72 });
  assert.equal(layout.slots.length, 9);
  assert.equal(master.width, SWADESH_PAGE5_MASTER.width);
  assert.equal(master.height, SWADESH_PAGE5_MASTER.height);
  assert.equal(bounds.y, 58, "Body starts four points below the normal inside header");
  assert(Math.abs(master.contentY + master.contentHeight - SWADESH_PAGE5_MASTER.contentY - SWADESH_PAGE5_MASTER.contentHeight) < .00001, "Tighter header clearance preserves the bottom edge");
  assert.equal(new Set(layout.slots.map(s => `${s.width.toFixed(2)}/${s.height.toFixed(2)}`)).size, 9, "All nine boxes have different dimensions");
  assert.equal(layout.slots.filter(s => s.priority === "lead").length, 1);
  for (const slot of layout.slots) {
    assert(slot.x >= bounds.x - .01 && slot.y >= bounds.y - .01);
    assert(slot.x + slot.width <= bounds.x + bounds.width + .01);
    assert(slot.y + slot.height <= bounds.y + bounds.height + .01);
    for (const other of layout.slots) {
      if (slot.storyNumber >= other.storyNumber) continue;
      const overlaps = Math.min(slot.x + slot.width, other.x + other.width) - Math.max(slot.x, other.x) > .01 &&
        Math.min(slot.y + slot.height, other.y + other.height) - Math.max(slot.y, other.y) > .01;
      assert(!overlaps, `Stories ${slot.storyNumber} and ${other.storyNumber} overlap`);
    }
    const input = createStoryFrame({ id: `plain-${slot.storyNumber}`, ...slot,
      columnStart: slot.columnStart as StoryColumnSpan, columnSpan: slot.columnSpan as StoryColumnSpan,
      templateStoryNumber: slot.storyNumber, articleData: structuredClone(prototypeArticle) });
    const snapshot = JSON.stringify(input);
    const prepared = prepareSwadeshPlainNineStory(input, true);
    assert.equal(JSON.stringify(input), snapshot, "New layout styling must not mutate shared data");
    assert.equal(prepared.articleData.columnCount, determineInternalTextColumnCount(slot.width));
    const measure = slot.width / prepared.articleData.columnCount / (72 / 2.54);
    assert(measure >= 4 && measure <= 8, "Internal newspaper columns remain readable");
    assert.equal(prepared.articleData.headlineColor, "#231F20");
    assert.equal(prepared.articleData.inlineSubheadingColor, "#CE171E");
    assert.equal(prepared.articleData.containerStyles.article?.frameBackgroundColor, "#FFFFFF");
    assert.equal(prepared.imageHeightPreset, "custom", "Numeric image height must control the photo size");
    const missing = prepareSwadeshPlainNineStory(input, false);
    assert.equal(missing.imageEnabled, false);
    assert.equal(missing.imageHeight, 0, "Missing photographs reserve no height");
  }
  const legacy = generateTemplateLayout({ templateId: SWADESH_PLAIN_NINE_ID, pageWidth: master.width * 72,
    contentX: bounds.x, contentY: SWADESH_PAGE5_MASTER.contentY * 72, contentWidth: bounds.width, contentHeight: SWADESH_PAGE5_MASTER.contentHeight * 72,
    columnCount: master.columns, gutter: master.gutter * 72 });
  const oldStories = legacy.slots.map(slot => prepareSwadeshPlainNineStory(createStoryFrame({ id: `saved-${slot.storyNumber}`, ...slot,
    columnStart: slot.columnStart as StoryColumnSpan, columnSpan: slot.columnSpan as StoryColumnSpan,
    templateStoryNumber: slot.storyNumber, articleData: structuredClone(prototypeArticle) }), false));
  const snapshot = JSON.stringify(oldStories);
  const repaired = reflowSwadeshPlainNineHeader(oldStories, legacy.slots, layout.slots)!;
  assert.equal(repaired.length, 9);
  assert.equal(Math.min(...repaired.map(story => story.y)), 58);
  assert.equal(JSON.stringify(oldStories), snapshot, "Repair does not mutate saved stories");
  repaired.forEach((story, index) => assert.deepEqual(story.articleData, oldStories[index].articleData, "Repair preserves news and user text edits"));
  assert.equal(reflowSwadeshPlainNineHeader(repaired, legacy.slots, layout.slots), null, "Repair is idempotent");
  assert.equal(reflowSwadeshPlainNineHeader(oldStories.map((story, index) => index ? story : { ...story, width: story.width - 1 }), legacy.slots, layout.slots), null, "Manual box resizing is preserved");
  assert.equal(reflowSwadeshPlainNineHeader(oldStories.map(story => ({ ...story, compositionSettings: { ...story.compositionSettings, editorialTemplateId: "IndianFront9A" } })), legacy.slots, layout.slots), null, "Other layouts never reflow");
  return { stories: layout.slots.length, distinctBoxSizes: 9, geometryAndStyleChecks: "passed" };
}

if (typeof require !== "undefined" && require.main === module) console.log(runSwadeshPlainNineTests());
