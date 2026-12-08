/**
 * Page geometry for the cliffdemo1 Urdu edition.
 *
 * A SNAPSHOT CLONE of the Cliff broadsheet master and the CliffFrontSep15
 * front-page shape, mirrored for right-to-left reading. It deliberately
 * imports nothing from the Hindi side.
 *
 * That is the whole point: if Urdu imported the shared page master or the
 * shared template registry, a future tweak to a Hindi column would silently
 * move an Urdu one, and vice versa. The cost of the clone is that the two can
 * drift — matching a later Hindi layout change means copying it here by hand,
 * on purpose, rather than inheriting it by accident.
 *
 * Mirroring rule, for a grid of `columns` columns with 1-based column indices
 * counted from the LEFT:
 *
 *     mirroredStart = columns + 1 - (columnStart + columnSpan - 1)
 *
 * The span is unchanged; only the starting edge moves. Story 1 therefore lands
 * in the RIGHTMOST column, which is where an Urdu reader's eye starts.
 */

export type UrduPageMaster = {
  /** Inches. */
  width: number;
  height: number;
  contentX: number;
  contentY: number;
  contentWidth: number;
  contentHeight: number;
  headerHeight: number;
  footerHeight: number;
  columns: number;
  /** Inches. */
  gutter: number;
};

/** Snapshot of DEFAULT_PAGE_MASTER at the time the Urdu pipeline was built. */
export const URDU_PAGE_MASTER: UrduPageMaster = {
  width: 13,
  height: 21,
  contentX: 0.25,
  contentY: 0.38,
  contentWidth: 12.5,
  contentHeight: 19.905,
  headerHeight: 0.75,
  footerHeight: 0.715,
  columns: 6,
  gutter: 0.084,
};

export type UrduRowRhythm = {
  row: number;
  baseRatio: number;
  receivesRemainingSpace: boolean;
  minimumHeightIn: number;
};

export type UrduSlot = {
  storyNumber: number;
  row: number;
  /** 1-based, counted from the LEFT after mirroring. */
  columnStart: number;
  columnSpan: number;
  rowSpan?: number;
  priority: "lead" | "major" | "secondary" | "brief";
  /**
   * A slot stacked inside another slot's rectangle, below `topFraction` of the
   * parent's height. The parent keeps the space above.
   */
  stackInto?: { parentStoryNumber: number; topFraction: number };
  /**
   * A box sitting INSIDE another slot's rectangle, with the parent's copy
   * flowing around it. The parent keeps its whole rectangle.
   *
   * Distinct from stackInto, and the distinction is load-bearing. Story 8 is a
   * 2-column box in a 6-column parent: stacked, it consumed the parent's whole
   * lower band and left four columns of that band blank — a measured 16x6 block
   * of empty cells in the page's ink map, a white hole a full page-third wide.
   * Cut in, the parent keeps the band and sets around it.
   */
  cutInto?: { parentStoryNumber: number; topFraction: number };
  /**
   * Per-slot override of the priority's headline line cap.
   *
   * A wide bottom package reads as a banner, so it takes one line whatever its
   * tier allows; the fitter shrinks the type until it does.
   */
  headlineMaxLines?: number;
  /**
   * How many BODY columns the photograph spans.
   *
   * Omitted means the full measure. Giving every box a full-measure picture
   * makes the page read as a stack of identical slabs; a real front lets one
   * or two pictures run the box width and sets the rest narrower with copy
   * beside them. Whole columns only — a partial one leaves a sliver of measure
   * that scatters body copy into isolated words.
   */
  photoColumns?: number;
  /** White type on a black story background, including every secondary label. */
  inverse?: boolean;
  /** New edition designs alternate plain centred labels and coloured bands. */
  labelStyle?: "plain" | "boxed";
  /** Light wash behind the box, as Indian dailies print behind a boxed item. */
  tint?: string;
  /** Headline ink for this box. Omitted means the page's normal near-black. */
  headlineColor?: string;
  /** Coloured band behind the standfirst, centred. */
  subheadStrip?: { fill: string; border?: string };
  /** Coloured band behind the kicker, centred. */
  kickerStrip?: { fill: string; border?: string };
};

/**
 * Light washes for tinted boxes.
 *
 * Snapshot of NEWSPRINT_TINTS in the shared registry, cloned rather than
 * imported for the same reason as the rest of this file. Each is light enough
 * that black body type stays above the newsprint contrast floor and flat
 * enough to survive CMYK conversion without banding.
 */
export const URDU_NEWSPRINT_TINTS = {
  paleBlue: "#e8f1f9",
  warmCream: "#fdf3e3",
  paleGreen: "#eaf4ec",
  rose: "#fbeef0",
  greyLilac: "#f0eef7",
} as const;

/**
 * Coloured strips behind a standfirst or a section label.
 *
 * Solid, saturated bands running the full measure, so the text on them is set
 * in white — black type would fall below the newsprint contrast floor on
 * either of these. A box carrying one of these strips also takes a ruled
 * border (see URDU_STRIP_BOX_BORDER), which is what holds the strong colour
 * to the box instead of letting it float on the page.
 */
export const URDU_LABEL_STRIPS = {
  /** Standfirst band. */
  red: { fill: "#ff0000" },
  /** Section label band — a different colour so the two never read as one. */
  purple: { fill: "#800080" },
} as const;

/** Inside labels use the front page's colours with a matching outline. */
export const URDU_INSIDE_LABEL_STRIPS = {
  kicker: { ...URDU_LABEL_STRIPS.purple, border: "#5c005c" },
  subheadline: { ...URDU_LABEL_STRIPS.red, border: "#b00000" },
} as const;

/** Text colour for a run set on a solid strip. */
export const URDU_STRIP_TEXT_COLOR = "#ffffff";

/**
 * The border a box takes when it carries a coloured strip.
 *
 * Only those boxes: a rule round every box would turn the page into a grid of
 * cells, which is the opposite of how a broadsheet reads.
 */
export const URDU_STRIP_BOX_BORDER = { width: 2, color: "#000000", radius: 5 } as const;

/** Headline inks. The default is the near-black every other box uses. */
export const URDU_HEADLINE_INKS = {
  default: "#11100d",
  navy: "#1f3864",
  maroon: "#7b1f2b",
} as const;

/**
 * Mirror a left-to-right column start for right-to-left reading.
 * Exported because the layout tests check the mirroring itself.
 */
export const mirrorColumnStart = (columnStart: number, columnSpan: number, columns: number) =>
  columns + 1 - (columnStart + columnSpan - 1);

/**
 * The Cliff front-page shape, mirrored.
 *
 * Source shape (CliffFrontSep15, 10 slots, 6 columns, rows 0.27 / 0.27 / 0.28 /
 * 0.18) as it stood when this was cloned. Column starts below are the MIRRORED
 * values, written out rather than computed, so reading this file tells you
 * where a story actually sits without doing arithmetic.
 *
 *   story 1  brief        row 1, col 6        (rightmost — the reader starts here)
 *   story 2  brief        row 2, col 6
 *   story 3  lead         rows 1-2, cols 3-5
 *   story 4  secondary    stacked into 3 below 0.52
 *   story 5  major        rows 1-2, cols 1-2
 *   story 6  secondary    stacked into 5 below 0.74
 *   story 7  major        row 3, cols 1-6
 *   story 8  brief        CUT INTO 7 below 0.42 (parent flows around it)
 *   story 9  brief        row 4, col 6
 *   story 10 major        row 4, cols 1-5
 */
export const URDU_FRONT_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.27, receivesRemainingSpace: false, minimumHeightIn: 1.67 },
  { row: 2, baseRatio: 0.27, receivesRemainingSpace: false, minimumHeightIn: 1.67 },
  { row: 3, baseRatio: 0.28, receivesRemainingSpace: false, minimumHeightIn: 2.5 },
  { row: 4, baseRatio: 0.18, receivesRemainingSpace: true, minimumHeightIn: 1.94 },
];

export const URDU_FRONT_SLOTS: UrduSlot[] = [
  { storyNumber: 1, row: 1, columnStart: 6, columnSpan: 1, priority: "brief" },
  { storyNumber: 2, row: 2, columnStart: 6, columnSpan: 1, priority: "brief" },
  { storyNumber: 3, row: 1, columnStart: 3, columnSpan: 3, rowSpan: 2, priority: "lead" },
  { storyNumber: 4, row: 1, columnStart: 3, columnSpan: 3, priority: "secondary", stackInto: { parentStoryNumber: 3, topFraction: 0.52 } },
  { storyNumber: 5, row: 1, columnStart: 1, columnSpan: 2, rowSpan: 2, priority: "major" },
  { storyNumber: 6, row: 1, columnStart: 1, columnSpan: 2, priority: "secondary", stackInto: { parentStoryNumber: 5, topFraction: 0.74 } },
  { storyNumber: 7, row: 3, columnStart: 1, columnSpan: 6, priority: "major" },
  { storyNumber: 8, row: 3, columnStart: 1, columnSpan: 2, priority: "brief", cutInto: { parentStoryNumber: 7, topFraction: 0.42 } },
  { storyNumber: 9, row: 4, columnStart: 6, columnSpan: 1, priority: "brief" },
  { storyNumber: 10, row: 4, columnStart: 1, columnSpan: 5, priority: "major" },
];


/**
 * URDU_FRONT_8A — the mirrored clone of CliffFront8A.
 *
 * This is the layout the wizard opens on (WIZARD_FRONT_PAGE_DESIGNS[0],
 * "द क्लिफ न्यूज़ फ्रंट पेज (8 बॉक्स)"), so it is the Urdu edition's default too.
 *
 * Eight boxes, three bands, and — unlike CliffFrontSep15 — no nested slots at
 * all. Every slot is a peer in its row, which makes it the simplest shape in
 * the catalogue to set right: nothing cuts in, nothing stacks, so no box can
 * strand a band beside it.
 *
 * Source rows 0.342 / 0.406 / 0.255. Peer columns sum to exactly 6 in each row,
 * before and after mirroring — which the layout tests assert, because a
 * mirroring slip shows up as an overlap or a gap rather than as an error.
 *
 *   row 1   1 | 3 | 2      cols 1-2 second story | 3-5 the lead | 6 rail brief
 *   row 2   2 | 1 | 3      cols 1-2 companion    | 3 brief      | 4-6 mid-lead
 *   row 3   5 | 1          cols 1-5 bottom pkg   | 6 rail brief
 *
 * Read right to left, that is: rail brief, lead, second story; then mid-lead,
 * brief, companion; then rail brief and the bottom package.
 */
export const URDU_FRONT_8A_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.342, receivesRemainingSpace: false, minimumHeightIn: 2.4 },
  { row: 2, baseRatio: 0.406, receivesRemainingSpace: false, minimumHeightIn: 2.6 },
  { row: 3, baseRatio: 0.255, receivesRemainingSpace: true, minimumHeightIn: 2.4 },
];

/**
 * Picture widths, tints and headline inks are assigned per slot rather than
 * per tier, and deliberately NOT to every box.
 *
 * One picture runs the full measure (the mid-band major); the rest are set
 * narrower with copy beside them. Four boxes carry a wash — two big, two
 * small — and two of those also take a coloured headline. A box that carries
 * a banded strip carries NO wash, so the two never stack. Applying any of
 * these to every box is what makes a generated page look generated; the
 * variation is the point.
 */
export const URDU_FRONT_8A_SLOTS: UrduSlot[] = [
  // Row 1 — three peers. Story 1 is the rightmost rail, where the reader starts.
  { storyNumber: 1, row: 1, columnStart: 6, columnSpan: 1, priority: "brief" },
  // The lead's picture takes two of its three columns, not the full measure —
  // a full-width photograph under a lead headline reads as a poster, and the
  // copy beside it is what makes it read as a newspaper.
  {
    // Carries a standfirst band, so it takes NO box wash: a wash behind a
    // banded strip makes two competing fields in one box.
    storyNumber: 2, row: 1, columnStart: 3, columnSpan: 3, priority: "lead",
    photoColumns: 2, subheadStrip: URDU_LABEL_STRIPS.red,
  },
  // Two columns, not one: at one column this picture printed 140px wide, a
  // stamp beside the copy rather than a photograph.
  // Takes the wash the lead gave up.
  {
    storyNumber: 3, row: 1, columnStart: 1, columnSpan: 2, priority: "major",
    photoColumns: 2, tint: URDU_NEWSPRINT_TINTS.paleGreen,
  },
  // Row 2 — the merged mid band keeps the one full-measure picture on the page.
  {
    storyNumber: 4, row: 2, columnStart: 4, columnSpan: 3, priority: "major",
    tint: URDU_NEWSPRINT_TINTS.greyLilac,
  },
  {
    storyNumber: 5, row: 2, columnStart: 3, columnSpan: 1, priority: "brief",
    tint: URDU_NEWSPRINT_TINTS.warmCream,
    headlineColor: URDU_HEADLINE_INKS.maroon,
  },
  { storyNumber: 6, row: 2, columnStart: 1, columnSpan: 2, priority: "major", photoColumns: 1 },
  // Row 3 — rail brief and the bottom package.
  {
    storyNumber: 7, row: 3, columnStart: 6, columnSpan: 1, priority: "brief",
    tint: URDU_NEWSPRINT_TINTS.paleBlue,
    headlineColor: URDU_HEADLINE_INKS.navy,
  },
  // The bottom package is a full-width banner: one line, type sized to suit.
  {
    storyNumber: 8, row: 3, columnStart: 1, columnSpan: 5, priority: "major",
    headlineMaxLines: 1, photoColumns: 2,
    kickerStrip: URDU_LABEL_STRIPS.purple,
  },
];

/**
 * Front pages carry no picture captions.
 *
 * The caption text is still fetched and still normalised — inside pages use
 * it — it is simply not set on page one, where the strap and the headline
 * already carry the picture.
 */
export const URDU_FRONT_SHOWS_CAPTIONS = false;

const editionRows = (ratios: number[]): UrduRowRhythm[] => ratios.map((baseRatio, index) => ({
  row: index + 1, baseRatio, receivesRemainingSpace: index === ratios.length - 1,
  minimumHeightIn: 3.8,
}));

// Four moderate-depth bands: no shallow news ribbons or page-height articles.
// Shapes are authored independently; the shared Hindi templates only supply frames.
export const URDU_NEW_FRONT_LAYOUTS = [
  {
    id: "UrduFrontLead9", name: "صفحہ اول ۹ — مرکزی خبر", storyCount: 9, editionDesign: true,
    rows: editionRows([0.27, 0.25, 0.25, 0.23]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 2, columnSpan: 5, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 1, columnSpan: 1, priority: "brief", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 3, row: 2, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 4, row: 2, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, inverse: true, labelStyle: "boxed" },
      { storyNumber: 5, row: 2, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 6, row: 3, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 7, row: 3, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 8, row: 4, columnStart: 3, columnSpan: 4, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 9, row: 4, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.rose },
    ] as UrduSlot[],
  },
  {
    id: "UrduFrontNews11", name: "صفحہ اول ۱۱ — خبری منظر", storyCount: 11, editionDesign: true,
    rows: editionRows([0.27, 0.24, 0.25, 0.24]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "major", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 4, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 5, row: 2, columnStart: 3, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed", inverse: true },
      { storyNumber: 6, row: 2, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 7, row: 3, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 8, row: 3, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 9, row: 4, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.rose },
      { storyNumber: 10, row: 4, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed" },
      { storyNumber: 11, row: 4, columnStart: 1, columnSpan: 1, priority: "brief" },
    ] as UrduSlot[],
  },
] as const;

/**
 * The Urdu front-page catalogue, in the order the wizard would offer it.
 * Index 0 is the default, matching WIZARD_FRONT_PAGE_DESIGNS[0] on the Hindi side.
 */
export const URDU_FRONT_LAYOUTS = [
  { id: "UrduFront8A", name: "صفحہ اول ۸", storyCount: 8, rows: URDU_FRONT_8A_ROWS, slots: URDU_FRONT_8A_SLOTS },
  { id: "UrduFrontSep15", name: "صفحہ اول ۱۰", storyCount: 10, rows: URDU_FRONT_ROWS, slots: URDU_FRONT_SLOTS },
  ...URDU_NEW_FRONT_LAYOUTS,
] as const;

export const getUrduFrontLayout = (id?: string) =>
  URDU_FRONT_LAYOUTS.find((layout) => layout.id === id) ?? URDU_FRONT_LAYOUTS[0];

/** Columns of body copy a slot sets its text in, by priority. */
export const URDU_BODY_COLUMNS: Record<UrduSlot["priority"], number> = {
  lead: 3,
  major: 3,
  secondary: 2,
  brief: 1,
};

/**
 * Type scale, in px at 100 px/inch.
 *
 * Headline ceilings are NOT the Hindi ceilings. A Nastaliq line occupies 2.50x
 * its em against roughly 1.12-1.39 for the Devanagari headline faces, so the
 * same px size costs about twice the vertical room.
 *
 * `headlineMaxLines` is the constraint that actually governs, and the size
 * ceiling only backs it up. A fitter told to take the largest size that fits
 * the box will happily set a headline over four lines, because four tall lines
 * do fit — it is just not how a desk sets a headline. Capping the line count
 * first forces the size down to something a sub-editor would have chosen.
 * Briefs are allowed one line more than the wide slots because a single
 * 200px column cannot hold much per line.
 *
 * The standfirst is set well above body size (lead 19 against a 10.5 body,
 * ~1.8x). It reads as a deck under the headline, not as a first paragraph,
 * and on the lead it also has to hold its own on a full-measure coloured
 * strip — at 1.4x it looked like body copy that had wandered onto the band.
 *
 * The kicker is set at roughly 1.25-1.35x body. It was originally at body size
 * exactly — measured ratio 1.00 on every slot bar the lead — which gave the
 * strap no typographic weight at all: it read as a stray red sentence above
 * the headline rather than as a label on the story. It is also set bold, so
 * the size only has to carry part of the contrast.
 */
export const URDU_TYPE_SCALE = {
  // Lead ceiling cut 46 -> 30. The first cut to 36 barely moved the rendered
  // size (40.6px -> 39.6px), because the fitter was being held by the 2-line
  // cap rather than by the ceiling — the ceiling only binds once it drops
  // below what two lines allow.
  lead: { headlineMax: 30, headlineMin: 18, headlineMaxLines: 2, body: 10.5, kicker: 14, subhead: 19, byline: 9 },
  // Majors follow the lead down. Cutting the lead alone put a major (37.4px)
  // ABOVE the lead (33px) and inverted the page's hierarchy.
  major: { headlineMax: 26, headlineMin: 14, headlineMaxLines: 2, body: 10, kicker: 13, subhead: 16, byline: 8.5 },
  secondary: { headlineMax: 22, headlineMin: 12, headlineMaxLines: 2, body: 9.5, kicker: 12, subhead: 14, byline: 8 },
  brief: { headlineMax: 20, headlineMin: 10, headlineMaxLines: 3, body: 9, kicker: 11, subhead: 13, byline: 8 },
} as const;

/** Urdu page names for the 8-page edition, replacing the Hindi section plan. */
export const URDU_PAGE_NAMES = [
  "صفحہ اول",      // front page
  "مدھیہ پردیش",  // Madhya Pradesh
  "قومی",                          // national
  "اداریہ",              // editorial
  "کاروبار",        // business
  "کھیل",                          // sport
  "تفریح",                    // entertainment
  "بین الاقوامی", // international
] as const;

/**
 * Order slots by how much copy they can hold, biggest first, and match them to
 * stories ordered by length.
 *
 * Measured across 272 live compositions: every failure to fill a box was a
 * SHORT story in a BIG box — the pool's only two stories under 700 words,
 * dropped into the widest slots, left 155-237px of white. No leading or font
 * expansion closes that; a box wanting ~1000 words cannot be filled with 401.
 * The fix belongs here, in which story goes where, not in the composer.
 *
 * Returns the slot order to fill; pair it with stories sorted longest-first.
 */
export const orderUrduSlotsByCapacity = <T extends { rect: UrduRect; priority: UrduSlot["priority"] }>(
  slots: T[],
  bodyColumns: Record<UrduSlot["priority"], number>,
): T[] =>
  [...slots].sort(
    (a, b) =>
      b.rect.width * b.rect.height * bodyColumns[b.priority] -
      a.rect.width * a.rect.height * bodyColumns[a.priority],
  );


/**
 * URDU_INSIDE_7A — the mirrored clone of CliffInsideSixColumn7A.
 *
 * Seven stories on the same six-column grid as the front, but under the thin
 * FOLIO band rather than the masthead: INSIDE_HEADER_HEIGHT_IN is 0.75in
 * against the front's 2.4in, so an inside page has about 1.65in more depth to
 * fill. Feeding a front layout to an inside page would leave that band of
 * white across the top.
 *
 * Source rows 0.31 / 0.26 / 0.22 / 0.21. Column starts below are the MIRRORED
 * values, written out rather than computed:
 *
 *   row 1   2 | 4      cols 1-2 second story | 3-6 the lead
 *   row 2   4 | 2      cols 1-4 major        | 5-6 secondary
 *   row 3   3 | 3      cols 1-3 secondary    | 4-6 major
 *   row 4   6         cols 1-6 full-width secondary
 *
 * Read right to left: the lead, then the second story; then a secondary and a
 * major; then a major and a secondary; then the full-width foot.
 */
export const URDU_INSIDE_7A_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.31, receivesRemainingSpace: false, minimumHeightIn: 2.5 },
  { row: 2, baseRatio: 0.26, receivesRemainingSpace: false, minimumHeightIn: 2.15 },
  { row: 3, baseRatio: 0.22, receivesRemainingSpace: false, minimumHeightIn: 1.95 },
  { row: 4, baseRatio: 0.21, receivesRemainingSpace: true, minimumHeightIn: 2.0 },
];

// Inside body columns follow columnSpan. Explicit photo spans leave copy beside
// every image, using the normal inside-page grid with Urdu's RTL placement.
export const URDU_INSIDE_7A_SLOTS: UrduSlot[] = [
  // Story 1 is the lead and touches the rightmost column, where the eye starts.
  { storyNumber: 1, row: 1, columnStart: 3, columnSpan: 4, priority: "lead", photoColumns: 2 },
  { storyNumber: 2, row: 1, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1 },
  { storyNumber: 3, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.warmCream },
  { storyNumber: 4, row: 2, columnStart: 1, columnSpan: 4, priority: "major", photoColumns: 2 },
  { storyNumber: 5, row: 3, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2 },
  { storyNumber: 6, row: 3, columnStart: 1, columnSpan: 3, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.paleBlue },
  { storyNumber: 7, row: 4, columnStart: 1, columnSpan: 6, priority: "secondary", headlineMaxLines: 1, photoColumns: 2 },
];

/** Folio band on inside pages. Snapshot of INSIDE_HEADER_HEIGHT_IN. */
export const URDU_INSIDE_HEADER_HEIGHT_IN = 0.75;

/** The Urdu inside-page catalogue. Index 0 is the default. */
/**
 * Four more inside shapes, so a seven-page inside run stops printing the same
 * page seven times.
 *
 * Every one obeys the same grid contract UrduLayoutTests enforces: each row
 * covers all six columns exactly once, story 1 touches the rightmost column
 * (where an Urdu reader starts), there is exactly one lead, and the last row
 * is the one that absorbs the leftover depth.
 *
 * They differ in where the weight sits — a banner lead, a dense eight-box
 * page, two strong verticals, a wide photo lead with a single-column shoulder
 * — rather than in their measurements, so a reader turning the pages sees a
 * different arrangement of the same newspaper, not a different newspaper.
 */

// --- 6B: a banner lead straight across the top ---
export const URDU_INSIDE_6B_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.3, receivesRemainingSpace: false, minimumHeightIn: 2.4 },
  { row: 2, baseRatio: 0.25, receivesRemainingSpace: false, minimumHeightIn: 2.1 },
  { row: 3, baseRatio: 0.24, receivesRemainingSpace: false, minimumHeightIn: 2.0 },
  { row: 4, baseRatio: 0.21, receivesRemainingSpace: true, minimumHeightIn: 1.9 },
];

export const URDU_INSIDE_6B_SLOTS: UrduSlot[] = [
  { storyNumber: 1, row: 1, columnStart: 1, columnSpan: 6, priority: "lead", photoColumns: 3 },
  { storyNumber: 2, row: 2, columnStart: 4, columnSpan: 3, priority: "secondary", photoColumns: 2 },
  { storyNumber: 3, row: 2, columnStart: 1, columnSpan: 3, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.paleBlue },
  { storyNumber: 4, row: 3, columnStart: 3, columnSpan: 4, priority: "major", photoColumns: 2 },
  { storyNumber: 5, row: 3, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.warmCream },
  { storyNumber: 6, row: 4, columnStart: 1, columnSpan: 6, priority: "secondary", headlineMaxLines: 1, photoColumns: 2 },
];

// --- 8C: the dense page, eight boxes including a single-column brief ---
export const URDU_INSIDE_8C_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.29, receivesRemainingSpace: false, minimumHeightIn: 2.35 },
  { row: 2, baseRatio: 0.26, receivesRemainingSpace: false, minimumHeightIn: 2.1 },
  { row: 3, baseRatio: 0.25, receivesRemainingSpace: false, minimumHeightIn: 2.0 },
  { row: 4, baseRatio: 0.2, receivesRemainingSpace: true, minimumHeightIn: 1.85 },
];

export const URDU_INSIDE_8C_SLOTS: UrduSlot[] = [
  { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2 },
  { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1 },
  { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief" },
  { storyNumber: 4, row: 2, columnStart: 1, columnSpan: 4, priority: "major", photoColumns: 2 },
  { storyNumber: 5, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.rose },
  { storyNumber: 6, row: 3, columnStart: 4, columnSpan: 3, priority: "secondary", photoColumns: 2 },
  { storyNumber: 7, row: 3, columnStart: 1, columnSpan: 3, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.paleGreen },
  { storyNumber: 8, row: 4, columnStart: 1, columnSpan: 6, priority: "secondary", headlineMaxLines: 1, photoColumns: 2 },
];

// --- 7D: two strong verticals, the weight alternating side to side ---
export const URDU_INSIDE_7D_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.32, receivesRemainingSpace: false, minimumHeightIn: 2.5 },
  { row: 2, baseRatio: 0.25, receivesRemainingSpace: false, minimumHeightIn: 2.05 },
  { row: 3, baseRatio: 0.23, receivesRemainingSpace: false, minimumHeightIn: 1.95 },
  { row: 4, baseRatio: 0.2, receivesRemainingSpace: true, minimumHeightIn: 1.9 },
];

export const URDU_INSIDE_7D_SLOTS: UrduSlot[] = [
  { storyNumber: 1, row: 1, columnStart: 3, columnSpan: 4, priority: "lead", photoColumns: 2 },
  { storyNumber: 2, row: 1, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.greyLilac },
  { storyNumber: 3, row: 2, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 2 },
  { storyNumber: 4, row: 2, columnStart: 4, columnSpan: 3, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.warmCream },
  { storyNumber: 5, row: 3, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1 },
  { storyNumber: 6, row: 3, columnStart: 1, columnSpan: 4, priority: "major", photoColumns: 2 },
  { storyNumber: 7, row: 4, columnStart: 1, columnSpan: 6, priority: "secondary", headlineMaxLines: 1, photoColumns: 2 },
];

// --- 7E: a wide photo lead with a single-column shoulder beside it ---
export const URDU_INSIDE_7E_ROWS: UrduRowRhythm[] = [
  { row: 1, baseRatio: 0.33, receivesRemainingSpace: false, minimumHeightIn: 2.55 },
  { row: 2, baseRatio: 0.24, receivesRemainingSpace: false, minimumHeightIn: 2.0 },
  { row: 3, baseRatio: 0.23, receivesRemainingSpace: false, minimumHeightIn: 1.95 },
  { row: 4, baseRatio: 0.2, receivesRemainingSpace: true, minimumHeightIn: 1.85 },
];

export const URDU_INSIDE_7E_SLOTS: UrduSlot[] = [
  { storyNumber: 1, row: 1, columnStart: 2, columnSpan: 5, priority: "lead", photoColumns: 3 },
  { storyNumber: 2, row: 1, columnStart: 1, columnSpan: 1, priority: "brief" },
  { storyNumber: 3, row: 2, columnStart: 1, columnSpan: 4, priority: "major", photoColumns: 2 },
  { storyNumber: 4, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.paleBlue },
  { storyNumber: 5, row: 3, columnStart: 3, columnSpan: 4, priority: "secondary", photoColumns: 2 },
  { storyNumber: 6, row: 3, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, tint: URDU_NEWSPRINT_TINTS.rose },
  { storyNumber: 7, row: 4, columnStart: 1, columnSpan: 6, priority: "secondary", headlineMaxLines: 1, photoColumns: 2 },
];

export const URDU_NEW_INSIDE_LAYOUTS = [
  {
    id: "UrduInsideBalance8", name: "اندرونی ۸ — متوازن", storyCount: 8, editionDesign: true,
    rows: editionRows([0.28, 0.24, 0.24, 0.24]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 3, columnSpan: 4, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 3, row: 2, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed", inverse: true },
      { storyNumber: 4, row: 2, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 5, row: 3, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 6, row: 3, columnStart: 1, columnSpan: 4, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 7, row: 4, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 8, row: 4, columnStart: 1, columnSpan: 3, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.rose },
    ] as UrduSlot[],
  },
  {
    id: "UrduInsideCity9", name: "اندرونی ۹ — شہری خبریں", storyCount: 9, editionDesign: true,
    rows: editionRows([0.26, 0.25, 0.24, 0.25]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "major", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 4, row: 2, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 5, row: 2, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 6, row: 3, columnStart: 3, columnSpan: 4, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 7, row: 3, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed", inverse: true },
      { storyNumber: 8, row: 4, columnStart: 3, columnSpan: 4, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 9, row: 4, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.rose },
    ] as UrduSlot[],
  },
  {
    id: "UrduInsideRail10", name: "اندرونی ۱۰ — بائیں پٹی", storyCount: 10, editionDesign: true,
    rows: editionRows([0.27, 0.25, 0.24, 0.24]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 4, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed", inverse: true },
      { storyNumber: 5, row: 2, columnStart: 2, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 6, row: 2, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 7, row: 3, columnStart: 2, columnSpan: 5, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 8, row: 3, columnStart: 1, columnSpan: 1, priority: "brief", tint: URDU_NEWSPRINT_TINTS.rose },
      { storyNumber: 9, row: 4, columnStart: 2, columnSpan: 5, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 10, row: 4, columnStart: 1, columnSpan: 1, priority: "brief" },
    ] as UrduSlot[],
  },
  {
    id: "UrduInsideMosaic11", name: "اندرونی ۱۱ — خبری موزائیک", storyCount: 11, editionDesign: true,
    rows: editionRows([0.26, 0.24, 0.25, 0.25]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 4, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed" },
      { storyNumber: 5, row: 2, columnStart: 3, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 6, row: 2, columnStart: 1, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed", inverse: true },
      { storyNumber: 7, row: 3, columnStart: 6, columnSpan: 1, priority: "brief" },
      { storyNumber: 8, row: 3, columnStart: 4, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed" },
      { storyNumber: 9, row: 3, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 10, row: 4, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 11, row: 4, columnStart: 1, columnSpan: 3, priority: "major", photoColumns: 1, labelStyle: "boxed", tint: URDU_NEWSPRINT_TINTS.rose },
    ] as UrduSlot[],
  },
  {
    id: "UrduInsideDigest12", name: "اندرونی ۱۲ — جامع خبریں", storyCount: 12, editionDesign: true,
    rows: editionRows([0.26, 0.25, 0.25, 0.24]),
    slots: [
      { storyNumber: 1, row: 1, columnStart: 4, columnSpan: 3, priority: "lead", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 2, row: 1, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.paleGreen },
      { storyNumber: 3, row: 1, columnStart: 1, columnSpan: 1, priority: "brief", tint: URDU_NEWSPRINT_TINTS.paleBlue },
      { storyNumber: 4, row: 2, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "boxed", inverse: true },
      { storyNumber: 5, row: 2, columnStart: 2, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "plain" },
      { storyNumber: 6, row: 2, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 7, row: 3, columnStart: 4, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 8, row: 3, columnStart: 2, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain", tint: URDU_NEWSPRINT_TINTS.rose },
      { storyNumber: 9, row: 3, columnStart: 1, columnSpan: 1, priority: "brief" },
      { storyNumber: 10, row: 4, columnStart: 5, columnSpan: 2, priority: "secondary", photoColumns: 1, labelStyle: "plain" },
      { storyNumber: 11, row: 4, columnStart: 2, columnSpan: 3, priority: "major", photoColumns: 2, labelStyle: "boxed" },
      { storyNumber: 12, row: 4, columnStart: 1, columnSpan: 1, priority: "brief", tint: URDU_NEWSPRINT_TINTS.paleBlue },
    ] as UrduSlot[],
  },
] as const;

export const URDU_INSIDE_LAYOUTS = [
  {
    id: "UrduInside7A",
    name: "اندرونی ۷",
    storyCount: 7,
    rows: URDU_INSIDE_7A_ROWS,
    slots: URDU_INSIDE_7A_SLOTS,
  },
  {
    id: "UrduInside6B",
    name: "اندرونی ۶ — بینر",
    storyCount: 6,
    rows: URDU_INSIDE_6B_ROWS,
    slots: URDU_INSIDE_6B_SLOTS,
  },
  {
    id: "UrduInside8C",
    name: "اندرونی ۸ — گنجان",
    storyCount: 8,
    rows: URDU_INSIDE_8C_ROWS,
    slots: URDU_INSIDE_8C_SLOTS,
  },
  {
    id: "UrduInside7D",
    name: "اندرونی ۷ — عمودی",
    storyCount: 7,
    rows: URDU_INSIDE_7D_ROWS,
    slots: URDU_INSIDE_7D_SLOTS,
  },
  {
    id: "UrduInside7E",
    name: "اندرونی ۷ — تصویری",
    storyCount: 7,
    rows: URDU_INSIDE_7E_ROWS,
    slots: URDU_INSIDE_7E_SLOTS,
  },
  ...URDU_NEW_INSIDE_LAYOUTS,
] as const;

/**
 * A stable integer for one edition, derived from its date.
 *
 * The front rotates on this rather than on the page number, because an edition
 * has exactly one front page — rotating that by page number would pin it to a
 * single design forever, which is how UrduFrontSep15 came to be built, tested
 * and never once rendered.
 */
export const urduEditionSeed = (editionDate?: string): number => {
  if (!editionDate) return 0;
  let hash = 0;
  for (let i = 0; i < editionDate.length; i += 1) {
    hash = (hash * 31 + editionDate.charCodeAt(i)) % 100000;
  }
  return hash;
};

/**
 * Which layout a given page of an Urdu edition prints in.
 *
 * Deliberately the ONLY place this decision is made. The Konva preview and the
 * PDF export are separate code paths that each call drawUrduPage, so a layout
 * chosen independently in both is precisely the shape of every preview-vs-PDF
 * bug this repo has had. Both callers pass the page through here instead.
 *
 * Inside pages rotate on the page number, so a reader turning from page 2 to
 * page 3 sees a different arrangement. With five inside layouts against seven
 * inside pages, pages 7 and 8 reuse the shapes of pages 2 and 3 — the furthest
 * apart the repeats can sit. Adding more layouts to URDU_INSIDE_LAYOUTS is all
 * it takes to push that out; nothing here needs changing.
 */
export const pickUrduLayoutId = (
  pageKind: "front" | "inside",
  pageNumber: number,
  editionSeed = 0,
): string => {
  if (pageKind === "front") {
    const index = Math.abs(editionSeed) % URDU_FRONT_LAYOUTS.length;
    return URDU_FRONT_LAYOUTS[index].id;
  }
  // Inside pages start at 2, so page 2 takes the first layout.
  const count = URDU_INSIDE_LAYOUTS.length;
  const index = (((pageNumber - 2) % count) + count) % count;
  return URDU_INSIDE_LAYOUTS[index].id;
};

export const getUrduInsideLayout = (id?: string) =>
  URDU_INSIDE_LAYOUTS.find((layout) => layout.id === id) ?? URDU_INSIDE_LAYOUTS[0];

export type UrduRect = { x: number; y: number; width: number; height: number };
export type UrduResolvedSlot = UrduSlot & {
  rect: UrduRect;
  /** Set on a PARENT that has a cut-in: the rectangle its body must avoid. */
  reserve?: UrduRect;
};

/**
 * Turn the slot grid into pixel rectangles.
 *
 * `pxPerInch` scales the whole master; nothing else in the Urdu pipeline
 * assumes a particular resolution.
 */
export const resolveUrduPage = (
  pxPerInch: number,
  master: UrduPageMaster = URDU_PAGE_MASTER,
  rows: UrduRowRhythm[] = URDU_FRONT_ROWS,
  slots: UrduSlot[] = URDU_FRONT_SLOTS,
  /**
   * Header band depth, in inches — the masthead on page one, the folio on an
   * inside page.
   *
   * Snapshot of FRONT_HEADER_HEIGHT_IN. The band is drawn edge to edge from
   * the PAGE TOP (PageHeader draws it at y=0), not from the content box, so
   * the body starts at max(contentY, mastheadHeight) — the same rule the
   * advertisement panel uses. Computing it as contentY + mastheadHeight with a
   * guessed 1.6in put the first row 0.8in too high and ran the copy straight
   * under the masthead.
   */
  mastheadHeightIn = 2.4,
) => {
  const contentX = master.contentX * pxPerInch;
  const contentW = master.contentWidth * pxPerInch;
  const gutter = master.gutter * pxPerInch;
  const colWidth = (contentW - gutter * (master.columns - 1)) / master.columns;

  const bodyTop = Math.max(master.contentY, mastheadHeightIn) * pxPerInch;
  const contentBottom = (master.contentY + master.contentHeight) * pxPerInch;
  const bodyHeight = Math.max(0, contentBottom - bodyTop);

  // Row tops, from the base ratios. The row flagged receivesRemainingSpace
  // absorbs any rounding slack so the band always closes on the content foot.
  const ratioTotal = rows.reduce((sum, row) => sum + row.baseRatio, 0);
  const rowHeights = rows.map((row) => (row.baseRatio / ratioTotal) * bodyHeight);
  const rowTops: number[] = [];
  let y = bodyTop;
  for (const height of rowHeights) {
    rowTops.push(y);
    y += height;
  }

  const rectFor = (slot: UrduSlot): UrduRect => {
    const left = contentX + (slot.columnStart - 1) * (colWidth + gutter);
    const width = slot.columnSpan * colWidth + (slot.columnSpan - 1) * gutter;
    const rowIndex = slot.row - 1;
    const span = slot.rowSpan ?? 1;
    const top = rowTops[rowIndex];
    const height = rowHeights.slice(rowIndex, rowIndex + span).reduce((a, b) => a + b, 0);
    return { x: left, y: top, width, height };
  };

  const resolved: UrduResolvedSlot[] = [];
  const byStory = new Map<number, UrduResolvedSlot>();

  // Top-level slots first, so a nested slot can read its parent's rectangle.
  for (const slot of slots.filter((s) => !s.stackInto && !s.cutInto)) {
    const entry = { ...slot, rect: rectFor(slot) };
    resolved.push(entry);
    byStory.set(slot.storyNumber, entry);
  }

  for (const slot of slots.filter((s) => s.stackInto)) {
    const parent = byStory.get(slot.stackInto!.parentStoryNumber);
    if (!parent) continue;
    const splitY = parent.rect.y + parent.rect.height * slot.stackInto!.topFraction;
    const rect: UrduRect = {
      x: slot.columnSpan === parent.columnSpan ? parent.rect.x : rectFor(slot).x,
      y: splitY,
      width: slot.columnSpan === parent.columnSpan ? parent.rect.width : rectFor(slot).width,
      height: parent.rect.y + parent.rect.height - splitY,
    };
    const entry = { ...slot, rect };
    resolved.push(entry);
    byStory.set(slot.storyNumber, entry);
    // The parent keeps only the space above the split.
    parent.rect.height = splitY - parent.rect.y;
  }

  // Cut-ins last: the parent keeps its rectangle and gains a reserve.
  for (const slot of slots.filter((s) => s.cutInto)) {
    const parent = byStory.get(slot.cutInto!.parentStoryNumber);
    if (!parent) continue;
    const base = rectFor(slot);
    const top = parent.rect.y + parent.rect.height * slot.cutInto!.topFraction;
    const rect: UrduRect = {
      x: base.x,
      y: top,
      width: base.width,
      height: parent.rect.y + parent.rect.height - top,
    };
    const entry = { ...slot, rect };
    resolved.push(entry);
    byStory.set(slot.storyNumber, entry);
    parent.reserve = rect;
  }

  return {
    pageWidthPx: master.width * pxPerInch,
    pageHeightPx: master.height * pxPerInch,
    contentRect: {
      x: contentX,
      y: master.contentY * pxPerInch,
      width: contentW,
      height: master.contentHeight * pxPerInch,
    },
    mastheadRect: {
      // Edge to edge from the page top, matching how PageHeader draws it.
      x: 0,
      y: 0,
      width: master.width * pxPerInch,
      height: mastheadHeightIn * pxPerInch,
    },
    columnWidthPx: colWidth,
    gutterPx: gutter,
    slots: resolved.sort((a, b) => a.storyNumber - b.storyNumber),
  };
};

/**
 * Front-page resolver. Kept as its own name because the front is the only
 * page with a masthead band, and callers that mean "the front page" should
 * not have to remember which depth that is.
 */
export const resolveUrduFrontPage = resolveUrduPage;

/** Inside-page resolver: same grid, the thin folio band instead. */
export const resolveUrduInsidePage = (
  pxPerInch: number,
  master: UrduPageMaster = URDU_PAGE_MASTER,
  rows: UrduRowRhythm[] = URDU_INSIDE_7A_ROWS,
  slots: UrduSlot[] = URDU_INSIDE_7A_SLOTS,
) => resolveUrduPage(pxPerInch, master, rows, slots, URDU_INSIDE_HEADER_HEIGHT_IN);
