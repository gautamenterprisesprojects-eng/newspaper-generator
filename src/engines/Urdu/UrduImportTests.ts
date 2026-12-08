import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { useEditorStore } from "@/store/editorStore";
import type { NewswireStory } from "@/lib/newswire";
import { URDU_FRONT_LAYOUTS, URDU_INSIDE_LAYOUTS, URDU_NEW_FRONT_LAYOUTS, URDU_NEW_INSIDE_LAYOUTS } from "./UrduLayouts";
import { URDU_WIZARD_FRONT_DESIGNS, URDU_WIZARD_INSIDE_DESIGNS } from "./UrduWizardDesigns";

// Import-path test only; browser examples separately measure real Urdu fonts.
Object.defineProperty(globalThis, "document", {
  configurable: true,
  value: { createElement: () => { throw new Error("Urdu import must not invoke the shared canvas text fitter"); } },
});

const record = JSON.parse(readFileSync("src/engines/Urdu/__fixtures__urduRecord.json", "utf8")).ui_urdu;
const initial = useEditorStore.getState();
try {
  for (const layout of [...URDU_FRONT_LAYOUTS, ...URDU_INSIDE_LAYOUTS]) {
    const front = URDU_FRONT_LAYOUTS.some(front => front.id === layout.id);
    const design = [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS].find(design => design.urduLayoutId === layout.id)!;
    const articles: NewswireStory[] = Array.from({ length: layout.storyCount }, (_, index) => ({
      id: `urdu-${index}`, urduSource: true, category: "National", headline: `${record.title} ${index}`,
      body: Array(8).fill(record.short_100).join(" "), subheadline: record.subheadings[0], kicker: record.secondary_headline,
      summary: [], caption: "", imageCaption: "", imageUrl: `https://example.test/urdu-${index}.jpg`,
      sourceTitle: "", sourceUrl: `https://example.test/story-${index}`, publishedAt: null,
    }));
    useEditorStore.setState(initial, true);
    useEditorStore.getState().importNewswireStories("National", articles, {
      templateId: design.id, pageKind: front ? "front" : "inside", languageMode: "hindi",
      urduMode: true, urduLayoutId: layout.id,
      subheadingStyle: {
        backgroundColor: "#111111",
        textColor: "#ffffff",
        borderColor: "#111111",
        backgroundOpacity: 1,
      },
    });
    const state = useEditorStore.getState();
    assert.equal(state.stories.length, layout.storyCount, `${layout.id}: exact backing frame count`);
    if ([...URDU_NEW_FRONT_LAYOUTS, ...URDU_NEW_INSIDE_LAYOUTS].some(candidate => candidate.id === layout.id)) {
      assert(state.stories.every(story => story.imageEnabled), `${layout.id}: all available images reach the Urdu compositor`);
    }
    assert.equal(state.document.settings?.urduMode, true);
    assert(Object.values(state.document.settings?.urduLayoutByPage ?? {}).includes(layout.id), "selected Urdu layout persists");
  }
  console.log("All 14 Urdu layout imports passed without shared text measurement");
} finally {
  useEditorStore.setState(initial, true);
}
