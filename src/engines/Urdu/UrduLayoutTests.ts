import {
  URDU_INSIDE_7A_ROWS,
  URDU_INSIDE_7A_SLOTS,
  URDU_INSIDE_HEADER_HEIGHT_IN,
  URDU_INSIDE_LAYOUTS,
  URDU_NEW_INSIDE_LAYOUTS,
  URDU_NEW_FRONT_LAYOUTS,
  getUrduInsideLayout,
  pickUrduLayoutId,
  urduEditionSeed,
  resolveUrduInsidePage,
  URDU_FRONT_8A_ROWS,
  URDU_FRONT_8A_SLOTS,
  URDU_FRONT_LAYOUTS,
  URDU_FRONT_ROWS,
  URDU_FRONT_SLOTS,
  URDU_PAGE_MASTER,
  URDU_PAGE_NAMES,
  URDU_TYPE_SCALE,
  getUrduFrontLayout,
  mirrorColumnStart,
  resolveUrduFrontPage,
  type UrduSlot,
} from "./UrduLayouts";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

// --- the mirroring rule itself ---
// CliffFront8A's real column starts, and what they must become.
assert(mirrorColumnStart(1, 1, 6) === 6, "a single left column mirrors to the rightmost");
// col c maps to col 7-c, so {2,3,4} maps to {5,4,3} — start 3, span unchanged.
assert(mirrorColumnStart(2, 3, 6) === 3, "cols 2-4 mirror to cols 3-5");
assert(mirrorColumnStart(5, 2, 6) === 1, "cols 5-6 mirror to cols 1-2");
assert(mirrorColumnStart(1, 3, 6) === 4, "cols 1-3 mirror to cols 4-6");
assert(mirrorColumnStart(4, 1, 6) === 3, "col 4 mirrors to col 3");
assert(mirrorColumnStart(2, 5, 6) === 1, "cols 2-6 mirror to cols 1-5");
// Mirroring is an involution: mirror twice and you are back where you started.
for (let start = 1; start <= 6; start += 1) {
  for (let span = 1; span + start - 1 <= 6; span += 1) {
    const once = mirrorColumnStart(start, span, 6);
    assert(mirrorColumnStart(once, span, 6) === start, "mirroring twice is the identity");
  }
}

// --- grid invariants, which is what a mirroring slip actually breaks ---
const checkGrid = (name: string, slots: UrduSlot[]) => {
  const peers = slots.filter((slot) => !slot.stackInto && !slot.cutInto);
  const rows = [...new Set(peers.map((slot) => slot.row))];

  for (const row of rows) {
    const inRow = peers.filter((slot) => slot.row === row || (slot.rowSpan ?? 1) > 1 && slot.row < row && slot.row + (slot.rowSpan ?? 1) > row);
    const covered = new Set<number>();
    for (const slot of inRow) {
      for (let c = slot.columnStart; c < slot.columnStart + slot.columnSpan; c += 1) {
        assert(!covered.has(c), `${name} row ${row}: column ${c} is covered twice — slots overlap`);
        covered.add(c);
      }
    }
    assert(
      covered.size === URDU_PAGE_MASTER.columns,
      `${name} row ${row}: columns cover ${covered.size} of ${URDU_PAGE_MASTER.columns} — a gap or an overhang`,
    );
    for (let c = 1; c <= URDU_PAGE_MASTER.columns; c += 1) {
      assert(covered.has(c), `${name} row ${row}: column ${c} is uncovered`);
    }
  }

  for (const slot of slots) {
    assert(slot.columnStart >= 1, `${name}: story ${slot.storyNumber} starts before column 1`);
    assert(
      slot.columnStart + slot.columnSpan - 1 <= URDU_PAGE_MASTER.columns,
      `${name}: story ${slot.storyNumber} runs past the last column`,
    );
  }

  assert(
    slots.filter((slot) => slot.priority === "lead").length === 1,
    `${name}: a front page has exactly one lead`,
  );
  const numbers = slots.map((slot) => slot.storyNumber);
  assert(new Set(numbers).size === numbers.length, `${name}: story numbers must be unique`);
};

checkGrid("UrduFront8A", URDU_FRONT_8A_SLOTS);
checkGrid("UrduFrontSep15", URDU_FRONT_SLOTS);
checkGrid("UrduInside7A", URDU_INSIDE_7A_SLOTS);

// Every catalogued layout obeys the grid contract, so a new one cannot be
// added without its rows tiling the page.
for (const layout of URDU_INSIDE_LAYOUTS) checkGrid(layout.id, [...layout.slots]);
for (const layout of URDU_FRONT_LAYOUTS) checkGrid(layout.id, [...layout.slots]);

// --- reading order: story 1 must sit in the RIGHTMOST column ---
for (const [name, slots] of [
  ["UrduFront8A", URDU_FRONT_8A_SLOTS],
  ["UrduFrontSep15", URDU_FRONT_SLOTS],
  ["UrduInside7A", URDU_INSIDE_7A_SLOTS],
] as const) {
  const first = slots.find((slot) => slot.storyNumber === 1)!;
  assert(
    first.columnStart + first.columnSpan - 1 === URDU_PAGE_MASTER.columns,
    `${name}: story 1 must touch the rightmost column, where an Urdu reader starts`,
  );
}

// --- rows ---
for (const [name, rows] of [
  ["UrduFront8A", URDU_FRONT_8A_ROWS],
  ["UrduFrontSep15", URDU_FRONT_ROWS],
  ["UrduInside7A", URDU_INSIDE_7A_ROWS],
] as const) {
  assert(
    rows.filter((row) => row.receivesRemainingSpace).length === 1,
    `${name}: exactly one row absorbs the remaining space, so the page closes flush`,
  );
  assert(
    rows[rows.length - 1].receivesRemainingSpace,
    `${name}: it must be the last row`,
  );
  assert(Math.abs(rows.reduce((sum, r) => sum + r.baseRatio, 0) - 1) < 0.02, `${name}: ratios sum to 1`);
}

// --- the catalogue ---
assert(URDU_FRONT_LAYOUTS[0].id === "UrduFront8A", "the 8-box page is the default, as on the Hindi side");
assert(getUrduFrontLayout().id === "UrduFront8A", "no id selects the default");
assert(getUrduFrontLayout("UrduFrontSep15").id === "UrduFrontSep15", "a known id selects that layout");
assert(getUrduFrontLayout("nope").id === "UrduFront8A", "an unknown id falls back to the default");
assert(URDU_FRONT_8A_SLOTS.length === 8, "the 8-box page has eight slots");
assert(URDU_PAGE_NAMES.length === 8, "the edition plan names eight pages");
assert(URDU_PAGE_NAMES.every((name) => /[؀-ۿ]/u.test(name)), "page names are in Urdu script");

// --- resolved geometry ---
const page = resolveUrduFrontPage(100, URDU_PAGE_MASTER, URDU_FRONT_8A_ROWS, URDU_FRONT_8A_SLOTS);
assert(page.pageWidthPx === 1300 && page.pageHeightPx === 2100, "13x21in at 100ppi");
assert(page.slots.length === 8, "every slot resolves");
assert(page.slots.every((slot) => slot.rect.width > 0 && slot.rect.height > 0), "no slot resolves to nothing");

// Story 1's rectangle must reach the content box's right edge.
const contentRight = page.contentRect.x + page.contentRect.width;
const story1 = page.slots.find((slot) => slot.storyNumber === 1)!;
assert(
  Math.abs(story1.rect.x + story1.rect.width - contentRight) < 0.001,
  "story 1's box touches the right edge of the content box",
);

// Row 1's three peers must tile the content width exactly, with gutters.
const row1 = page.slots.filter((slot) => slot.row === 1).sort((a, b) => a.rect.x - b.rect.x);
assert(Math.abs(row1[0].rect.x - page.contentRect.x) < 0.001, "row 1 starts at the content left edge");
for (let i = 1; i < row1.length; i += 1) {
  const gap = row1[i].rect.x - (row1[i - 1].rect.x + row1[i - 1].rect.width);
  assert(Math.abs(gap - page.gutterPx) < 0.001, `row 1 slots are separated by exactly one gutter, got ${gap}`);
}

// No slot may escape the content box.
for (const slot of page.slots) {
  assert(slot.rect.x >= page.contentRect.x - 0.001, `story ${slot.storyNumber} starts left of the content box`);
  assert(
    slot.rect.x + slot.rect.width <= contentRight + 0.001,
    `story ${slot.storyNumber} runs past the content box`,
  );
  assert(
    slot.rect.y >= page.mastheadRect.y + page.mastheadRect.height - 0.001,
    `story ${slot.storyNumber} runs into the masthead band`,
  );
}

// --- type scale ---
assert(
  URDU_TYPE_SCALE.lead.headlineMax > URDU_TYPE_SCALE.brief.headlineMax,
  "a lead is set larger than a brief",
);
for (const key of ["lead", "major", "secondary", "brief"] as const) {
  const scale = URDU_TYPE_SCALE[key];
  assert(scale.headlineMin < scale.headlineMax, `${key}: the fitter needs room between min and max`);
  assert(scale.body < scale.headlineMin, `${key}: body copy is smaller than the smallest headline`);
}


// --- inside pages get the folio band, not the masthead ---
const inside = resolveUrduInsidePage(100);
const front = resolveUrduFrontPage(100, URDU_PAGE_MASTER, URDU_FRONT_8A_ROWS, URDU_FRONT_8A_SLOTS);

assert(URDU_INSIDE_HEADER_HEIGHT_IN === 0.75, "the folio band stays 0.75in");
assert(inside.slots.length === 7, "the inside page has seven slots");
assert(
  inside.slots[0].rect.y < front.slots[0].rect.y,
  "an inside page starts HIGHER than the front: 0.75in of folio against 2.4in of masthead",
);
assert(
  Math.abs(inside.slots[0].rect.y - 75) < 1,
  `inside copy starts at the folio band, got ${inside.slots[0].rect.y}`,
);
// The extra depth must reach the rows, not vanish.
const insideDepth = inside.slots.reduce((max, s) => Math.max(max, s.rect.y + s.rect.height), 0);
const frontDepth = front.slots.reduce((max, s) => Math.max(max, s.rect.y + s.rect.height), 0);
assert(
  Math.abs(insideDepth - frontDepth) < 1,
  "both page kinds still close on the same content foot",
);
// Compare the BODY BAND, not the sum of slot heights: the front's row-1 slots
// span two rows, so summing them double-counts against a four-row inside page.
const bandTop = (p: { slots: Array<{ rect: { y: number } }> }) =>
  Math.min(...p.slots.map((s) => s.rect.y));
const bandBottom = (p: { slots: Array<{ rect: { y: number; height: number } }> }) =>
  Math.max(...p.slots.map((s) => s.rect.y + s.rect.height));

const insideBand = bandBottom(inside) - bandTop(inside);
const frontBand = bandBottom(front) - bandTop(front);
assert(
  insideBand > frontBand,
  `the inside page uses the depth the folio frees (inside ${insideBand.toFixed(0)}px vs front ${frontBand.toFixed(0)}px)`,
);
assert(
  Math.abs(insideBand - frontBand - (2.4 - URDU_INSIDE_HEADER_HEIGHT_IN) * 100) < 2,
  "the extra depth is exactly the difference between the two header bands",
);

assert(getUrduInsideLayout().id === "UrduInside7A", "no id selects the default inside layout");
assert(getUrduInsideLayout("nope").id === "UrduInside7A", "an unknown inside id falls back");

// --- layout rotation ---
// Every catalogued id must resolve to ITSELF, or rotation would silently
// hand back the default and every page would print the same shape again.
for (const layout of URDU_INSIDE_LAYOUTS) {
  assert(getUrduInsideLayout(layout.id).id === layout.id, `${layout.id} resolves to itself`);
}
for (const layout of URDU_FRONT_LAYOUTS) {
  assert(getUrduFrontLayout(layout.id).id === layout.id, `${layout.id} resolves to itself`);
}

assert(URDU_INSIDE_LAYOUTS.length >= 5, "there are enough inside shapes to vary a page run");
assert(
  new Set(URDU_INSIDE_LAYOUTS.map((l) => l.id)).size === URDU_INSIDE_LAYOUTS.length,
  "inside layout ids are unique",
);

// Pages 2..6 of an eight-page edition must each get a DIFFERENT shape: the
// whole point of the change. Pages 7-8 legitimately reuse 2-3.
const insideRun = [2, 3, 4, 5, 6].map((n) => pickUrduLayoutId("inside", n));
assert(new Set(insideRun).size === insideRun.length, `pages 2-6 all differ, got ${insideRun.join(",")}`);
assert(
  pickUrduLayoutId("inside", 2 + URDU_INSIDE_LAYOUTS.length) === pickUrduLayoutId("inside", 2),
  "rotation wraps after every available inside shape",
);
// Rotation must be a pure function of the page: the preview and the PDF export
// call it separately, and a differing answer is a preview-vs-PDF split.
for (const n of [2, 3, 4, 5, 6, 7, 8]) {
  assert(
    pickUrduLayoutId("inside", n) === pickUrduLayoutId("inside", n),
    "layout choice is deterministic",
  );
  assert(
    URDU_INSIDE_LAYOUTS.some((l) => l.id === pickUrduLayoutId("inside", n)),
    `page ${n} picks a real catalogued layout`,
  );
}

// The front rotates on the edition seed, not the page number — an edition has
// one front page, so page-number rotation would pin it to one design forever.
assert(pickUrduLayoutId("front", 1, 0) === URDU_FRONT_LAYOUTS[0].id, "seed 0 takes the first front");
assert(pickUrduLayoutId("front", 1, 1) === URDU_FRONT_LAYOUTS[1].id, "seed 1 takes the second front");
const frontsReached = new Set(
  ["2026-09-21", "2026-09-22", "2026-09-23", "2026-09-24"].map((d) =>
    pickUrduLayoutId("front", 1, urduEditionSeed(d)),
  ),
);
assert(frontsReached.size > 1, "successive editions do not all print the same front");
assert(urduEditionSeed("2026-09-23") === urduEditionSeed("2026-09-23"), "the seed is stable for a date");
assert(urduEditionSeed(undefined) === 0, "a missing date is a defined seed, not NaN");

// Each new layout must actually resolve to real geometry, not just tile on paper.
for (const layout of URDU_INSIDE_LAYOUTS) {
  const resolved = resolveUrduInsidePage(100, URDU_PAGE_MASTER, [...layout.rows], [...layout.slots]);
  assert(resolved.slots.length === layout.slots.length, `${layout.id}: every slot resolves`);
  assert(
    resolved.slots.every((s) => s.rect.width > 0 && s.rect.height > 0),
    `${layout.id}: no slot resolves to nothing`,
  );
  const right = resolved.contentRect.x + resolved.contentRect.width;
  for (const slot of resolved.slots) {
    assert(
      slot.rect.x >= resolved.contentRect.x - 0.001 && slot.rect.x + slot.rect.width <= right + 0.001,
      `${layout.id}: story ${slot.storyNumber} escapes the content box`,
    );
  }
}

assert(URDU_NEW_FRONT_LAYOUTS.length === 2, "two new front layouts");
assert(URDU_NEW_INSIDE_LAYOUTS.map(layout => layout.storyCount).join(",") === "8,9,10,11,12", "five new inside story counts");
for (const layout of [...URDU_NEW_FRONT_LAYOUTS, ...URDU_NEW_INSIDE_LAYOUTS]) {
  const isFront = URDU_NEW_FRONT_LAYOUTS.some(front => front.id === layout.id);
  const resolved = (isFront ? resolveUrduFrontPage : resolveUrduInsidePage)(100, undefined, layout.rows, layout.slots);
  assert(layout.slots.length === layout.storyCount, `${layout.id}: exact story count`);
  for (const slot of resolved.slots) {
    assert(slot.rect.height >= 380 && slot.rect.height <= 560, `${layout.id}: moderate article height`);
    if (slot.columnSpan > 1) assert(!!slot.photoColumns && slot.photoColumns < slot.columnSpan, `${layout.id}: text beside every photo`);
  }
  assert(layout.slots.filter(slot => slot.inverse).length === 1, `${layout.id}: one selective black story`);
  assert(layout.slots.filter(slot => slot.tint).length >= 2, `${layout.id}: selective pale backgrounds`);
}
for (const id of ["UrduInsideRail10", "UrduInsideDigest12"]) {
  const layout = URDU_NEW_INSIDE_LAYOUTS.find(layout => layout.id === id)!;
  assert(layout.slots.filter(slot => slot.columnStart === 1 && slot.columnSpan === 1).length === 4, `${id}: four distinct left-rail stories`);
}

console.log("Urdu layout tests passed");
