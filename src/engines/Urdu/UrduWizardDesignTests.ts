import {
  URDU_WIZARD_FRONT_DESIGNS,
  URDU_WIZARD_INSIDE_DESIGNS,
  URDU_BACKING_TEMPLATE_IDS,
  isKnownUrduLayoutId,
  getUrduWizardPreviews,
} from "./UrduWizardDesigns";
import { URDU_FRONT_LAYOUTS, URDU_INSIDE_LAYOUTS, getUrduFrontLayout, getUrduInsideLayout } from "./UrduLayouts";
import { FRONT_PAGE_TEMPLATE_IDS, TEMPLATE_REGISTRY } from "@/engines/TemplateLayout/TemplateRegistry";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

// --- every offered design points at a real Urdu layout ---
for (const design of URDU_WIZARD_FRONT_DESIGNS) {
  assert(isKnownUrduLayoutId(design.urduLayoutId), `${design.name}: unknown urduLayoutId ${design.urduLayoutId}`);
  assert(
    getUrduFrontLayout(design.urduLayoutId).id === design.urduLayoutId,
    `${design.urduLayoutId} must resolve to itself, or the picker silently shows the default`,
  );
}
for (const design of URDU_WIZARD_INSIDE_DESIGNS) {
  assert(isKnownUrduLayoutId(design.urduLayoutId), `${design.name}: unknown urduLayoutId ${design.urduLayoutId}`);
  assert(
    getUrduInsideLayout(design.urduLayoutId).id === design.urduLayoutId,
    `${design.urduLayoutId} must resolve to itself`,
  );
}

// --- the catalogue covers every layout that exists ---
// A layout nobody can pick is a layout that was built for nothing, which is
// exactly how UrduFrontSep15 sat unreachable.
for (const layout of URDU_FRONT_LAYOUTS) {
  assert(
    URDU_WIZARD_FRONT_DESIGNS.some((d) => d.urduLayoutId === layout.id),
    `front layout ${layout.id} is not offered by the picker`,
  );
}
for (const layout of URDU_INSIDE_LAYOUTS) {
  assert(
    URDU_WIZARD_INSIDE_DESIGNS.some((d) => d.urduLayoutId === layout.id),
    `inside layout ${layout.id} is not offered by the picker`,
  );
}

// --- the backing template must supply enough frames ---
// drawUrduPage discards the backing template's geometry but NOT its story
// count: too few frames and the Urdu slots at the end of the page stay empty.
for (const design of [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS]) {
  const layout =
    URDU_FRONT_LAYOUTS.find((l) => l.id === design.urduLayoutId) ??
    URDU_INSIDE_LAYOUTS.find((l) => l.id === design.urduLayoutId)!;
  assert(
    design.storyCount === layout.storyCount,
    `${design.urduLayoutId}: picker advertises ${design.storyCount} stories, layout has ${layout.storyCount}`,
  );
  assert(TEMPLATE_REGISTRY[design.id].slots.length === design.storyCount,
    `${design.urduLayoutId}: backing template must create the advertised number of frames`);
}

// --- backing templates are real ---
for (const id of URDU_BACKING_TEMPLATE_IDS) {
  assert(Boolean(TEMPLATE_REGISTRY[id]), `backing template ${id} is not in the registry`);
}

// --- the front designs' backing templates are real front templates ---
for (const design of URDU_WIZARD_FRONT_DESIGNS) {
  assert(
    FRONT_PAGE_TEMPLATE_IDS.includes(design.id),
    `${design.name}: ${design.id} is not a front-page template`,
  );
}

// --- the picker's own shape ---
assert(URDU_WIZARD_FRONT_DESIGNS.length >= 2, "more than one front design is offered");
assert(URDU_WIZARD_INSIDE_DESIGNS.length >= 5, "every inside layout is offered");
for (const design of [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS]) {
  assert(/[؀-ۿ]/u.test(design.name), `${design.urduLayoutId}: the picker label must be in Urdu script`);
}
assert(
  new Set(URDU_WIZARD_INSIDE_DESIGNS.map((d) => d.urduLayoutId)).size === URDU_WIZARD_INSIDE_DESIGNS.length,
  "no inside layout is offered twice",
);

assert(!isKnownUrduLayoutId(undefined), "undefined is not a known layout");
assert(!isKnownUrduLayoutId("CliffFront8A"), "a Hindi template id is not an Urdu layout id");

// --- backing template ids must be UNIQUE across the offered designs ---
// The picker renders one button per design keyed on this id, and the wizard
// resolves a pick back to its Urdu layout by matching it. Two designs sharing
// one id collide the React keys, highlight both buttons at once, and make the
// reverse lookup always return the first — so the second design can never be
// chosen at all.
const backingIds = [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS].map((d) => d.id);
assert(
  new Set(backingIds).size === backingIds.length,
  `backing template ids must be unique, got ${backingIds.join(", ")}`,
);

const previews = new Map(getUrduWizardPreviews());
for (const design of [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS]) {
  assert(previews.get(design.id)?.length === design.storyCount, `${design.urduLayoutId}: preview shows every real Urdu slot`);
}

console.log("Urdu wizard design tests passed");
