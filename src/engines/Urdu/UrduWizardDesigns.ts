import type { TemplateId } from "@/engines/TemplateLayout/TemplateTypes";
import { URDU_FRONT_LAYOUTS, URDU_INSIDE_LAYOUTS, URDU_NEW_FRONT_LAYOUTS, URDU_NEW_INSIDE_LAYOUTS, resolveUrduFrontPage, resolveUrduInsidePage } from "./UrduLayouts";

/**
 * The layout catalogues the wizard offers a cliffdemo1 Urdu session.
 *
 * cliffdemo1 prints in Urdu only, so offering the 23 Hindi front designs and
 * the 25 inside ones is offering 48 choices that all render through the same
 * Urdu slot grid — the picked Hindi geometry is discarded. This catalogue
 * replaces both, exactly as Youth UPDATE's own exclusive designs replace them
 * for that publisher.
 *
 * Each entry pairs an Urdu layout with a BACKING Hindi template. The wizard's
 * generation pipeline builds StoryFrames from a TemplateId, and drawUrduPage
 * then re-lays every one of them into the Urdu grid, so the only thing the
 * backing template actually contributes is the NUMBER of frames. Each is
 * therefore chosen to match its Urdu layout's story count and nothing else —
 * picking a backing template with fewer stories would leave Urdu slots empty.
 */

export type UrduWizardDesign = {
  /** The backing Hindi template, which supplies the frames. */
  id: TemplateId;
  /** The Urdu layout those frames are actually laid out in. */
  urduLayoutId: string;
  name: string;
  storyCount: number;
};

export const URDU_WIZARD_FRONT_DESIGNS: Array<UrduWizardDesign & { description: string }> = [
  ...URDU_NEW_FRONT_LAYOUTS.map((layout, index) => ({
    id: (["CliffFrontBannerLead9A", "CliffFront11A"] as TemplateId[])[index],
    urduLayoutId: layout.id, name: layout.name, storyCount: layout.storyCount,
    description: index === 0 ? "مرکزی خبر، بائیں جانب مختصر خبریں اور تصویری کالم" : "متوازن خبری خانے، تصویری خبریں اور نمایاں سیاہ خانہ",
  })),
  {
    id: "CliffFront8A",
    urduLayoutId: "UrduFront8A",
    name: "صفحہ اول — آٹھ خبریں",
    storyCount: 8,
    description:
      "مرکزی خبر دائیں جانب، ساتھ میں تصویر۔ درمیان میں دو نمایاں خبریں اور نیچے چار کالم کی پٹی۔ روزمرہ کے شمارے کا معیاری صفحہ اول۔",
  },
  {
    id: "CliffFrontSep15",
    urduLayoutId: "UrduFrontSep15",
    name: "صفحہ اول — دس خبریں",
    storyCount: 10,
    description:
      "زیادہ خبروں والا گنجان صفحہ: مرکزی خبر کے ساتھ دو ستون، بیچ میں چھوٹے خانے اور نیچے چوڑی پٹی۔ جس دن خبریں زیادہ ہوں۔",
  },
];

export const URDU_WIZARD_INSIDE_DESIGNS: Array<UrduWizardDesign & { category: "basic" | "advanced" }> = [
  ...URDU_NEW_INSIDE_LAYOUTS.map((layout, index) => ({
    id: (["IndianFront8B", "AdvancedSidebarFeature9A", "IndianFront10A", "IndianCity5A", "CliffFrontMosaic12A"] as TemplateId[])[index],
    urduLayoutId: layout.id, name: layout.name, storyCount: layout.storyCount, category: "basic" as const,
  })),
  {
    id: "CliffInsideSixColumn7A",
    urduLayoutId: "UrduInside7A",
    name: "اندرونی ۷ — لنگر",
    storyCount: 7,
    category: "basic",
  },
  {
    id: "IndianFront6A",
    urduLayoutId: "UrduInside6B",
    name: "اندرونی ۶ — بینر",
    storyCount: 6,
    category: "basic",
  },
  {
    id: "CliffInsideSixColumn8B",
    urduLayoutId: "UrduInside8C",
    name: "اندرونی ۸ — گنجان",
    storyCount: 8,
    category: "basic",
  },
  {
    id: "CliffInsideSixColumn7C",
    urduLayoutId: "UrduInside7D",
    name: "اندرونی ۷ — عمودی",
    storyCount: 7,
    category: "basic",
  },
  {
    /* A DIFFERENT seven-story backing template from UrduInside7A's. The picker
       keys its buttons on this id, so two designs sharing one made React
       collide the keys, marked both selected at once, and made the layout
       lookup in buildImportOptions always return the first — picking 7E
       silently rendered 7A. Backing ids must stay unique; a test enforces it. */
    id: "CliffInsideEightColumn7C",
    urduLayoutId: "UrduInside7E",
    name: "اندرونی ۷ — تصویری",
    storyCount: 7,
    category: "basic",
  },
];

/**
 * The Urdu layout a wizard choice means.
 *
 * The wizard's own state carries a TemplateId, because that is what the
 * generation pipeline takes. Two Urdu designs may share one backing template
 * (7A and 7E both need seven frames), so the reverse lookup is ambiguous by
 * template alone — callers pass the Urdu layout id they were given, and this
 * only validates it against the catalogue.
 */
export const isKnownUrduLayoutId = (value: string | undefined): boolean =>
  Boolean(value) &&
  (URDU_FRONT_LAYOUTS.some((l) => l.id === value) || URDU_INSIDE_LAYOUTS.some((l) => l.id === value));

/** Every backing template the Urdu catalogue depends on, for the tests. */
export const URDU_BACKING_TEMPLATE_IDS: TemplateId[] = [
  ...new Set([
    ...URDU_WIZARD_FRONT_DESIGNS.map((d) => d.id),
    ...URDU_WIZARD_INSIDE_DESIGNS.map((d) => d.id),
  ]),
];

/** Picker thumbnails use the Urdu geometry, never the backing Hindi shape. */
export const getUrduWizardPreviews = () => {
  return [...URDU_WIZARD_FRONT_DESIGNS, ...URDU_WIZARD_INSIDE_DESIGNS].map(design => {
    const front = URDU_FRONT_LAYOUTS.find(layout => layout.id === design.urduLayoutId);
    const layout = front ?? URDU_INSIDE_LAYOUTS.find(layout => layout.id === design.urduLayoutId)!;
    const page = (front ? resolveUrduFrontPage : resolveUrduInsidePage)(100, undefined, layout.rows, layout.slots);
    return [design.id, page.slots.map(slot => ({
      storyNumber: slot.storyNumber,
      left: `${slot.rect.x / page.pageWidthPx * 100}%`, top: `${slot.rect.y / page.pageHeightPx * 100}%`,
      width: `${slot.rect.width / page.pageWidthPx * 100}%`, height: `${slot.rect.height / page.pageHeightPx * 100}%`,
      background: slot.inverse ? "#111111" : slot.tint ?? "#ffffff",
      color: slot.inverse ? "#ffffff" : "#222222",
    }))] as const;
  });
};
