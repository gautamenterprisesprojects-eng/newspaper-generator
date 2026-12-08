import {nativeTextOverride} from "@/lib/sandbox/nativeTextOverride";
import { isCompactEnglishIndianInsidePage, ENGLISH_INDIAN_INSIDE_ROW_GAP_PT, keepsIndianFront8BImageFrame } from "@/engines/TemplateLayout/EnglishIndianInsidePolicy";
import { adaptReferenceReplacement } from "@/engines/ReferenceEditing/ReferenceEditingNewswire";
import { isReferenceTemplate, recordReferenceEdit, recordReferenceResize, referenceMinimumSize } from "@/engines/ReferenceEditing/ReferenceEditingModel";
import { create } from "zustand";
import { prototypeArticle } from "@/data/prototypeArticle";
import { applySandboxSlot, artworkData, decorationSources } from "@/lib/sandbox/runtime";
import type { RuntimeLayout, RuntimeSlot } from "@/lib/sandbox/types";
import {
  addAdvertisement,
  autoPlaceAdvertisements,
  createAdvertisementFrame,
  placeAdvertisementInFrame,
  replaceAdvertisementArtwork,
  updateAdvertisementStatus,
} from "@/engines/AdvertisementManager/AdvertisementManagerEngine";
import type { AdvertisementBookingInput } from "@/engines/AdvertisementManager/AdvertisementManagerTypes";
import {
  buildPageAdvertisementsLayout,
  type PageAdvertisement,
} from "@/engines/AdvertisementManager/PageAdvertisementPlacement";
import {
  createAssetRecord,
  deleteAsset as deleteDocumentAsset,
  importAssets as importDocumentAssets,
  placeAssetInFrame,
  relinkAsset as relinkDocumentAsset,
  setAssetLinkStatus,
} from "@/engines/AssetManager/AssetManagerEngine";
import type { AssetImportDescriptor } from "@/engines/AssetManager/AssetManagerTypes";
import { cloneRichText, normalizeRichText, richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import {
  addPage,
  createArticleDataFromStoryObject,
  createDocumentFromStoryFrames,
  deleteFrame,
  deletePage,
  duplicateFrame,
  duplicatePage,
  getStoryFramesForPage,
  movePage,
  setDocumentCanvasMode,
  updatePageProperties,
  updateDocumentPageFromStoryFrames,
} from "@/engines/DocumentEngine/DocumentEngine";
import {
  groupFrames,
  moveFrameBefore,
  reorderFrameLayer,
  ungroupFrames,
  updateFrameProperties as updateFrameManagerProperties,
} from "@/engines/FrameManager/FrameManagerEngine";
import {
  applyMasterToPage,
  createMasterPage as createDocumentMasterPage,
  deleteMasterPage as deleteDocumentMasterPage,
  detachMasterFromPage,
  duplicateMasterPage as duplicateDocumentMasterPage,
  overrideMasterElementOnPage,
  renameMasterPage as renameDocumentMasterPage,
} from "@/engines/MasterPage/MasterPageEngine";
import { normalizeContainerStyles } from "@/engines/ContainerBackground/ContainerBackgroundEngine";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { createDefaultCaptionData } from "@/engines/CaptionStyling/CaptionStylingEngine";
import { composeEditorialPage } from "@/engines/EditorialPageComposer/EditorialPageComposer";
import {
  ARTICLE_SIZE_CLASS_CONFIG,
  classifyArticles,
  estimateStoryWordCapacity,
  getClassWordCapacity,
} from "@/engines/EditorialLayoutQuality/EditorialSpaceOptimizer";
import { generateTemplateLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";
import { CLIFF_DUAL_SECTION_ID, CLIFF_DUAL_SECTION_MASTER, CLIFF_DUAL_SECTION_BOUNDS, getCliffDualSectionBounds, CLIFF_DUAL_SECTION_DEFAULTS, prepareCliffDualSectionStory, assignCliffSectionArticles } from "@/engines/TemplateLayout/CliffDualSection";
import { SWADESH_PLAIN_NINE_ID, SWADESH_PLAIN_NINE_MASTER, SWADESH_PLAIN_NINE_BOUNDS, prepareSwadeshPlainNineStory } from "@/engines/TemplateLayout/SwadeshPlainNine";
import { getSlotInset, getTemplateColumnCount } from "@/engines/TemplateLayout/TemplateRegistry";
import type { TemplateId } from "@/engines/TemplateLayout/TemplateTypes";
import { BHOPAL_PAGE2_ID, BHOPAL_PAGE2_MASTER } from "@/engines/BhopalPage2/BhopalPage2Geometry";
import { prepareBhopalPage2Story } from "@/engines/BhopalPage2/BhopalPage2Story";
import { SWADESH_PAGE3_ID, SWADESH_PAGE3_MASTER } from "@/engines/SwadeshPage3/SwadeshPage3Geometry";
import { SWADESH_PAGE5_ID, SWADESH_PAGE5_MASTER } from "@/engines/SwadeshPage5/SwadeshPage5Geometry";
import { SWADESH_PAGE6_ID, SWADESH_PAGE6_MASTER } from "@/engines/SwadeshPage6/SwadeshPage6Geometry";
import { SWADESH_PAGE1_ID, SWADESH_PAGE1_MASTER } from "@/engines/SwadeshPage1/SwadeshPage1Geometry";
import { SHABD_PAGE2_ID, SHABD_PAGE2_MASTER, SHABD_PAGE2_SLOTS } from "@/engines/ShabdPage2/ShabdPage2Geometry";
import { prepareShabdPage2Story, selectShabdPage2Headline } from "@/engines/ShabdPage2/ShabdPage2Story";
import { SHABD_PAGE3_ID, SHABD_PAGE3_MASTER, SHABD_PAGE3_SLOTS } from "@/engines/ShabdPage3/ShabdPage3Geometry";
import { prepareShabdPage3Story, selectShabdPage3Headline } from "@/engines/ShabdPage3/ShabdPage3Story";
import { SHABD_PAGE4_ID, SHABD_PAGE4_MASTER, SHABD_PAGE4_SLOTS } from "@/engines/ShabdPage4/ShabdPage4Geometry";
import { prepareShabdPage4Story, selectShabdPage4Headline, selectShabdPage4Body } from "@/engines/ShabdPage4/ShabdPage4Story";
import { SHABD_PAGE5_ID, SHABD_PAGE5_MASTER, SHABD_PAGE5_SLOTS } from "@/engines/ShabdPage5/ShabdPage5Geometry";
import { prepareShabdPage5Story, selectShabdPage5Headline, selectShabdPage5Body, prepareShabdPage5Newswire, selectShabdPage5Topics } from "@/engines/ShabdPage5/ShabdPage5Story";
import { SHABD_PAGE6_ID, SHABD_PAGE6_MASTER, SHABD_PAGE6_SLOTS } from "@/engines/ShabdPage6/ShabdPage6Geometry";
import { prepareShabdPage6Story, selectShabdPage6Headline, selectShabdPage6Body, selectShabdPage6Topics, prepareShabdPage6Newswire } from "@/engines/ShabdPage6/ShabdPage6Story";
import { SHABD_PAGE7_ID, SHABD_PAGE7_MASTER, SHABD_PAGE7_SLOTS } from "@/engines/ShabdPage7/ShabdPage7Geometry";
import { prepareShabdPage7Story, selectShabdPage7Headline, selectShabdPage7Body, selectShabdPage7Topics, prepareShabdPage7Newswire } from "@/engines/ShabdPage7/ShabdPage7Story";
import { SHABD_PAGE8_ID, SHABD_PAGE8_MASTER, SHABD_PAGE8_SLOTS } from "@/engines/ShabdPage8/ShabdPage8Geometry";
import { prepareShabdPage8Story, selectShabdPage8Headline, selectShabdPage8Body, selectShabdPage8Topics, prepareShabdPage8Newswire } from "@/engines/ShabdPage8/ShabdPage8Story";
import { SHABD_PAGE1_ID, SHABD_PAGE1_MASTER, SHABD_PAGE1_SLOTS } from "@/engines/ShabdPage1/ShabdPage1Geometry";
import { prepareShabdPage1Story, selectShabdPage1Headline, selectShabdPage1Body, selectShabdPage1Topics, prepareShabdPage1Newswire } from "@/engines/ShabdPage1/ShabdPage1Story";
import { SWADESH_PAGE8_ID, SWADESH_PAGE8_MASTER } from "@/engines/SwadeshPage8/SwadeshPage8Geometry";
import { SWADESH_PAGE7_ID, SWADESH_PAGE7_MASTER } from "@/engines/SwadeshPage7/SwadeshPage7Geometry";
import { createSwadeshPage1Copy, prepareSwadeshPage1Story, selectSwadeshPage1Headline } from "@/engines/SwadeshPage1/SwadeshPage1Story";
import { createSwadeshPage8Copy, prepareSwadeshPage8Story, selectSwadeshPage8Headline } from "@/engines/SwadeshPage8/SwadeshPage8Story";
import { createSwadeshPage7Copy, prepareSwadeshPage7Story, selectSwadeshPage7Headline } from "@/engines/SwadeshPage7/SwadeshPage7Story";
import { fitSwadeshPage1Newswire } from "@/engines/SwadeshPage1/fitSwadeshPage1Newswire";
import { fitSwadeshPage8Newswire } from "@/engines/SwadeshPage8/fitSwadeshPage8Newswire";
import { fitSwadeshPage7Newswire } from "@/engines/SwadeshPage7/fitSwadeshPage7Newswire";
import { createSwadeshPage6Copy, prepareSwadeshPage6Story, selectSwadeshPage6Headline } from "@/engines/SwadeshPage6/SwadeshPage6Story";
import { fitSwadeshPage6Newswire } from "@/engines/SwadeshPage6/fitSwadeshPage6Newswire";
import { createSwadeshPage5Copy, prepareSwadeshPage5Story, selectSwadeshPage5Headline } from "@/engines/SwadeshPage5/SwadeshPage5Story";
import { createSwadeshPage3Copy, prepareSwadeshPage3Story, selectSwadeshPage3Headline } from "@/engines/SwadeshPage3/SwadeshPage3Story";
import { SWADESH_PAGE4_ID, SWADESH_PAGE4_MASTER } from "@/engines/SwadeshPage4/SwadeshPage4Geometry";
import { createSwadeshPage4Copy, prepareSwadeshPage4Story, selectSwadeshPage4Headline } from "@/engines/SwadeshPage4/SwadeshPage4Story";
import { applyPage4Horoscope as applyPage4DailyHoroscope, type Page4HoroscopePayload } from "@/engines/SwadeshPage4/SwadeshPage4Rail";
import {
  selectOptimisticNewswireWordTier,
  determineInternalTextColumnCount as computePhysicalTextColumns,
} from "@/engines/CustomLayoutGenerator";
import {
  shouldApplyEditorialHeadlineStyle,
  createStyledHeadlineRichText,
} from "@/engines/EditorialDesignEngine/EditorialHeadlineStylingEngine";
import {
  convertColorToLightTintRgba,
  convertColorToTintBorder,
} from "@/engines/EditorialDesignEngine/EditorialBackgroundTintEngine";
import {
  BOXED_STYLE_SPEC,
  selectStoryVisualStyle,
  type StoryVisualStyle,
} from "@/engines/EditorialDesignEngine/StoryVisualStyleEngine";

import {
  createCompositionSessionManager,
  createGeometrySnapshot,
} from "@/engines/CompositionSession";
import {
  frontHeaderLayouts,
  activateHeaderSet,
  deleteHeaderSet,
  duplicateActiveHeaderSet,
  exportActiveHeaderSetJson,
  importHeaderSetJson,
  insideHeaderLayouts,
  normalizeHeaderSystemState,
  FRONT_HEADER_HEIGHT_PT,
  INSIDE_HEADER_HEIGHT_PT,
  removePageHeaderOverride,
  removeSectionHeaderOverride,
  renameHeaderSet,
  resolveHeaderReservedContentBounds,
  saveHeaderSetAs,
  setActiveHeaderHidden,
  setActiveHeaderLocked,
  setDefaultHeaderSet,
  resetActiveHeaderLayouts,
  setPageInsideHeaderOverride,
  setSectionInsideHeaderOverride,
} from "@/engines/HeaderSystem";
import { YOUTH_UPDATE_MASTHEAD_HEIGHT_PT, YOUTH_UPDATE_COLORS } from "@/engines/MasterPage/YouthUpdateMastheadGeometry";
import {
  YOUTH_UPDATE_INSIDE_HEADER_ONLY_RESERVED_HEIGHT_PT,
  YOUTH_UPDATE_INSIDE_RESERVED_HEIGHT_PT,
} from "@/engines/MasterPage/YouthUpdateInsideHeaderGeometry";
import {
  EDITOR_RAIL_FRONT_TEMPLATE_ID,
  isYouthUpdateFrontTemplateId,
  isYouthUpdateHeaderOnlyInsideTemplateId,
  isYouthUpdateInsideTemplateId,
} from "@/engines/MasterPage/YouthUpdateConfig";
import { EDITOR_RAIL_FRONT_THEME } from "@/engines/MasterPage/EditorRailFrontGeometry";
import { useYouthUpdateInsideRailStore } from "@/store/youthUpdateInsideRailStore";
import { useYouthUpdateInsideTeaserLiveStore } from "@/store/youthUpdateInsideTeaserLiveStore";
import { commitLayoutSolution } from "@/engines/LayoutTransactionEngine/LayoutCommitEngine";
import { analyzeLayoutSnapshot } from "@/engines/LayoutTransactionEngine/LayoutSnapshotAnalyzer";
import { buildLayoutSolution } from "@/engines/LayoutTransactionEngine/TransactionBuilder";
import {
  createLiveResizeController,
  type LiveResizeHandle,
  type LiveResizePointer,
} from "@/engines/LayoutTransactionEngine/LiveResizeController";
import { runLayoutKernelShadowResize } from "@/engines/LayoutTransactionEngine/LayoutKernelAdapter";
import type { PreviewDrawCommand } from "@/engines/LayoutTransactionEngine/PreviewRenderer";
import { normalizeParagraphTypography } from "@/engines/ParagraphTypography/ParagraphTypographyEngine";
import { createColumnGrid } from "@/engines/PageMaster/ColumnGridEngine";
import {
  createCleanDirtyFlags,
  mergeDirtyFlags,
} from "@/engines/IncrementalComposition/IncrementalCompositionEngine";
import {
  getDefaultStoryColumnSpan,
} from "@/engines/StorySpan/StorySpanEngine";
import { getDefaultStoryTypographySettings } from "@/engines/StoryHierarchy/StoryHierarchyEngine";
import { rebalanceStorySpans } from "@/engines/StorySpan/StorySpanRebalanceEngine";
import {
  findStoryPlacement,
  getDefaultStorySize,
} from "@/engines/StoryPlacementEngine/StoryPlacementEngine";
import {
  applyStyle,
  clearStyleOverrides,
  createStyle,
  deleteStyle,
  duplicateStyle,
  exportStyles,
  importStyles,
  markStyleOverride,
  renameStyle,
  updateStyle,
} from "@/engines/StyleManager/StyleManagerEngine";
import type { StyleCreateInput, StyleExportFormat, StyleImportFormat, StyleUpdateInput } from "@/engines/StyleManager/StyleManagerTypes";
import { generateModularStoryLayout, generateRandomStoryLayout } from "@/engines/TemplateLayout/TemplateLayoutEngine";

import type {
  ArticleBoxModel,
  ArticleCompositionSettings,
  FrontPageArticleStyle,
  EditorialPageArticleStyle,
  ArticleData,
  CaptionPosition,
  EditorEditingMode,
  EditorObjectType,
  EditorSelectedObject,
  Point,
  EditorSelectionBounds,
  EditorTextRange,
  Size,
  StoryColumnSpan,
  StoryFrame,
  StoryFrameId,
  StoryDirtyFlags,
  StoryImageCropSettings,
  StoryImageSettings,
  StoryTypographySettings,
  TypographyEditingScope,
} from "@/types/editor";
import type { HeaderLayoutKind, InsideHeaderLayoutKind, PublicationProfile } from "@/types/header";
import type {
  EditionCanvasMode,
  EditionPageColorLabel,
  EditionPageStatus,
  NewspaperAsset,
  NewspaperAssetId,
  NewspaperAdvertisementId,
  NewspaperAdvertisementStatus,
  NewspaperDocument,
  NewspaperFrameId,
  NewspaperMasterPageId,
  NewspaperMasterElementId,
  NewspaperPageId,
  NewspaperPageObject,
  NewspaperStyleId,
  NewspaperStoryObject,
} from "@/types/document";
import { DEFAULT_PAGE_MASTER } from "@/types/page";
import {
  cleanNewswireText,
  ensureEndsWithFullStop,
  getLocalizedArticleContent,
  getSlotLanguage,
  hasMeaningfulLocalizedContent,
  getPaletteHeadlineAccent,
  normalizeArticleBodyText,
  trimToNearestFullStop,
  type ArticleLanguage,
  type NewswireSubheadingPreset,
  type NewswireStory,
  type PageLanguageMode,
} from "@/lib/newswire";
import type { RichTextDocument } from "@/types/RichText";
import type { PageKind, PageType } from "@/types/page";
import { clamp, snapPoint, snapSize, snapValue } from "@/utils/grid";
/* Urdu-only sentence terminator. The shared ensureEndsWithFullStop appends a
   Devanagari danda to Urdu text, because detectScript resolves a 0>=0 tie as
   Devanagari. Called solely from the Urdu branch below. */
import { urduEnsureEndsWithFullStop } from "@/engines/Urdu/UrduText";
import { URDU_NEW_FRONT_LAYOUTS, URDU_NEW_INSIDE_LAYOUTS } from "@/engines/Urdu/UrduLayouts";
import { POINTS_PER_INCH } from "@/utils/page";
import {
  getAuthorRailReservation,
  isEditorialAuthorSlot,
} from "@/engines/MasterPage/AuthorBlockGeometry";
// Editorial-page-only styling. Read exclusively under `pageKind === "editorial"`
// branches, so nothing here can reach a front-page or inside-page layout.
import {
  EDITORIAL_ARTICLE_STYLE,
  EDITORIAL_COLOURS,
  EDITORIAL_FILL_MIN_COLUMN_SPAN,
  EDITORIAL_FILL_TO_FOOT,
  EDITORIAL_FILL_WORD_TIER,
  EDITORIAL_IMAGE,
  EDITORIAL_MIDDLE_BAND_TOP_FRACTION,
  getEditorialTextColumnCount,
} from "@/engines/MasterPage/EditorialPageStyle";

const MIN_STORY_SIZE: Size = {
  width: 180,
  height: 240,
};

const toPoints = (inches: number) => inches * POINTS_PER_INCH;

const PAGE_BOUNDS = {
  width: toPoints(DEFAULT_PAGE_MASTER.width),
  height: toPoints(DEFAULT_PAGE_MASTER.height),
};

const PAGE_RECT = {
  x: 0,
  y: 0,
  width: PAGE_BOUNDS.width,
  height: PAGE_BOUNDS.height,
};
const liveResizeController = createLiveResizeController();
let multiSelectionSessionManager = createCompositionSessionManager({
  idPrefix: "multi-selection",
});

type HeaderDocumentTransaction = {
  id: string;
  label: string;
  before: NewspaperDocument;
  after: NewspaperDocument;
};

type HeaderDocumentHistory = {
  transactions: HeaderDocumentTransaction[];
  cursor: number;
  maxEntries: number;
};

const headerDocumentHistory: HeaderDocumentHistory = {
  transactions: [],
  cursor: -1,
  maxEntries: 100,
};

/** Draft restore starts a new editing session; undo must never reach the replaced document. */
export const resetEditorDraftRuntime = () => {
  headerDocumentHistory.transactions = [];
  headerDocumentHistory.cursor = -1;
  multiSelectionSessionManager = createCompositionSessionManager({ idPrefix: "multi-selection" });
};

const pushHeaderDocumentTransaction = (
  label: string,
  before: NewspaperDocument,
  after: NewspaperDocument,
) => {
  if (JSON.stringify(before.headerSystem) === JSON.stringify(after.headerSystem) && JSON.stringify(before.assets) === JSON.stringify(after.assets)) {
    return;
  }

  const retained = headerDocumentHistory.transactions.slice(0, headerDocumentHistory.cursor + 1);

  headerDocumentHistory.transactions = [
    ...retained,
    {
      id: `header-tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      before,
      after,
    },
  ].slice(-headerDocumentHistory.maxEntries);
  headerDocumentHistory.cursor = headerDocumentHistory.transactions.length - 1;
};

const undoHeaderDocumentTransaction = () => {
  if (headerDocumentHistory.cursor < 0) {
    return null;
  }

  const transaction = headerDocumentHistory.transactions[headerDocumentHistory.cursor];
  headerDocumentHistory.cursor -= 1;

  return transaction;
};

const redoHeaderDocumentTransaction = () => {
  const nextCursor = headerDocumentHistory.cursor + 1;

  if (nextCursor >= headerDocumentHistory.transactions.length) {
    return null;
  }

  headerDocumentHistory.cursor = nextCursor;

  return headerDocumentHistory.transactions[nextCursor];
};

const commitHeaderDocumentChange = (
  label: string,
  before: NewspaperDocument,
  after: NewspaperDocument,
) => {
  pushHeaderDocumentTransaction(label, before, after);

  return {
    document: after,
    placementWarning: label,
  };
};

const isDebugSmartLayoutEnabled = () =>
  typeof process !== "undefined" &&
  process.env.NEXT_PUBLIC_DEBUG_SMART_LAYOUT === "true" &&
  typeof console !== "undefined" &&
  typeof console.debug === "function";

const logSmartResize = (stage: string, payload: Record<string, unknown> | (() => Record<string, unknown>)) => {
  if (isDebugSmartLayoutEnabled()) {
    console.debug(`[SmartLayout:smart-resize] ${stage}`, typeof payload === "function" ? payload() : payload);
  }
};

const logSmartDelete = (stage: string, payload: Record<string, unknown> | (() => Record<string, unknown>)) => {
  if (isDebugSmartLayoutEnabled()) {
    console.debug(`[SmartLayout:smart-delete] ${stage}`, typeof payload === "function" ? payload() : payload);
  }
};

const CONTENT_BOUNDS = {
  x: toPoints(DEFAULT_PAGE_MASTER.contentX),
  y: toPoints(DEFAULT_PAGE_MASTER.contentY),
  width: toPoints(DEFAULT_PAGE_MASTER.contentWidth),
  height: toPoints(DEFAULT_PAGE_MASTER.contentHeight),
};

/**
 * Content box a generated page is laid out inside.
 *
 * A front page carries the ~6.1cm masthead band across the top, so its stories
 * have to start below it. Inside pages keep the box they have always used —
 * their thin folio strip fits inside the existing top margin.
 */
/**
 * Air between the foot of the folio strip and the first story on an INSIDE page.
 *
 * The strip's artwork runs to its own edge, so without this the first headline
 * begins on the pixel the band ends — the kicker printed hard against the red.
 *
 * 10pt. Copying the front page's own figure (18.6pt) was wrong: that clearance
 * follows a 172.8pt decorative masthead, where it reads as the foot of the
 * band. The inside strip is only 54pt, so the same gap is a third of the
 * strip's own height again and opens a hole between the folio and the first
 * headline. The gap has to be judged against the band it follows, not copied
 * from a much taller one.
 *
 * Inside pages only — the front page's and the editorial page's figures are
 * left exactly as they were.
 */
const PAGE_HEADER_CLEARANCE_PT = 4;

/**
 * Copy requested for a news box, and the width at which the boost applies.
 *
 * Mirrors the editorial page's own figures, so a box of a given width is asked
 * for the same amount of copy whichever page it sits on.
 */
const NEWS_FILL_WORD_TIER = 1000;
const NEWS_FILL_MIN_COLUMN_SPAN = 2;

const AKHAND_EDITORIAL_5A_TEMPLATE_ID: TemplateId = "AkhandEditorial5A";
const AKHAND_EDITORIAL_5A_BOUNDS = {
  // x/width used to be their own hardcoded 36/864 instead of CONTENT_BOUNDS'
  // 18/900 -- the header (drawn from CONTENT_BOUNDS.x, same as every other
  // template) sits 18pt further left and 18pt further right than this box
  // did, which is exactly the "header and body don't line up, only on this
  // layout" the user saw. Referencing CONTENT_BOUNDS directly instead of a
  // second hardcoded copy means the two can never drift apart again.
  x: CONTENT_BOUNDS.x,
  // y was 46 -- too tight a gap under the masthead, the first row of boxes
  // visibly touched the header. Bumped by 14pt and height trimmed by the
  // same amount so the content area's bottom edge (y + height) stays put --
  // this only opens breathing room at the top, doesn't shrink or shift the
  // page foot.
  y: 60,
  width: CONTENT_BOUNDS.width,
  height: 1388,
};
const AKHAND_EDITORIAL_5A_SLOT_STYLES: Record<number, { fill: string; border: string; headline: string }> = {
  1: { fill: "#fff5f2", border: "#cc0010", headline: "#c8102e" },
  2: { fill: "#fff5cd", border: "#4d4dff", headline: "#155f9d" },
  3: { fill: "#f9e7fd", border: "#0000ff", headline: "#111111" },
  4: { fill: "#f3fae9", border: "#ffcc00", headline: "#188038" },
  5: { fill: "#eff9fc", border: "#cc0010", headline: "#111111" },
};
const CLIFF_EIGHT_COLUMN_SLOT_STYLE_SEQUENCE = [
  AKHAND_EDITORIAL_5A_SLOT_STYLES[1],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[2],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[3],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[4],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[5],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[1],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[2],
  AKHAND_EDITORIAL_5A_SLOT_STYLES[3],
] as const;

const CLIFF_INSIDE_SIX_COLUMN_TEMPLATE_IDS = new Set<TemplateId>([
  "CliffInsideSixColumn7A",
  "CliffInsideSixColumn8B",
  "CliffInsideSixColumn7C",
  "CliffInsideSixColumn8D",
]);

const CLIFF_INSIDE_SIX_COLUMN_FILL_SEQUENCES: Record<string, readonly string[]> = {
  CliffInsideSixColumn7A: [
    "#fff5f2",
    "#eff9fc",
    "#fff5cd",
    "#f9e7fd",
    "#f3fae9",
    "#fff5f2",
    "#eff9fc",
  ],
  CliffInsideSixColumn8B: [
    "#eff9fc",
    "#fff5cd",
    "#f3fae9",
    "#fff5f2",
    "#f9e7fd",
    "#eff9fc",
    "#fff5cd",
    "#f3fae9",
  ],
  CliffInsideSixColumn7C: [
    "#f3fae9",
    "#fff5f2",
    "#eff9fc",
    "#fff5cd",
    "#f9e7fd",
    "#f3fae9",
    "#fff5f2",
  ],
  CliffInsideSixColumn8D: [
    "#f9e7fd",
    "#f3fae9",
    "#fff5f2",
    "#eff9fc",
    "#fff5cd",
    "#f9e7fd",
    "#f3fae9",
    "#eff9fc",
  ],
};

const AKHAND_VICHAR_MANTHAN_6A_TEMPLATE_ID: TemplateId = "AkhandVicharManthan6A";
// Story 1 (मप्र) and 2/5 (the two author-rail pieces) keep the page's plain
// ground -- only the boxes that print with their own tint on the real page
// get an entry here. Story 7 (राशिफल, nested into story 6's foot) is left
// off too: its container is irrelevant once parseRashifalReadings swaps
// its content for the grid.
const AKHAND_VICHAR_MANTHAN_6A_SLOT_STYLES: Record<number, { fill: string; border: string; headline: string }> = {
  3: { fill: "#f6ecd9", border: "#8a1f2b", headline: "#111111" }, // सुनी सुनाई -- cream ground, maroon rule
  4: { fill: "#ffffff", border: "#231f20", headline: "#111111" }, // नमो घाट + बात मुद्दे की, merged -- plain ink border
  6: { fill: "#f7dde1", border: "#d9b7c2", headline: "#111111" }, // आध्यात्मिक ज्ञान -- rose ground, no header bar
};
/**
 * Vichar Manthan in English.
 *
 * The page was traced off a Hindi print PDF and every box was tuned against
 * Devanagari copy, which sets far shorter for the same story. Run in English,
 * boxes 2 and 5 still print correctly (they are the only two that state their
 * own headline size), while the rest go wrong in three separate ways. These
 * constants name the boxes each correction applies to; every one of them is
 * gated on `language === "english"` at the point of use, so a Hindi page
 * reaches none of this code.
 *
 *  • The four one-column boxes (1/3/4/6) title themselves with the wire
 *    record's THIRD subheading instead of its headline. `/delivery/news`
 *    ships three per story, shortest last ("Quitting smoking is the only
 *    viable option" against a headline of "Is it safe to smoke one cigarette
 *    a day? Understanding the impact on heart health"). A headline that long
 *    hits composeArticleBox's SINGLE_COLUMN_HEADLINE_MAX_WORDS truncation and
 *    prints as "Is it safe to smoke one cigarette a" -- a title cut mid-phrase.
 *    Hindi headlines fit those boxes whole, so they never reach the truncation.
 *  • The same four boxes carry a photo directly under the title, and the
 *    editorial page reclaims the headline's trailing leading, so the title
 *    sat on the picture's top edge. They take explicit clearance instead.
 *  • Box 7 is the राशिफल grid in Hindi, so in Hindi no headline prints there
 *    at all. In English an ordinary wire story lands in a 5-column box deep
 *    enough to score "hero" in the headline hierarchy (48-72pt) and printed a
 *    two-row headline taller than the copy under it. It is held to one row and
 *    set in a ruled box, the way a real editorial page banners its foot.
 */
const AKHAND_VICHAR_MANTHAN_6A_NARROW_SLOTS = [1, 3, 4, 6];
const AKHAND_VICHAR_MANTHAN_6A_FOOT_SLOT = 7;
// Enough to clear a photo set immediately under the title. The narrow boxes
// reclaim their headline's trailing leading (headlineTrailingLeadingTrim), so
// without this the title's descenders sit on the picture's top edge.
const AKHAND_VICHAR_MANTHAN_6A_NARROW_TITLE_CLEARANCE = 7;
// The foot band's ruled headline box: the page's own cream ground and maroon
// rule, the same pair सुनी सुनाई (story 3) already prints with above it.
const AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX = {
  background: "#f6ecd9",
  border: "#8a1f2b",
  borderWidth: 1.2,
};

const AKHAND_EDITORIAL_IMAGE_PLACEHOLDER_URL =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22800%22%20height%3D%22520%22%20viewBox%3D%220%200%20800%20520%22%3E%3Crect%20width%3D%22800%22%20height%3D%22520%22%20fill%3D%22%23dfddd6%22%2F%3E%3Crect%20x%3D%2220%22%20y%3D%2220%22%20width%3D%22760%22%20height%3D%22480%22%20fill%3D%22none%22%20stroke%3D%22%23b9b5aa%22%20stroke-width%3D%226%22%2F%3E%3Ctext%20x%3D%22400%22%20y%3D%22278%22%20text-anchor%3D%22middle%22%20font-family%3D%22Arial%2C%20sans-serif%22%20font-size%3D%2256%22%20letter-spacing%3D%228%22%20fill%3D%22%236b665c%22%3EIMAGE%3C%2Ftext%3E%3C%2Fsvg%3E";

const createAkhandEditorialContainerStyle = (fill: string, border: string) => ({
  mode: "frame" as const,
  frameMode: "frame" as const,
  contentHorizontalAlignment: "left" as const,
  contentVerticalAlignment: "top" as const,
  minimumFrameHeight: 0,
  minimumFrameWidth: 0,
  autoFrameHeight: true,
  framePaddingTop: 0,
  framePaddingBottom: 0,
  framePaddingLeft: 0,
  framePaddingRight: 0,
  frameBorderWidth: 0,
  frameBorderColor: "transparent",
  frameBorderStyle: "solid" as const,
  frameBackgroundColor: fill,
  frameRadius: 0,
  frameOpacity: 1,
  containerPaddingTop: 0,
  containerPaddingBottom: 0,
  containerPaddingLeft: 0,
  containerPaddingRight: 0,
  containerBorderRadius: 5,
  containerBorderWidth: 1.5,
  containerBorderColor: border,
  containerBackgroundColor: fill,
  containerOpacity: 1,
});

const createFillOnlyArticleContainerStyle = (fill: string) => ({
  mode: "frame" as const,
  frameMode: "frame" as const,
  contentHorizontalAlignment: "left" as const,
  contentVerticalAlignment: "top" as const,
  minimumFrameHeight: 0,
  minimumFrameWidth: 0,
  autoFrameHeight: true,
  framePaddingTop: 0,
  framePaddingBottom: 0,
  framePaddingLeft: 0,
  framePaddingRight: 0,
  frameBorderWidth: 0,
  frameBorderColor: "transparent",
  frameBorderStyle: "solid" as const,
  frameBackgroundColor: fill,
  frameRadius: 0,
  frameOpacity: 1,
  containerPaddingTop: 0,
  containerPaddingBottom: 0,
  containerPaddingLeft: 0,
  containerPaddingRight: 0,
  containerBorderRadius: 5,
  containerBorderWidth: 0,
  containerBorderColor: "transparent",
  containerBackgroundColor: fill,
  containerOpacity: 1,
});

const getPageKindContentBounds = (
  pageKind: PageKind | undefined,
  templateId?: TemplateId,
  insideHeaderHeightOverridePt?: number,
) => {
  if (templateId === CLIFF_DUAL_SECTION_ID) return getCliffDualSectionBounds(insideHeaderHeightOverridePt);
  if (templateId === SWADESH_PLAIN_NINE_ID) return { ...SWADESH_PLAIN_NINE_BOUNDS };
  if (templateId === SWADESH_PAGE4_ID) return {
    x: SWADESH_PAGE4_MASTER.contentX * 72, y: SWADESH_PAGE4_MASTER.contentY * 72,
    width: SWADESH_PAGE4_MASTER.contentWidth * 72, height: SWADESH_PAGE4_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE1_ID) return {
    x: SWADESH_PAGE1_MASTER.contentX * 72, y: SWADESH_PAGE1_MASTER.contentY * 72,
    width: SWADESH_PAGE1_MASTER.contentWidth * 72, height: SWADESH_PAGE1_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE2_ID) return {
    x: SHABD_PAGE2_MASTER.contentX * 72, y: SHABD_PAGE2_MASTER.contentY * 72,
    width: SHABD_PAGE2_MASTER.contentWidth * 72, height: SHABD_PAGE2_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE3_ID) return {
    x: SHABD_PAGE3_MASTER.contentX * 72, y: SHABD_PAGE3_MASTER.contentY * 72,
    width: SHABD_PAGE3_MASTER.contentWidth * 72, height: SHABD_PAGE3_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE4_ID) return {
    x: SHABD_PAGE4_MASTER.contentX * 72, y: SHABD_PAGE4_MASTER.contentY * 72,
    width: SHABD_PAGE4_MASTER.contentWidth * 72, height: SHABD_PAGE4_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE5_ID) return {
    x: SHABD_PAGE5_MASTER.contentX * 72, y: SHABD_PAGE5_MASTER.contentY * 72,
    width: SHABD_PAGE5_MASTER.contentWidth * 72, height: SHABD_PAGE5_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE6_ID) return {
    x: SHABD_PAGE6_MASTER.contentX * 72, y: SHABD_PAGE6_MASTER.contentY * 72,
    width: SHABD_PAGE6_MASTER.contentWidth * 72, height: SHABD_PAGE6_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE7_ID) return {
    x: SHABD_PAGE7_MASTER.contentX * 72, y: SHABD_PAGE7_MASTER.contentY * 72,
    width: SHABD_PAGE7_MASTER.contentWidth * 72, height: SHABD_PAGE7_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE8_ID) return {
    x: SHABD_PAGE8_MASTER.contentX * 72, y: SHABD_PAGE8_MASTER.contentY * 72,
    width: SHABD_PAGE8_MASTER.contentWidth * 72, height: SHABD_PAGE8_MASTER.contentHeight * 72,
  };
  if (templateId === SHABD_PAGE1_ID) return {
    x: SHABD_PAGE1_MASTER.contentX * 72, y: SHABD_PAGE1_MASTER.contentY * 72,
    width: SHABD_PAGE1_MASTER.contentWidth * 72, height: SHABD_PAGE1_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE8_ID) return {
    x: SWADESH_PAGE8_MASTER.contentX * 72, y: SWADESH_PAGE8_MASTER.contentY * 72,
    width: SWADESH_PAGE8_MASTER.contentWidth * 72, height: SWADESH_PAGE8_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE7_ID) return {
    x: SWADESH_PAGE7_MASTER.contentX * 72, y: SWADESH_PAGE7_MASTER.contentY * 72,
    width: SWADESH_PAGE7_MASTER.contentWidth * 72, height: SWADESH_PAGE7_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE6_ID) return {
    x: SWADESH_PAGE6_MASTER.contentX * 72, y: SWADESH_PAGE6_MASTER.contentY * 72,
    width: SWADESH_PAGE6_MASTER.contentWidth * 72, height: SWADESH_PAGE6_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE5_ID) return {
    x: SWADESH_PAGE5_MASTER.contentX * 72, y: SWADESH_PAGE5_MASTER.contentY * 72,
    width: SWADESH_PAGE5_MASTER.contentWidth * 72, height: SWADESH_PAGE5_MASTER.contentHeight * 72,
  };
  if (templateId === SWADESH_PAGE3_ID) return {
    x: SWADESH_PAGE3_MASTER.contentX * 72, y: SWADESH_PAGE3_MASTER.contentY * 72,
    width: SWADESH_PAGE3_MASTER.contentWidth * 72, height: SWADESH_PAGE3_MASTER.contentHeight * 72,
  };
  if (templateId === BHOPAL_PAGE2_ID) return {
    x: BHOPAL_PAGE2_MASTER.contentX * 72, y: BHOPAL_PAGE2_MASTER.contentY * 72,
    width: BHOPAL_PAGE2_MASTER.contentWidth * 72, height: BHOPAL_PAGE2_MASTER.contentHeight * 72,
  };
  if (pageKind === "editorial" && templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID) {
    return AKHAND_EDITORIAL_5A_BOUNDS;
  }

  // Every page starts its stories below whatever band its header occupies: the
  // ~6.1cm masthead on a front page, the ~1.9cm folio strip everywhere else.
  //
  // Only the INSIDE-page figure changes here. It used to return the bare
  // content box on the theory that the thin strip fitted inside the existing
  // top margin. It does not — CONTENT_BOUNDS.y is 27.4pt and the strip is 54pt,
  // so the top row of stories printed into the band carrying the masthead, the
  // URL and the page number: the header "sticking" to the copy below it.
  //
  // The front page and the editorial page keep their existing figures EXACTLY.
  // Both are signed off, and adding clearance to either would move every box on
  // them down the sheet.
  //
  // The optional `templateId` override exists for exactly one case: Youth
  // UPDATE's publisher-exclusive front page (see YouthUpdateConfig.ts), whose
  // real masthead is taller than the standard 6.1cm band. Every other
  // template never passes this argument, so `templateId` is undefined and
  // this whole branch is skipped — the front-page/editorial figures above
  // stay byte-for-byte what they always were for every other publisher.
  const frontHeaderHeight =
    isYouthUpdateFrontTemplateId(templateId) ? YOUTH_UPDATE_MASTHEAD_HEIGHT_PT : FRONT_HEADER_HEIGHT_PT;
  // Same reasoning as the front-page override above, for Youth UPDATE's own
  // inside page: its compact header + 4-box teaser strip together reserve
  // more than the generic folio strip. Every other template never passes
  // this templateId, so this branch is skipped for everyone else.
  const insideHeaderHeight =
    typeof insideHeaderHeightOverridePt === "number" && insideHeaderHeightOverridePt > 0
      ? insideHeaderHeightOverridePt + PAGE_HEADER_CLEARANCE_PT
      : isYouthUpdateHeaderOnlyInsideTemplateId(templateId)
        ? YOUTH_UPDATE_INSIDE_HEADER_ONLY_RESERVED_HEIGHT_PT
        : isYouthUpdateInsideTemplateId(templateId)
          ? YOUTH_UPDATE_INSIDE_RESERVED_HEIGHT_PT
          : INSIDE_HEADER_HEIGHT_PT + PAGE_HEADER_CLEARANCE_PT;
  const y =
    pageKind === "front"
      ? Math.max(CONTENT_BOUNDS.y, frontHeaderHeight)
      : pageKind === "editorial"
        ? Math.max(CONTENT_BOUNDS.y, INSIDE_HEADER_HEIGHT_PT)
        : Math.max(CONTENT_BOUNDS.y, insideHeaderHeight);

  return {
    x: CONTENT_BOUNDS.x,
    y,
    width: CONTENT_BOUNDS.width,
    height: Math.max(0, CONTENT_BOUNDS.y + CONTENT_BOUNDS.height - y),
  };
};

/**
 * How a front page composes its article boxes.
 *
 * A front page runs much shorter boxes than an inside page — a mid-band brief is
 * a ~10% strip of the sheet — and the generic hierarchy sizes headlines from a
 * box's importance without asking how much room the body still needs. Unbudgeted,
 * that gives a 28pt display headline over two lines of copy. These caps are
 * expressed as shares of each box's own height so they hold whatever depth a band
 * ends up with.
 *
 * Carried on `compositionSettings.frontPageStyle`, which is only ever set for
 * front-page generation — inside pages compose exactly as they did before.
 */
const FRONT_PAGE_ARTICLE_STYLE: FrontPageArticleStyle = {
  // A third of the box for the headline block leaves a readable column of copy
  // even in the mid band's short boxes.
  headlineHeightBudget: 0.32,
  // A photo may take at most 40% of the depth, so it never fills the box.
  imageHeightBudget: 0.4,
  // Small but never zero: enough that no line lands on a box edge or tint
  // outline. The foot is tighter than the head: measured on the page, the white
  // under a column is the sum of this padding, the tail of the last line's own
  // slot and whatever the sentence rollback left — about 14pt in total, of
  // which this was the only part safely recoverable.
  padding: { top: 5, right: 8, bottom: 0, left: 8 },
  suppressCaptions: true,
  suppressInlineSubheadingsAtOrBelowColumns: 2,
  alwaysLeaveTextColumnBesideImage: true,
  // Every box shares the page's baseline grid, so body lines in adjacent
  // columns sit on the same rungs the way they do on a printed page.
  alignBodyToPageBaselineGrid: true,
  // 9.3pt on 12pt: the leading is exactly two 6pt rungs, so every column
  // advances by the same whole number of rungs and the page keeps one rhythm.
  bodyType: { fontSizePt: 9.3, lineHeight: 12 / 9.3 },
  // Reclaim most of the headline's trailing leading. The quarter left behind,
  // plus the inter-element gap, keeps a descender clear of the line beneath.
  headlineTrailingLeadingTrim: 0.75,
  // A one-column box gets two lines of a very narrow measure; the subheadline
  // is the one title-length field short enough to land complete in them.
  narrowBoxTitle: {
    useSubheadline: true,
    trailingLeadingTrim: 1,
    // Centres the title so neither row shows a notch. Deliberately does not
    // grow the type — an earlier attempt raised the size ceiling to fill the
    // measure, which made the headline bigger without closing the gap under it.
    fillMeasure: true,
  },
  // One ruled line under the headline, never a two-line black block.
  subheadlineBannerSingleLine: true,
};

/**
 * Inside-page house style.
 *
 * The same rules the front page uses, so a section page reads as part of the
 * same newspaper: capped headline block, one page-wide baseline grid, the same
 * body size and leading, the same box padding, the same trimmed headline
 * leading, a single ruled line under a headline rather than a two-line black
 * block.
 *
 * Left un-capped, an inside headline grew to 49pt against the front page's 30
 * — the generic hierarchy sizes a headline from the box's importance without
 * asking how much room the copy still needs.
 *
 * Two deliberate differences from the front page:
 *  - captions are KEPT. The front page suppresses them because its picture sits
 *    inside the story package and the copy carries the context; a section page
 *    runs stand-alone photographs that need a caption.
 *  - it is carried on `insidePageStyle`, not `frontPageStyle`, so none of the
 *    front page's band-specific geometry switches on. See the note on the type.
 */
const INSIDE_PAGE_ARTICLE_STYLE: FrontPageArticleStyle = {
  ...FRONT_PAGE_ARTICLE_STYLE,
  suppressCaptions: false,
  // Two lines, never three. The front page holds to two because it caps its
  // two-column boxes explicitly; an inside page's boxes are deeper, so without
  // this its headlines ran to a third line while the front page's did not.
  headlineMaxLines: 2,
  // Straight from the headline into the copy. Negative on purpose: the body's
  // start is snapped up to the 6pt baseline grid afterwards, so a positive gap
  // and the snap together opened roughly a blank line under every inside-page
  // headline. Same figure the editorial page uses, for the same reason.
  headlineToBodyGap: -5,
};

/**
 * Editorial-page house style.
 *
 * Traced off page 8 of the printed edition: the comment pages carry no byline
 * and no in-paragraph subheadings. The writer is identified by a portrait and
 * name block beside the text, and a signed comment reads as one continuous
 * argument rather than a report chopped into sections.
 *
 * Carried on `compositionSettings.editorialPageStyle`, which is only ever set
 * for editorial-page generation — news pages compose exactly as before.
 */
const EDITORIAL_PAGE_ARTICLE_STYLE: EditorialPageArticleStyle = {
  ...EDITORIAL_ARTICLE_STYLE,
};

const STORY_SPAN_BOUNDS = {
  pageWidth: PAGE_BOUNDS.width,
  contentX: CONTENT_BOUNDS.x,
  contentY: CONTENT_BOUNDS.y,
  contentWidth: CONTENT_BOUNDS.width,
  contentHeight: CONTENT_BOUNDS.height,
  columnCount: DEFAULT_PAGE_MASTER.columns,
  gutter: toPoints(DEFAULT_PAGE_MASTER.gutter),
};

const initialCompositionSettings: ArticleCompositionSettings = {
  showRegionDebug: false,
  bodyRendererMode: "line",
  headlineScale: 0.8,
  baselineGridSize: 6,
  enableDropCap: false,
  enableFactBox: false,
  enablePullQuote: false,
  opticalTypography: true,
};

/** The Sandbox uses the existing inside-page typography, without template geometry. */
export const getSandboxCompositionSettings = (): ArticleCompositionSettings => ({
  ...initialCompositionSettings,
  insidePageStyle: { ...INSIDE_PAGE_ARTICLE_STYLE, imageHeightBudget: 0,
    narrowBoxTitle: { ...INSIDE_PAGE_ARTICLE_STYLE.narrowBoxTitle!, useSubheadline: false } },
});

const markStoryDirty = (
  story: StoryFrame,
  dirtyFlags: Partial<StoryDirtyFlags>,
): StoryFrame => ({
  ...story,
  dirtyFlags: mergeDirtyFlags(story.dirtyFlags, dirtyFlags),
});

const valuesEqual = (first: unknown, second: unknown) => JSON.stringify(first) === JSON.stringify(second);

const isRichTextLike = (value: unknown) =>
  typeof value === "object" &&
  value !== null &&
  Array.isArray((value as { spans?: unknown }).spans);

const PAINT_ONLY_CONTAINER_KEYS = new Set([
  "containerBackgroundColor",
  "containerBorderColor",
  "containerOpacity",
  "frameBackgroundColor",
  "frameBorderColor",
  "frameOpacity",
  "framePaddingTop",
  "framePaddingBottom",
  "framePaddingLeft",
  "framePaddingRight",
  "frameBorderWidth",
  "frameBorderStyle",
  "frameRadius",
  "containerPaddingTop",
  "containerPaddingBottom",
  "containerPaddingLeft",
  "containerPaddingRight",
  "containerBorderWidth",
  "containerBorderRadius",
  "contentHorizontalAlignment",
  "contentVerticalAlignment",
  "minimumFrameHeight",
  "minimumFrameWidth",
  "autoFrameHeight",
]);

const stripRichTextPaint = (value: unknown): unknown => {
  if (typeof value === "string") {
    return {
      spans: [{ text: value }],
    };
  }

  if (isRichTextLike(value)) {
    return {
      spans: normalizeRichText(value).spans.map((span) => ({
        text: span.text,
        bold: span.bold,
        italic: span.italic,
        fontSize: span.fontSize,
        fontWeight: span.fontWeight,
      })),
    };
  }

  if (Array.isArray(value)) {
    return value.map(stripRichTextPaint);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        key,
        PAINT_ONLY_CONTAINER_KEYS.has(key) ? undefined : stripRichTextPaint(child),
      ]),
    );
  }

  return value;
};

const isPaintOnlyArticleDataChange = (previous: unknown, next: unknown) =>
  valuesEqual(stripRichTextPaint(previous), stripRichTextPaint(next));

const getArticleDataDirtyFlags = (key: keyof ArticleData): Partial<StoryDirtyFlags> => {
  if (key === "typography" || key === "editorialPreset") {
    return {
      styleDirty: true,
      typographyDirty: true,
      compositionDirty: true,
      renderDirty: true,
    };
  }

  return {
    textDirty: true,
    typographyDirty: true,
    compositionDirty: true,
    renderDirty: true,
  };
};

const getArticleDataChangeDirtyFlags = (
  key: keyof ArticleData,
  previous: ArticleData[keyof ArticleData],
  next: ArticleData[keyof ArticleData],
): Partial<StoryDirtyFlags> => {
  if (key !== "typography" && key !== "editorialPreset" && isPaintOnlyArticleDataChange(previous, next)) {
    return {
      styleDirty: true,
      renderDirty: true,
    };
  }

  return getArticleDataDirtyFlags(key);
};

const getCompositionDirtyFlags = (
  key: keyof ArticleCompositionSettings,
): Partial<StoryDirtyFlags> => {
  if (
    key === "showRegionDebug" ||
    key === "productionView" ||
    key === "opticalTypography" ||
    key === "bodyRendererMode"
  ) {
    return {
      renderDirty: true,
    };
  }

  return {
    typographyDirty: true,
    compositionDirty: true,
    renderDirty: true,
  };
};

const defaultImageCropSettings = {
  x: 0,
  y: 0,
  zoom: 1,
  rotation: 0,
  opacity: 0.45,
};

const defaultImageSettings: StoryImageSettings = {
  imageEnabled: true,
  imageAlignment: "top-right",
  imageColumnSpan: 2,
  imageHeight: 144,
  imageHeightMode: "auto",
  imageHeightPreset: "medium",
  imageHeightProtection: true,
  autoSizeImage: true,
  imageWrapMode: "newspaper",
  imageShapeType: "rectangle",
  imageShapePoints: [],
  imageCrop: defaultImageCropSettings,
  wrapContourPoints: [],
  wrapTextOffset: 1,
};

const getDefaultImageSettingsForPriority = (priority: StoryFrame["priority"]): StoryImageSettings => {
  if (priority === "lead") {
    return {
      imageEnabled: true,
      imageAlignment: "top-right",
      imageColumnSpan: 3,
      imageHeight: 180,
      imageHeightMode: "auto",
      imageHeightPreset: "medium",
      imageHeightProtection: true,
      autoSizeImage: true,
      imageWrapMode: "newspaper",
      imageShapeType: "rectangle",
      imageShapePoints: [],
      imageCrop: { ...defaultImageCropSettings },
      wrapContourPoints: [],
      wrapTextOffset: 1,
    };
  }

  if (priority === "major") {
    return {
      imageEnabled: true,
      imageAlignment: "top-right",
      imageColumnSpan: 2,
      imageHeight: 132,
      imageHeightMode: "auto",
      imageHeightPreset: "small",
      imageHeightProtection: true,
      autoSizeImage: true,
      imageWrapMode: "newspaper",
      imageShapeType: "rectangle",
      imageShapePoints: [],
      imageCrop: { ...defaultImageCropSettings },
      wrapContourPoints: [],
      wrapTextOffset: 1,
    };
  }

  if (priority === "secondary") {
    return {
      imageEnabled: true,
      imageAlignment: "top-left",
      imageColumnSpan: 1,
      imageHeight: 72,
      imageHeightMode: "auto",
      imageHeightPreset: "tiny",
      imageHeightProtection: true,
      autoSizeImage: true,
      imageWrapMode: "rectangular",
      imageShapeType: "rectangle",
      imageShapePoints: [],
      imageCrop: { ...defaultImageCropSettings },
      wrapContourPoints: [],
      wrapTextOffset: 1,
    };
  }

  if (priority === "brief" || priority === "filler") {
    return {
      imageEnabled: false,
      imageAlignment: "top-left",
      imageColumnSpan: 1,
      imageHeight: 80,
      imageHeightMode: "auto",
      imageHeightPreset: "tiny",
      imageHeightProtection: true,
      autoSizeImage: true,
      imageWrapMode: "none",
      imageShapeType: "rectangle",
      imageShapePoints: [],
      imageCrop: { ...defaultImageCropSettings },
      wrapContourPoints: [],
      wrapTextOffset: 1,
    };
  }

  return defaultImageSettings;
};

const typographyFontSizeToLineHeightKey = {
  headlineFontSize: "headlineLineHeight",
  subheadlineFontSize: "subheadlineLineHeight",
  bodyFontSize: "bodyLineHeight",
} as const;

const typographyLineHeightToModeKey = {
  headlineLineHeight: "headlineLineHeightMode",
  subheadlineLineHeight: "subheadlineLineHeightMode",
  bodyLineHeight: "bodyLineHeightMode",
} as const;

const typographyFontSizeToLeadingValueKey = {
  headlineFontSize: "headlineLeadingValue",
  subheadlineFontSize: "subheadlineLeadingValue",
  bodyFontSize: "bodyLeadingValue",
} as const;

const typographyModeToLineHeightKey = {
  headlineLineHeightMode: "headlineLineHeight",
  subheadlineLineHeightMode: "subheadlineLineHeight",
  bodyLineHeightMode: "bodyLineHeight",
} as const;

const typographyModeToFontSizeKey = {
  headlineLineHeightMode: "headlineFontSize",
  subheadlineLineHeightMode: "subheadlineFontSize",
  bodyLineHeightMode: "bodyFontSize",
} as const;

const typographyModeToLeadingValueKey = {
  headlineLineHeightMode: "headlineLeadingValue",
  subheadlineLineHeightMode: "subheadlineLeadingValue",
  bodyLineHeightMode: "bodyLeadingValue",
} as const;

const typographyLeadingValueToModeKey = {
  headlineLeadingValue: "headlineLineHeightMode",
  subheadlineLeadingValue: "subheadlineLineHeightMode",
  bodyLeadingValue: "bodyLineHeightMode",
} as const;

const typographyLeadingValueToFontSizeKey = {
  headlineLeadingValue: "headlineFontSize",
  subheadlineLeadingValue: "subheadlineFontSize",
  bodyLeadingValue: "bodyFontSize",
} as const;

const typographyLeadingValueToLineHeightKey = {
  headlineLeadingValue: "headlineLineHeight",
  subheadlineLeadingValue: "subheadlineLineHeight",
  bodyLeadingValue: "bodyLineHeight",
} as const;

const resolveLeadingMultiplier = ({
  fontSize,
  mode,
  value,
}: {
  fontSize: number;
  mode: StoryTypographySettings["headlineLineHeightMode"];
  value: number;
}) => {
  const safeFontSize = Math.max(1, fontSize);
  const loadedMode = mode as string | undefined;
  const safeMode = loadedMode === "manual" ? "exactly" : mode ?? "auto";

  if (safeMode === "auto") {
    return 1;
  }

  if (safeMode === "percentage") {
    return Math.max(0.5, value / 100);
  }

  if (safeMode === "at-least") {
    return Math.max(safeFontSize, value) / safeFontSize;
  }

  return Math.max(1, value) / safeFontSize;
};

const cloneArticleData = (articleData: ArticleData): ArticleData => {
  const body = cloneRichText(articleData.body);

  return {
    ...articleData,
    kicker: {
      ...articleData.kicker,
      style: {
        ...articleData.kicker.style,
      },
      text: cloneRichText(articleData.kicker.text),
    },
    strap: {
      ...articleData.strap,
      style: {
        ...articleData.strap.style,
      },
      text: cloneRichText(articleData.strap.text),
    },
    headline: cloneRichText(articleData.headline),
    subheadline: cloneRichText(articleData.subheadline),
    subheadlineBanner: {
      ...articleData.subheadlineBanner,
    },
    summaryBullets: articleData.summaryBullets ? [...articleData.summaryBullets] : undefined,
    inlineSubheadingEnabled: articleData.inlineSubheadingEnabled,
    inlineSubheadingColor: articleData.inlineSubheadingColor,
    caption: {
      ...articleData.caption,
      text: cloneRichText(articleData.caption.text),
      creditText: cloneRichText(articleData.caption.creditText),
      captionStyle: {
        ...articleData.caption.captionStyle,
      },
      creditStyle: {
        ...articleData.caption.creditStyle,
      },
      labelStyle: {
        ...articleData.caption.labelStyle,
      },
      labels: {
        ...articleData.caption.labels,
      },
    },
    body,
    bodyParagraphs: normalizeParagraphTypography({
      content: body,
      existing: articleData.bodyParagraphs,
    }),
    factBox: {
      ...articleData.factBox,
      headline: cloneRichText(articleData.factBox.headline),
      bullets: articleData.factBox.bullets.map(cloneRichText),
    },
    factBoxTheme: {
      ...articleData.factBoxTheme,
    },
    pullQuote: {
      ...articleData.pullQuote,
      text: cloneRichText(articleData.pullQuote.text),
    },
    pullQuoteTheme: {
      ...articleData.pullQuoteTheme,
    },
    typography: {
      ...articleData.typography,
    },
    containerStyles: normalizeContainerStyles(articleData.containerStyles),
  };
};

export const cleanSubheadlineText = (text?: string) => {
  if (!text) return "";
  const cleaned = text.replace(/\bSubheadings?\s*[:-]\s*/gi, "").replace(/स्थितशक्ति/gu, "स्थित शक्ति").trim();
  if (cleaned === "• ... •" || cleaned === "• • •" || cleaned === "•" || /^[\s•.*_-]+$/u.test(cleaned)) {
    return "";
  }
  return cleaned;
};

const extractNewswireDatelinePlace = (...values: Array<string | undefined>) => {
  for (const value of values) {
    const text = cleanNewswireText(value);
    const match = /^([^:：।.]{2,48})\s*[:：]/u.exec(text);
    if (!match) {
      continue;
    }

    const place = cleanNewswireText(match[1])
      .replace(/^[-–—\s]+|[-–—\s]+$/gu, "")
      .trim();
    if (place && !/[!?؟]/u.test(place)) {
      return place;
    }
  }

  return "";
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const stripLeadingBodySeparators = (value: string) =>
  value
    .replace(/^[\s|¦:;.,!?\-\u2013\u2014\u0964\u0965\uFF1A]+/u, "")
    .trimStart();

const stripLeadingNewswireDateline = (
  body: string,
  places: Array<string | undefined>,
) => {
  const text = stripLeadingBodySeparators(body);
  const uniquePlaces = Array.from(
    new Set(
      places
        .map((place) => cleanNewswireText(place))
        .filter((place) => place.length >= 2),
    ),
  ).sort((a, b) => b.length - a.length);

  for (const place of uniquePlaces) {
    const pattern = new RegExp(`^${escapeRegExp(place)}\\s*(?:[.:,;|\\-\\u0964\\uFF1A])\\s*`, "iu");
    const stripped = text.replace(pattern, "");
    if (stripped !== text) {
      return stripLeadingBodySeparators(stripped);
    }
  }

  const genericDateline = /^([\u0900-\u097FA-Za-z][\u0900-\u097FA-Za-z\s.'()/-]{1,47})\s*(?:[.:,;|\-\u0964\uFF1A])\s+/u.exec(text);
  if (!genericDateline) {
    return text;
  }

  const candidate = cleanNewswireText(genericDateline[1]);
  const candidateWordCount = candidate.split(/\s+/u).filter(Boolean).length;
  if (candidateWordCount <= 4 && !/[0-9!?]/u.test(candidate)) {
    return stripLeadingBodySeparators(text.slice(genericDateline[0].length));
  }

  return text;
};

const resolveNewswireBylineName = (value: string, language: ArticleLanguage) => {
  const cleaned = value.replace(/\s+/gu, " ").trim();

  if (language === "hindi") {
    if (cleaned && /[ऀ-ॿ]/u.test(cleaned)) {
      return cleaned;
    }
    // No real byline on the source item: credit the paper itself rather than
    // the generic "सिटी रिपोर्टर" desk tag, so every publisher's own name
    // prints here instead of one shared placeholder credit.
    const newspaperName = useEditorStore.getState().document.metadata.newspaperName.trim();
    return newspaperName || "सिटी रिपोर्टर";
  }

  return cleaned || "Agency";
};

const determineInternalTextColumnCount = (widthPt: number, defaultSpan: number, templateId?: string, isCustomLayout?: boolean): number => {
  // Enforce locked-in rule: Automatic Internal Text Column Determination based on physical width
  // Applies to both specific templates and custom generated layouts (like Advertisement Page)
  if (templateId === "ProfessionalNews10A" || isCustomLayout || !templateId) {
    return computePhysicalTextColumns(widthPt, defaultSpan);
  }
  const templateColumnCount = getTemplateColumnCount(templateId as TemplateId, DEFAULT_PAGE_MASTER.columns);
  return Math.min(Math.max(defaultSpan, 1), templateColumnCount);
};

// Deterministic string hash used to pick per-story visual variants (e.g. caption
// placement) so a given document regenerates the same layout every time.
const hashStringToInt = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
};

/**
 * Groups a long, unbroken block of body copy into paragraphs (every 3
 * sentences) by inserting real "\n\n" breaks -- composeArticleBox.ts's own
 * splitBodyParagraphs/isParagraphLastLine logic already exists and already
 * exempts a paragraph's last line from full justification, it just never
 * gets to do that today because live newswire body text arrives as one
 * giant single-paragraph string. This doesn't change that (or any other)
 * composer rule -- it only gives the unmodified rule real paragraph breaks
 * to work with, which is what was actually stretching word-spacing so
 * visibly across a long, entirely-justified block.
 *
 * English only (see contentLanguage's own reasoning elsewhere): the
 * Devanagari body-copy metrics this was tuned against don't show the same
 * excessive word-gap issue, so Hindi/default content is intentionally left
 * exactly as it already renders. A plain sentence split, not meant to
 * handle every abbreviation edge case.
 */
const SENTENCES_PER_PARAGRAPH = 3;
const paragraphizeEnglishBody = (text: string): string => {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (sentences.length <= SENTENCES_PER_PARAGRAPH) {
    return text;
  }

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += SENTENCES_PER_PARAGRAPH) {
    paragraphs.push(sentences.slice(i, i + SENTENCES_PER_PARAGRAPH).join(" "));
  }
  return paragraphs.join("\n\n");
};

const createArticleDataFromNewswireStory = (
  story: StoryFrame,
  item: NewswireStory,
  language: ArticleLanguage,
  bylineName: string,
  subheadingStyle: {
    backgroundColor: string;
    textColor: string;
    borderColor: string;
    backgroundOpacity: number;
  },
  capacity?: number,
  inlineSubheadings?: boolean,
  inlineSubheadingColor?: string,
  disableCaption?: boolean,
  disableKicker?: boolean,
  // `story.headlineFontSize`/etc set via createStoryFrame's own typography
  // params land on the StoryFrame directly, NOT inside story.articleData --
  // this function's return spreads story.articleData as its base, so those
  // per-template overrides were silently invisible to every printed
  // headline. Passing the exact values explicitly here (only from callers
  // that computed a real override) is the fix; everyone else passes
  // undefined and keeps inheriting story.articleData's own value unchanged.
  headlineOverride?: { fontSize: number; lineHeight: number; lineHeightMode: "percentage" },
  stripBodyDateline?: boolean,
  preferSecondaryHeadlineAsHeadline?: boolean,
  // A section label ("सार-समाचार") printed above IndianCity5A's left rail --
  // a hardcoded label for that one box, not real story content, so it's
  // forced here rather than sourced from the wire item like every other
  // kicker. Undefined for every other caller/story.
  kickerOverrideText?: string,
  // A one-column box on Vichar Manthan's English page titles itself with the
  // wire record's third (shortest) subheading rather than its headline -- see
  // AKHAND_VICHAR_MANTHAN_6A_NARROW_SLOTS. Undefined for every other caller,
  // and never set on a Hindi page.
  preferThirdSubheadingAsHeadline?: boolean,
): ArticleData => {
  const baseCapacity = capacity ?? estimateStoryWordCapacity(story);
  const targetTier = selectOptimisticNewswireWordTier(baseCapacity);
  const localized = getLocalizedArticleContent(item, language, targetTier);

  if (!localized) {
    throw new Error(`Not enough ${language === "english" ? "English" : "Hindi"} articles are available to generate this page.`);
  }

  /* Urdu records carry their own marker from /api/urdu-newswire. Reading it
     off the item keeps this function's 16-parameter signature and all three
     of its call sites untouched; for any Hindi/English item it is undefined
     and every branch below behaves exactly as it always has. */
  const isUrduRecord = (item as { urduSource?: boolean }).urduSource === true;
  const apiSecondaryHeadlineText = cleanSubheadlineText(localized.kicker || item.kicker || "");
  const secondaryHeadlineText = cleanSubheadlineText(localized.subheadline);
  // The same third subheading as `thirdSubheading` below, but kept as a title:
  // no terminator, because this prints as the box's headline rather than as
  // the sentence-cased deck that field is.
  const thirdSubheadingTitle = cleanSubheadlineText(localized.subheadings[2] ?? "");
  const headlineText =
    preferThirdSubheadingAsHeadline && thirdSubheadingTitle
      ? thirdSubheadingTitle
      : preferSecondaryHeadlineAsHeadline && apiSecondaryHeadlineText
      ? apiSecondaryHeadlineText
      : localized.headline || "Untitled";
  const cleanedSubheadline = ensureEndsWithFullStop(
    preferSecondaryHeadlineAsHeadline ? "" : secondaryHeadlineText,
  );
  // The newswire's subheadings endpoint returns three per story, shortest last.
  // A one-column box titles itself with the third — it is the only one of the
  // title-length fields that lands complete in two lines of so narrow a
  // measure. This is the ONE case the plain-subheadline removal below still
  // exempts: a 1-column box has no separate room for a full headline AND a
  // second line, so this text is effectively that box's real title, not a
  // decorative subheadline underneath one.
  const thirdSubheading = ensureEndsWithFullStop(
    cleanSubheadlineText(localized.subheadings[2] ?? ""),
  );
  const fullText = localized.body || localized.longBody || localized.mediumBody || localized.shortBody || "";
  // Use 1.5x buffer so we always supply more text than the frame needs.
  // The layout engine stops naturally at the frame's printable bottom edge.
  const targetCapacity = Math.round(baseCapacity * 1.5);
  const wordCount = fullText.trim().split(/\s+/u).filter(Boolean).length;

  // Always supply full text body to allow composeArticleBox to fill to the printable bottom edge.
  let rawBodyText = fullText;

  // Fallback: If the selected text falls short of the target capacity, 
  // default to the absolute longest text available (longBody or body) to prevent blank space.
  if (wordCount < targetCapacity) {
    const fallbackText = localized.longBody || localized.body || item.longBody || item.body || fullText;
    if (fallbackText.length > rawBodyText.length) {
      rawBodyText = fallbackText;
    }
  }

  let sanitizedBodyText = normalizeArticleBodyText(rawBodyText, headlineText, cleanedSubheadline);
  // English body copy now stays as supplied by the wire. The composer still
  // supports real/manual paragraph breaks; we just no longer auto-insert them.
  const suppliedPlace = (localized.place || item.place || "").trim();
  const datelinePlace = extractNewswireDatelinePlace(
    localized.kicker,
    item.kicker,
    localized.body,
    item.body,
  );
  if (stripBodyDateline) {
    sanitizedBodyText = stripLeadingNewswireDateline(sanitizedBodyText, [
      suppliedPlace,
      datelinePlace,
      localized.place,
      item.place,
    ]);
  }
  sanitizedBodyText = stripLeadingBodySeparators(sanitizedBodyText);
  // A small image (<= 1 internal image-column) tucked at the start of a
  // narrow (2-3 col) box has no real room for a caption to sit underneath
  // or beside it without looking cramped — always skip the caption for this
  // shape rather than let it squeeze in.
  const isSmallStartImageInNarrowBox = story.columnSpan <= 3 && story.imageColumnSpan <= 1;
  const caption = {
    ...createDefaultCaptionData(localized.imageCaption || localized.caption),
    enabled: !isSmallStartImageInNarrowBox && !disableCaption,
  };
  const cleanBody: RichTextDocument = normalizeRichText(sanitizedBodyText);
  // The upstream feed leaves `place` empty on most records, and the local city
  // desk used to be applied as a blanket fallback — which datelined foreign and
  // national wire copy "भोपाल / सिटी रिपोर्टर", something no real paper prints
  // (a Bhutan or WHO story credited to the Bhopal city desk). Only stories in a
  // genuinely local category may inherit the local desk; everything else falls
  // back to an agency credit with no city dateline, which is how wire copy is
  // actually attributed.
  const isLocalDeskCategory =
    String(item.category) === "Madhya Pradesh" || String(item.category) === "National";
  const localDeskPlace = language === "hindi" ? "भोपाल" : "Bhopal";
  const bylinePlace = suppliedPlace || datelinePlace || (isLocalDeskCategory ? localDeskPlace : "");
  // An explicit byline typed into the wizard always wins — the agency default
  // only stands in where the desk is genuinely unknown.
  const hasExplicitByline = bylineName.replace(/\s+/gu, " ").trim().length > 0;
  const agencyByline = language === "hindi" ? "एजेंसी" : "Agency";
  // The newspaper's-own-name fallback (inside resolveNewswireBylineName) is
  // only correct for the local desk -- Madhya Pradesh/National copy really
  // is this paper's own reporting. A Business/Sports/International/Health/
  // Entertainment wire story with no explicit byline is credited to the
  // agency it actually came from, even when it carries a dateline place
  // (a place alone doesn't make it local-desk copy).
  const resolvedBylineName =
    hasExplicitByline || isLocalDeskCategory
      ? resolveNewswireBylineName(bylineName, language)
      : agencyByline;

  // ── Priority-based suppression (Phase 1.6) ─────────────────────────────────
  // News is separated by importance: lead / major carry full chrome (byline,
  // subheadline banner, inline subheadings, image). Secondary carries chrome
  // only when the box is wide enough. Brief and filler strip chrome so small
  // side stories don't compete visually with the main story.
  //
  //   • filler → suppress everything (byline, subheadline banner, inline subs)
  //   • brief  → suppress byline + inline subheadings unconditionally;
  //              suppress subheadline banner unless the box is ≥ 2 columns
  //   • secondary → allow subheadline only when ≥ 2 columns wide
  //   • major / lead → allow everything (subject to genuine layout safeguards
  //                    below, which stay as a fallback catch)
  const isNarrowSpan = story.columnSpan < 2;
  const priorityBasedSuppressSubheadline =
    story.priority === "filler" ||
    (story.priority === "brief" && isNarrowSpan) ||
    (story.priority === "secondary" && isNarrowSpan);
  const priorityBasedSuppressInlineSubheadings =
    story.priority === "filler" || story.priority === "brief";

  // Height/width fallbacks catch genuinely broken layouts (e.g. a "major"
  // slot the template rendered too small) — kept as a safety net, but
  // priority is now the primary decision.
  const isCompactHeight = story.height < 200;
  const isTinyHeight   = story.height < 170;
  const isNarrowWidth  = story.width  < 130;
  // Editorial-page house rules, when this story is being composed for one.
  // Absent on news pages, so nothing below changes there.
  const editorialPageStyle = story.compositionSettings?.editorialPageStyle;
  // Byline is mandatory on every article regardless of size/priority — except
  // on an editorial page, where the author block carries the name instead and
  // a byline as well would print it twice.
  const suppressByline =
    Boolean(editorialPageStyle?.suppressByline) || Boolean(story.compositionSettings?.suppressByline);
  // The house rules this story is composed under — the front page's, or an
  // inside page's, which carries the same shape through its own field so the
  // front page's band geometry stays off. Absent on the editorial page, which
  // has a house style of its own, so nothing below changes there.
  const frontPageStyle =
    story.compositionSettings?.frontPageStyle ?? story.compositionSettings?.insidePageStyle;
  // A one-column front-page box titles itself with its subheadline rather than
  // its headline (see `FrontPageArticleStyle.narrowBoxTitle`), so the text has
  // to survive this suppression — blanking it here left the composer nothing to
  // promote and the box fell back to a word-truncated headline. Suppression is
  // about not printing a *subheadline block*, which the composer still decides
  // separately: once the text is promoted to the title it is cleared there, so
  // it can never print twice.
  const keepSubheadlineAsNarrowTitle =
    isNarrowSpan && Boolean(frontPageStyle?.narrowBoxTitle.useSubheadline);
  const suppressSubheadline =
    // The editorial page has no subheadline banner at all — page 8 goes from
    // headline straight into the copy, with no reversed bar anywhere on it.
    Boolean(editorialPageStyle?.suppressSubheadline) ||
    Boolean(story.compositionSettings?.suppressSubheadline) ||
    (!keepSubheadlineAsNarrowTitle &&
      (priorityBasedSuppressSubheadline || isTinyHeight || isNarrowWidth));
  const internalTextColumns = story.articleData?.columnCount ?? 1;
  // In-paragraph subheadings read as noise in a narrow measure, so a front page
  // drops them from any box of 2 internal columns or fewer.
  const frontPageSuppressInlineSubheadings = Boolean(
    frontPageStyle &&
      internalTextColumns <= frontPageStyle.suppressInlineSubheadingsAtOrBelowColumns,
  );
  // In-paragraph sub-headings are noise on small article boxes — skip them
  // there in addition to the existing filler/brief priority suppression.
  const suppressInlineSubheadings =
    priorityBasedSuppressInlineSubheadings ||
    isCompactHeight ||
    isNarrowWidth ||
    frontPageSuppressInlineSubheadings ||
    // A signed comment runs as one continuous argument on an editorial page,
    // never chopped into sections.
    Boolean(editorialPageStyle?.suppressInlineSubheadings) ||
    Boolean(story.compositionSettings?.suppressInlineSubheadings);

  // ── Per-story chrome from newswire item ─────────────────────────────────
  // Kicker + strap + pull-quote + fact-box are only enabled when the source
  // item explicitly carries them (real API upstream data can). Earlier auto-
  // backfill of these on every fallback story caused visible overlap with
  // body text and repetitive "खेल"/"भास्कर स्पोर्ट्स" ribbons users don't want.
  //
  // Kicker (secondary heading above the headline) word count is trimmed to
  // the story's *actual rendered width* in composeArticleBox — not here,
  // since story.columnSpan at generation time isn't guaranteed to match the
  // box's final on-page width. Kicker is mandated on ~70% of articles (the
  // fraction of the newswire pool that carries kicker text), so it only gets
  // a much smaller, kicker-specific height floor than the 200pt used for
  // byline/subheadline crowding — a single label line needs far less room.
  const isTooShortForKicker = story.height < 90;
  // localized.kicker (resolved above for the page's actual language) is the
  // source of truth — item.kicker is only ever the "legacy" Hindi-first
  // value normalizeDeliveryRecord picks as a top-level default, so reading
  // it directly here showed Hindi kicker text under an English headline.
  const resolvedKickerText = localized.kicker || item.kicker || "";
  const wantsKicker =
    !preferSecondaryHeadlineAsHeadline &&
    !disableKicker &&
    !isTooShortForKicker &&
    Boolean(resolvedKickerText);
  const wantsStrap = !isCompactHeight && Boolean(item.strap);
  const kickerText = resolvedKickerText;
  const strapText = item.strap ?? "";
  const wantsFactBox = !isCompactHeight && Boolean(item.factBoxRows && item.factBoxRows.length > 0);
  const wantsPullQuote = !isCompactHeight && !isNarrowWidth && Boolean(item.pullQuoteText);

  // Caption placement: always a light inset panel across the bottom of the
  // photo, for a consistent look everywhere. A narrow image has no room for
  // that panel without crowding it, so those stories skip the caption
  // entirely rather than falling back to a different placement.
  const autoCaptionPosition: CaptionPosition = "overlay-bottom";

  return {
    ...cloneArticleData(story.articleData),
    ...(headlineOverride
      ? {
          headlineFontSize: headlineOverride.fontSize,
          headlineLineHeight: headlineOverride.lineHeight,
          headlineLineHeightMode: headlineOverride.lineHeightMode,
        }
      : {}),
    kicker: kickerOverrideText
      ? { ...story.articleData.kicker, enabled: true, text: normalizeRichText(kickerOverrideText) }
      : {
          ...story.articleData.kicker,
          enabled: wantsKicker,
          text: wantsKicker ? normalizeRichText(kickerText) : story.articleData.kicker.text,
        },
    strap: {
      ...story.articleData.strap,
      enabled: wantsStrap,
      text: wantsStrap ? normalizeRichText(strapText) : story.articleData.strap.text,
    },
    headline: headlineText,
    // The plain subheadline line under the headline is disabled outright,
    // per publisher request -- the kicker banner above the headline (a
    // separate field, untouched here) is the one that stays. The one
    // exemption is a 1-column box's own narrow title (see thirdSubheading
    // above): that text isn't a decorative subheadline, it's the only title
    // that actually fits the box, so it keeps printing exactly as before.
    // An Urdu record keeps its real subheadline: that "disabled outright"
    // rule is a Hindi/English publisher request, and the Urdu page prints the
    // subheadline in a coloured strip of its own. Gated on the record's own
    // marker, so for every Hindi/English item this expression is the one that
    // has always run. It also takes the pre-danda `secondaryHeadlineText`
    // rather than `cleanedSubheadline`, because ensureEndsWithFullStop scores
    // Urdu as Devanagari and would append a danda.
    subheadline: isUrduRecord
      ? urduEnsureEndsWithFullStop(secondaryHeadlineText)
      : story.compositionSettings.sandbox && !story.compositionSettings.suppressSubheadline
      ? cleanedSubheadline
      : !suppressSubheadline && keepSubheadlineAsNarrowTitle && thirdSubheading
      ? thirdSubheading
      : "",
    subheadlineBanner: !suppressSubheadline && keepSubheadlineAsNarrowTitle && thirdSubheading
      ? {
          mode: "rounded",
          backgroundColor: subheadingStyle.backgroundColor,
          textColor: subheadingStyle.textColor,
          borderColor: subheadingStyle.borderColor,
          backgroundOpacity: subheadingStyle.backgroundOpacity,
          borderWidth: 0.8,
          borderRadius: 3,
          padding: 5,
        }
      : { mode: "none" as const, backgroundColor: subheadingStyle.backgroundColor, textColor: subheadingStyle.textColor, borderColor: subheadingStyle.borderColor, backgroundOpacity: 0, borderWidth: 0, borderRadius: 0, padding: 0 },
    summaryBullets: suppressSubheadline
      ? []
      : (item.summary && item.summary.length > 0 ? item.summary : [cleanedSubheadline]).filter(Boolean).slice(0, 2),
    inlineSubheadingEnabled: (suppressSubheadline || suppressInlineSubheadings)
      ? false
      : (inlineSubheadings ?? true),
    inlineSubheadingColor: item.inlineSubheadingColor ?? inlineSubheadingColor ?? "#18181b",
    badgeKickerEnabled: item.badgeKickerEnabled ?? story.articleData.badgeKickerEnabled,
    // Compact box: blank out author and location so byline row is not rendered.
    author: suppressByline ? "" : resolvedBylineName,
    // Author-block fields, carried whether or not the byline prints: on an
    // editorial page the byline is suppressed and the portrait rail identifies
    // the writer instead, so the name has to survive that suppression.
    editorName: resolvedBylineName,
    editorPortraitUrl: item?.editorPortraitUrl ?? "",
    editorSummary: item?.editorSummary ?? "",
    letterAuthor: item?.letterAuthor ?? "",
    letterLocation: item?.letterLocation ?? "",
    letterEmail: item?.letterEmail ?? "",
    letterPhone: item?.letterPhone ?? "",
    kickerLabelColor: item?.kickerLabelColor ?? story.articleData.kickerLabelColor,
    agency: "",
    location: suppressByline ? "" : bylinePlace,
    typography: {
      ...story.articleData.typography,
      subheadlineAlignment: "center",
    },
    caption: {
      ...caption,
      // Front pages carry no photo captions — the picture sits inside the story
      // package and the copy carries the context.
      enabled: !disableCaption &&
        !(frontPageStyle?.suppressCaptions || isNarrowWidth) &&
        Boolean(localized.imageCaption || localized.caption),
      position: autoCaptionPosition,
      // Populate photo credit from the newswire item so every photo caption has attribution.
      creditText: item.photoCredit ? normalizeRichText(item.photoCredit) : caption.creditText,
      source: item.photoCredit ?? "",
      showSource: false,
      showCredit: Boolean(item.photoCredit),
    },
    factBox: wantsFactBox
      ? {
          headline: normalizeRichText(item.factBoxHeading ?? ""),
          // Render each fact-box row as a bullet in "label — value" format,
          // matching the label:value strip pattern in DB/TOI fact boxes.
          bullets: (item.factBoxRows ?? []).map((row) =>
            normalizeRichText(`${row.label} — ${row.value}`),
          ),
        }
      : { headline: "", bullets: [] },
    pullQuote: wantsPullQuote
      ? {
          text: normalizeRichText(
            item.pullQuoteAttribution
              ? `${item.pullQuoteText} — ${item.pullQuoteAttribution}`
              : (item.pullQuoteText ?? ""),
          ),
        }
      : { text: cloneRichText(story.articleData.pullQuote.text) },
    body: cleanBody,
    bodyParagraphs: normalizeParagraphTypography({
      content: cleanBody,
      existing: story.articleData.bodyParagraphs,
    }),
  };
};

/** Sandbox live previews use the same news preparation and tier fitting as production import. */
export function fitSandboxNewswireArticle(baseStory:StoryFrame,item:NewswireStory,language:ArticleLanguage,capacity:number,slot:RuntimeSlot):ArticleData {
  const subheadingStyle={backgroundColor:"#111111",textColor:"#ffffff",borderColor:"#111111",backgroundOpacity:1};
  const initial=createArticleDataFromNewswireStory(baseStory,item,language,item.bylineName??"",subheadingStyle,capacity);
  return chooseLayoutFittedNewswireArticleData({baseStory,item,language,bylineName:item.bylineName??"",subheadingStyle,initialCapacity:capacity,finalSubheadlineBanner:initial.subheadlineBanner,finalContainerStyles:initial.containerStyles,
    typographyTransform:data=>applySandboxSlot({...baseStory,articleData:data},slot,baseStory.imageEnabled).articleData});
}

const NEWSWIRE_BODY_TIERS = [250, 500, 1000] as const;
// LOCKED RULE (see selectOptimisticNewswireWordTier above): no empty white space should
// ever be left blank at the bottom of a story. These were previously 2 lines / 18% — loose
// enough that the loop below would return as soon as a smaller word tier (e.g. 500) cleared
// the bar, without ever trying the next tier (1000) even though it usually has real API text
// left over and would have closed the gap further. Tightened to near-zero tolerance so the
// loop keeps requesting more real content up through the largest tier before settling,
// consistent with the locked rule instead of contradicting it.
const MAX_ACCEPTABLE_EMPTY_BODY_LINES = 0;
const MAX_ACCEPTABLE_BODY_WHITESPACE_PERCENT = 2;

const applyNewswireImportTypography = (
  articleData: ArticleData,
  language: ArticleLanguage,
  options: NewswireImportOptions | undefined,
  /**
   * Set by a story that must not be justified.
   *
   * Justification stretches inter-word gaps to reach the right edge. In a wide
   * measure that is invisible; in a narrow one — a horoscope column, three
   * columns wide with long Hindi compounds and two or three words to a line —
   * one or two gaps absorb all the slack and the type visibly pulls apart. A
   * printed horoscope is set ragged right for exactly this reason.
   *
   * Deliberately an explicit opt-in from the story rather than a fall-through to
   * `articleData.typography.bodyAlignment`: that field is normalised with a
   * default for every story, so reading it here would stop being an override and
   * start inheriting, silently changing alignment across every page.
   */
  raggedRight = false,
): ArticleData => ({
  ...articleData,
  typography: {
    ...articleData.typography,
    headlineAlignment: options?.headlineAlignment ?? articleData.typography.headlineAlignment,
    bodyAlignment: raggedRight ? "left" : (options?.bodyAlignment ?? "justify"),
    bodyJustifyMode: language === "english"
      ? "justify-all-lines" as const
      : articleData.typography.bodyJustifyMode,
    justifyMode: language === "english"
      ? "justify-all-lines" as const
      : articleData.typography.justifyMode,
    bodyJustifyEngineMode: language === "english" && options?.professionalJustification
      ? "newspaper" as const
      : articleData.typography.bodyJustifyEngineMode,
    hjWordSpacingMax: language === "english" ? 175 : articleData.typography.hjWordSpacingMax,
    hjOptimizationLevel: language === "english" ? "quality" as const : articleData.typography.hjOptimizationLevel,
  },
});

const applyYouthUpdateEnglishBodyTypography = (articleData: ArticleData): ArticleData => ({
  ...articleData,
  typography: {
    ...articleData.typography,
    bodyAlignment: "justify",
    // Every line justified except the one that ends a paragraph, which is the
    // way a printed column is set -- "justify-all-lines" stretches that last
    // short line across the full measure too, which reads as a row of
    // scattered words. The composer's own per-line `justify` flag is what
    // both renderers now key off (see composeArticleBox's body line map), so
    // this is the single place the rule is stated.
    bodyJustifyMode: "justify-except-last",
    justifyMode: "justify-except-last",
    bodyJustifyEngineMode: "browser",
    hjWordSpacingMax: 175,
    hjOptimizationLevel: "quality",
    bodyTracking: -18,
    bodyLetterSpacing: -0.04,
  },
});

/**
 * Whether a story sets ragged right rather than justified.
 *
 * Only what the story itself asks for. The editorial leader used to be forced
 * ragged here: its copy wraps around a passport portrait, and the composer
 * wrapped every line to the narrowest region's width while justifying it to the
 * region it landed in — so the copy below the picture, broken to a third of the
 * measure and stretched to the whole of it, pulled apart into scattered words.
 * The composer now re-wraps per region on this page, so each line is broken to
 * the measure it is actually set in and justification is sound again.
 */
const usesRaggedRightBody = (_story: StoryFrame, item: NewswireStory) =>
  Boolean(item.raggedRight);

/**
 * A shallow box on the dedicated Advertisement Page.
 *
 * Those boxes are cut from whatever the ads leave, so they come out far
 * flatter than any template slot. Once a kicker line and a two-line headline
 * have taken their share there is nothing left for the story, and the box
 * reads as all furniture and no news. Boxes matching this drop the kicker and
 * hold their headline to a single line at a smaller size.
 *
 * Two shapes qualify: anything under 4in deep (the same figure that already
 * denies these boxes a photo, for the same reason), and anything wide and
 * under 5in -- width is what makes the shortfall obvious, since a wide box
 * spends its depth on a headline set across the full measure.
 */
const AD_PAGE_SHALLOW_BOX_HEIGHT = 288; // 4in
const AD_PAGE_WIDE_SHALLOW_BOX_HEIGHT = 360; // 5in
const AD_PAGE_WIDE_BOX_COLUMNS = 3;

const isShallowAdvertisementPageBox = (
  options: NewswireImportOptions | undefined,
  box: { height?: number; columnSpan?: number },
): boolean => {
  if (options?.isAdvertisementPage !== true) return false;
  const height = box.height ?? 0;
  const columnSpan = box.columnSpan ?? 0;
  return (
    height < AD_PAGE_SHALLOW_BOX_HEIGHT ||
    (columnSpan >= AD_PAGE_WIDE_BOX_COLUMNS && height <= AD_PAGE_WIDE_SHALLOW_BOX_HEIGHT)
  );
};

const chooseLayoutFittedNewswireArticleData = ({
  baseStory,
  item,
  language,
  bylineName,
  subheadingStyle,
  initialCapacity,
  finalSubheadlineBanner,
  finalContainerStyles,
  finalHeadlineColor,
  options,
  typographyTransform,
}: {
  baseStory: StoryFrame;
  item: NewswireStory;
  language: ArticleLanguage;
  bylineName: string;
  subheadingStyle: NewswireImportOptions["subheadingStyle"];
  initialCapacity: number;
  finalSubheadlineBanner: ArticleData["subheadlineBanner"];
  finalContainerStyles: ArticleData["containerStyles"];
  finalHeadlineColor?: string;
  options?: NewswireImportOptions;
  typographyTransform?: (articleData: ArticleData) => ArticleData;
}) => {
  const optimisticTier = selectOptimisticNewswireWordTier(initialCapacity);
  const sandboxFit = Boolean(baseStory.compositionSettings.sandbox);
  const requestedTiers = Array.from(
    new Set([
      ...NEWSWIRE_BODY_TIERS.filter((tier) => tier >= optimisticTier),
      NEWSWIRE_BODY_TIERS[NEWSWIRE_BODY_TIERS.length - 1],
    ]),
  );

  let bestCandidate: {
    articleData: ArticleData;
    emptyLines: number;
    fillPercent: number;
    hiddenLines: number;
    whitespacePercent: number;
    overflow: boolean;
  } | null = null;
  const sandboxSlot = options?.sandboxRuntime?.slots.find(slot => slot.id === baseStory.compositionSettings.sandbox?.slotId);
  const transformTypography = (articleData: ArticleData) => {
    const data = typographyTransform ? typographyTransform(articleData) : articleData;
    return sandboxSlot ? applySandboxSlot({ ...baseStory, articleData: data }, sandboxSlot, baseStory.imageEnabled).articleData : data;
  };
  // The Akhand5A caption suppression lives here, not just the earlier
  // `createArticleDataFromNewswireStory` call that builds initialArticleData
  // above -- this function's own result replaces that draft entirely
  // (`articleData = chooseLayoutFittedNewswireArticleData(...)` at its call
  // site), so a flag only on the discarded draft never reaches the printed
  // page. Confirmed live: the caption kept showing until this call got it too.
  const disableCaption =
    options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID ||
    (options?.templateId?.includes("EightColumn") ?? false) ||
    options?.isAdvertisementPage === true;
  const stripBodyDateline = options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID;
  // Box 3 (मां बगलामुखी मंदिर) never carries a kicker on the printed page,
  // regardless of whether the fetched Dharma article happens to have kicker
  // text -- same "explicit override, only for this one story" shape as
  // disableCaption above.
  const disableKicker =
    options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID ||
    isShallowAdvertisementPageBox(options, baseStory);
  const preferSecondaryHeadlineAsHeadline =
    options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID &&
    (baseStory.templateStoryNumber === 2 ||
      baseStory.templateStoryNumber === 3 ||
      baseStory.templateStoryNumber === 5);
  // Same fix as disableCaption/disableKicker: baseStory.headlineFontSize
  // etc already hold the correct per-story compact value (set in
  // createStoryFrame's own call in the per-slot loop above), but this
  // function's return spreads story.articleData, which never had them --
  // passing them through explicitly here is what actually gets them onto
  // the printed headline. Undefined (no override) for every other page.
  // Only stories 1-4 actually get an explicit compact size from
  // createStoryFrame (see isAkhandEditorial5ATopHeadline/
  // isAkhandEditorial5ACompactHeadline) -- story 5 keeps the untouched
  // default, so it's excluded here rather than risk re-deriving a value
  // that might not exactly match whatever story.articleData's own prototype
  // already carries for it.
  const headlineOverride =
    options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID && baseStory.templateStoryNumber !== 5
      ? {
          fontSize: baseStory.headlineFontSize,
          lineHeight: baseStory.headlineLineHeight,
          lineHeightMode: baseStory.headlineLineHeightMode as "percentage",
        }
      : undefined;
  // IndianCity5A's left rail is a single "सार-समाचार" (news-in-brief) section,
  // not 4 separately-labelled boxes -- the label is a hardcoded kicker on the
  // rail's first (topmost) box only, printing once above the whole stack.
  // Vichar Manthan's one-column boxes, in English only. Derived here as well
  // as at the draft's own call site below, because this function's result
  // REPLACES that draft entirely -- a flag set on only one of the two never
  // reaches the printed page (the same trap disableCaption documents above).
  const preferThirdSubheadingAsHeadline =
    options?.templateId === AKHAND_VICHAR_MANTHAN_6A_TEMPLATE_ID &&
    language === "english" &&
    AKHAND_VICHAR_MANTHAN_6A_NARROW_SLOTS.includes(baseStory.templateStoryNumber ?? 0);
  const kickerOverrideText =
    options?.templateId === "IndianCity5A" && baseStory.templateStoryNumber === 1
      ? "सार-समाचार"
      : options?.templateId === "CliffFrontSep15" && baseStory.templateStoryNumber === 8
        ? "संबंधित खबर"
        : undefined;

  for (const requestedWords of requestedTiers) {
    const candidateData = transformTypography(
      applyNewswireImportTypography(
        {
          ...createArticleDataFromNewswireStory(
            baseStory,
            item,
            language,
            bylineName,
            subheadingStyle,
            requestedWords,
            options?.inlineColumnSubheadings,
            options?.inlineSubheadingColor,
            disableCaption,
            disableKicker,
            headlineOverride,
            stripBodyDateline,
            preferSecondaryHeadlineAsHeadline,
            kickerOverrideText,
            preferThirdSubheadingAsHeadline,
          ),
          headlineColor: finalHeadlineColor,
          subheadlineBanner: finalSubheadlineBanner,
          containerStyles: finalContainerStyles,
        },
        language,
        options,
        usesRaggedRightBody(baseStory, item),
      ),
    );

    const candidateStory: StoryFrame = {
      ...baseStory,
      articleData: candidateData,
      contentLanguage: language,
    };
    const candidateLayout = composeArticleBox(candidateStory, candidateData, baseStory.compositionSettings);
    const emptyLines = Math.max(0, candidateLayout.metrics.hiddenLines === 0 ? candidateLayout.body.remainingLineCount : 0);
    const hiddenLines = Math.max(0, candidateLayout.metrics.hiddenLines);
    const fillPercent = candidateLayout.metrics.bodyFillPercent;
    const whitespacePercent = candidateLayout.metrics.bodyWhitespacePercent;
    const overflow = candidateLayout.body.overflow || hiddenLines > 0;
    const candidate = { articleData: candidateData, emptyLines, fillPercent, hiddenLines, whitespacePercent, overflow };

    if (sandboxFit) {
      if (!overflow && emptyLines <= MAX_ACCEPTABLE_EMPTY_BODY_LINES && whitespacePercent <= MAX_ACCEPTABLE_BODY_WHITESPACE_PERCENT) {
        return candidateData;
      }
      if (!bestCandidate ||
          (bestCandidate.overflow && !overflow) ||
          (bestCandidate.overflow === overflow && (overflow
            ? hiddenLines < bestCandidate.hiddenLines
            : whitespacePercent < bestCandidate.whitespacePercent ||
              (whitespacePercent === bestCandidate.whitespacePercent && fillPercent > bestCandidate.fillPercent)))) {
        bestCandidate = candidate;
      }
      continue;
    }

    if (emptyLines <= MAX_ACCEPTABLE_EMPTY_BODY_LINES && whitespacePercent <= MAX_ACCEPTABLE_BODY_WHITESPACE_PERCENT) {
      return candidateData;
    }

    if (
      !bestCandidate ||
      whitespacePercent < bestCandidate.whitespacePercent ||
      (whitespacePercent === bestCandidate.whitespacePercent && hiddenLines < bestCandidate.hiddenLines) ||
      (hiddenLines === bestCandidate.hiddenLines && whitespacePercent === bestCandidate.whitespacePercent && fillPercent > bestCandidate.fillPercent) ||
      (
        whitespacePercent === bestCandidate.whitespacePercent &&
        hiddenLines === bestCandidate.hiddenLines &&
        fillPercent === bestCandidate.fillPercent &&
        emptyLines < bestCandidate.emptyLines
      )
    ) {
      bestCandidate = candidate;
    }
  }

  return bestCandidate?.articleData ?? transformTypography(
    applyNewswireImportTypography(
      createArticleDataFromNewswireStory(
        baseStory,
        item,
        language,
        bylineName,
        subheadingStyle,
        initialCapacity,
        options?.inlineColumnSubheadings,
        options?.inlineSubheadingColor,
        disableCaption,
        disableKicker,
        headlineOverride,
        stripBodyDateline,
        preferSecondaryHeadlineAsHeadline,
        kickerOverrideText,
        preferThirdSubheadingAsHeadline,
      ),
      language,
      options,
      usesRaggedRightBody(baseStory, item),
    ),
  );
};

type NewswireImportOptions = {
  sandboxRuntime?: RuntimeLayout;
  sectionCategories?: readonly [string, string];
  templateId?: TemplateId;
  insideHeaderHeightOverridePt?: number;
  /**
   * Which kind of page the wizard is generating. "front" reserves the masthead
   * band and marks the page as the front page so the canvas draws the masthead
   * instead of the folio strip. Defaults to "inside".
   */
  pageKind?: PageKind;
  languageMode?: PageLanguageMode;
  /** cliffdemo1 Urdu edition. NOT a PageLanguageMode member — see
   *  cliffDemo1UrduPublisher for why that union must not be widened. */
  urduMode?: boolean;
  /** The Urdu layout picked for this page, when the wizard offered one. */
  urduLayoutId?: string;
  bylineName?: string;
  /**
   * Set only by the unattended "generate all pages" batch flow
   * (EditorCanvas.tsx), never by the interactive single-page wizard —
   * the editorial live feed carries no real photos, and on an unattended
   * run there's no one to notice or fix a stray image, so batch-generated
   * editorial pages suppress every inside image and print only the
   * publisher's own signed author portraits. The interactive wizard's
   * existing editorial image behavior is untouched by this flag.
   */
  isBatchGeneration?: boolean;
  /** NMS bundle: reserve a circular reporter portrait beside the byline. */
  nmsBylinePortrait?: boolean;
  editorialAuthorDefaults?: {
    name: string;
    imageUrl: string;
  } | null;
  editorialAuthorSelections?: Array<{
    name: string;
    imageUrl: string;
  } | null>;
  colouredHeadings?: boolean;
  tintedStoryBackground?: boolean;
  tintColor?: string;
  inlineColumnSubheadings?: boolean;
  inlineSubheadingColor?: string;
  palettePreset?: NewswireSubheadingPreset;
  subheadingStyle: {
    backgroundColor: string;
    textColor: string;
    borderColor: string;
    backgroundOpacity: number;
  };
  headlineAlignment?: ArticleData["typography"]["headlineAlignment"];
  bodyAlignment?: ArticleData["typography"]["bodyAlignment"];
  professionalJustification?: boolean;
  categoryPageNumbers?: Record<string, number>;
  /**
   * Article id -> the page that article was actually planned onto, for the
   * skybox's top-row teasers. Wins over categoryPageNumbers: that map only
   * says which page a *category* lives on, which is not a promise about the
   * specific story in the box (see skyboxTeaserPlan.ts).
   */
  skyboxTeaserPageByArticleId?: Record<string, number>;
  customLayout?: { slots: any[] };
  /**
   * Set only by the dedicated Advertisement Page tab. Its boxes are cut from
   * whatever the ads leave, so photos in them are decorative page furniture
   * rather than reported news pictures, and the publisher does not want a
   * source line printed under them.
   */
  isAdvertisementPage?: boolean;
  customStories?: StoryFrame[];
  /** One or more advertisements to embed within this page (front/inside/editorial), shelf-packed from the bottom-right corner, with real stories filling the rest — see PageAdvertisementPlacement. Ignored when customLayout is already set (the dedicated Advertisement Page tab supplies its own). */
  pageAdvertisements?: PageAdvertisement[];
};

const getMissingLanguageMessage = (languageMode: PageLanguageMode, language: ArticleLanguage) => {
  if (languageMode === "bilingual") {
    return "Not enough bilingual articles are available for the selected page layout.";
  }

  return `Not enough ${language === "english" ? "English" : "Hindi"} articles are available to generate this page.`;
};

const selectUnusedNewswireArticle = (
  articles: NewswireStory[],
  usedIds: Set<string>,
  language: ArticleLanguage,
  requestedWords: number,
) => articles.find((article) =>
  !usedIds.has(article.id) &&
  hasMeaningfulLocalizedContent(article, language, requestedWords),
);

const isFrontPageLeadCategoryArticle = (article: NewswireStory): boolean => {
  const category = String(article.category ?? "").trim().toLowerCase();
  return category === "national" || category === "international";
};

const isFrontPageTopStorySlot = (slot: any, topY: number, options?: NewswireImportOptions): boolean =>
  options?.pageKind === "front" && Math.abs(Number(slot.y ?? 0) - topY) <= 12;

const resolveCategoryPageNumber = (
  categoryPageNumbers: Record<string, number> | undefined,
  category: string,
): number | undefined => {
  if (!categoryPageNumbers || !category.trim()) {
    return undefined;
  }

  const direct = categoryPageNumbers[category];
  if (Number.isFinite(direct)) {
    return direct;
  }

  const normalized = category.trim().toLowerCase();
  const matched = Object.entries(categoryPageNumbers).find(([key]) => key.trim().toLowerCase() === normalized);
  return Number.isFinite(matched?.[1]) ? matched?.[1] : undefined;
};

const getActiveContentBounds = (document: NewspaperDocument, pageId: NewspaperPageId) => {
  const page = document.pages.find(p => p.id === pageId);
  if (page && [CLIFF_DUAL_SECTION_MASTER.id, SWADESH_PLAIN_NINE_MASTER.id, SHABD_PAGE1_MASTER.id, SHABD_PAGE8_MASTER.id, SHABD_PAGE7_MASTER.id, SHABD_PAGE6_MASTER.id, SHABD_PAGE5_MASTER.id, SHABD_PAGE4_MASTER.id, SHABD_PAGE3_MASTER.id, SHABD_PAGE2_MASTER.id, BHOPAL_PAGE2_MASTER.id, SWADESH_PAGE3_MASTER.id, SWADESH_PAGE4_MASTER.id, SWADESH_PAGE5_MASTER.id, SWADESH_PAGE6_MASTER.id, SWADESH_PAGE7_MASTER.id, SWADESH_PAGE8_MASTER.id, SWADESH_PAGE1_MASTER.id].includes(page.masterPage.id)) {
    const m = page.masterPage;
    return { x: m.contentX * 72, y: m.contentY * 72, width: m.contentWidth * 72, height: m.contentHeight * 72 };
  }
  return resolveHeaderReservedContentBounds(document, pageId) ?? CONTENT_BOUNDS;
};

// A few measured source frames extend fractionally into the native margin.
// Preserve that existing extent when editing instead of shifting the frame.
const preserveNativeStoryBounds = (bounds: typeof CONTENT_BOUNDS, story: StoryFrame): typeof CONTENT_BOUNDS => {
  if (!isReferenceTemplate(story.compositionSettings.editorialTemplateId)) return bounds;
  const x = Math.min(bounds.x, story.x), y = Math.min(bounds.y, story.y);
  return { x, y, width: Math.max(bounds.x + bounds.width, story.x + story.width) - x,
    height: Math.max(bounds.y + bounds.height, story.y + story.height) - y };
};

const normalizeAssetIdPart = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "image";

const createNewswireImageAsset = (
  item: NewswireStory,
  fallbackIndex: number,
  imageUrl: string = item.imageUrl,
): NewspaperAsset | null => {
  if (!imageUrl) {
    return null;
  }

  const id = `newswire-${normalizeAssetIdPart(item.id || item.headline || imageUrl)}-${fallbackIndex + 1}`;
  const now = new Date().toISOString();

  return {
    id,
    type: "image",
    name: item.headline || `Newswire image ${fallbackIndex + 1}`,
    filename: imageUrl.split("/").pop()?.split("?")[0] || `${id}.jpg`,
    originalFilename: imageUrl,
    colorSpace: "RGB",
    createdAt: now,
    modifiedAt: now,
    credit: "",
    photographer: "",
    caption: item.imageCaption || item.caption,
    keywords: [],
    section: item.category,
    tags: ["newswire", item.category].filter(Boolean),
    usageCount: 0,
    linkedFrames: [],
    linkMode: "linked",
    linkStatus: "ok",
    thumbnailUrl: imageUrl,
    previewUrl: imageUrl,
    source: imageUrl,
    metadata: {
      newswireId: item.id,
      sourceUrl: item.sourceUrl,
    },
  };
};

export const createStoryFrame = ({
  id,
  templateStoryNumber,
  name,
  category = "city",
  tags = [],
  status = "draft",
  locked = false,
  hidden = false,
  x,
  y,
  width,
  height,
  role,
  priority = "secondary",
  columnStart = 1,
  columnSpan = getDefaultStoryColumnSpan(priority),
  imageEnabled = getDefaultImageSettingsForPriority(priority).imageEnabled,
  imageAlignment = getDefaultImageSettingsForPriority(priority).imageAlignment,
  imageColumnSpan = getDefaultImageSettingsForPriority(priority).imageColumnSpan,
  imageColumnStart,
  imageHeight = getDefaultImageSettingsForPriority(priority).imageHeight,
  imageHeightMode = getDefaultImageSettingsForPriority(priority).imageHeightMode,
  imageHeightPreset = getDefaultImageSettingsForPriority(priority).imageHeightPreset,
  imageHeightProtection = getDefaultImageSettingsForPriority(priority).imageHeightProtection,
  autoSizeImage = getDefaultImageSettingsForPriority(priority).autoSizeImage,
  imageWrapMode = getDefaultImageSettingsForPriority(priority).imageWrapMode,
  imageShapeType = getDefaultImageSettingsForPriority(priority).imageShapeType,
  imageShapePoints = getDefaultImageSettingsForPriority(priority).imageShapePoints,
  imageCrop = getDefaultImageSettingsForPriority(priority).imageCrop,
  wrapContourPoints = getDefaultImageSettingsForPriority(priority).wrapContourPoints,
  wrapTextOffset = getDefaultImageSettingsForPriority(priority).wrapTextOffset,
  sourceWidth,
  sourceHeight,
  headlineFontFamily,
  fontSizeOverrides,
  headlineFontSize = getDefaultStoryTypographySettings(priority).headlineFontSize,
  subheadlineFontSize = getDefaultStoryTypographySettings(priority).subheadlineFontSize,
  bodyFontSize = getDefaultStoryTypographySettings(priority).bodyFontSize,
  headlineLineHeight = getDefaultStoryTypographySettings(priority).headlineLineHeight,
  subheadlineLineHeight = getDefaultStoryTypographySettings(priority).subheadlineLineHeight,
  bodyLineHeight = getDefaultStoryTypographySettings(priority).bodyLineHeight,
  headlineLineHeightMode = getDefaultStoryTypographySettings(priority).headlineLineHeightMode,
  subheadlineLineHeightMode = getDefaultStoryTypographySettings(priority).subheadlineLineHeightMode,
  bodyLineHeightMode = getDefaultStoryTypographySettings(priority).bodyLineHeightMode,
  headlineLeadingValue = getDefaultStoryTypographySettings(priority).headlineLeadingValue,
  subheadlineLeadingValue = getDefaultStoryTypographySettings(priority).subheadlineLeadingValue,
  bodyLeadingValue = getDefaultStoryTypographySettings(priority).bodyLeadingValue,
  headlineWeight = getDefaultStoryTypographySettings(priority).headlineWeight,
  subheadlineWeight = getDefaultStoryTypographySettings(priority).subheadlineWeight,
  autoFitHeadline = getDefaultStoryTypographySettings(priority).autoFitHeadline,
  autoBalanceHeadline = getDefaultStoryTypographySettings(priority).autoBalanceHeadline,
  enableHyphenation = getDefaultStoryTypographySettings(priority).enableHyphenation,
  forceFullWidthHeadlines = getDefaultStoryTypographySettings(priority).forceFullWidthHeadlines,
  headlineLayoutMode = getDefaultStoryTypographySettings(priority).headlineLayoutMode,
  articleData = prototypeArticle,
  compositionSettings = initialCompositionSettings,
}: ArticleBoxModel & {
  id: StoryFrameId;
  templateStoryNumber?: StoryFrame["templateStoryNumber"];
  name?: StoryFrame["name"];
  category?: StoryFrame["category"];
  tags?: StoryFrame["tags"];
  status?: StoryFrame["status"];
  locked?: StoryFrame["locked"];
  hidden?: StoryFrame["hidden"];
  role?: StoryFrame["role"];
  priority?: StoryFrame["priority"];
  columnStart?: StoryColumnSpan;
  columnSpan?: StoryColumnSpan;
} & Partial<StoryImageSettings> & Partial<StoryTypographySettings> & {
  articleData?: ArticleData;
  compositionSettings?: ArticleCompositionSettings;
}): StoryFrame => ({
  id,
  templateStoryNumber,
  name,
  category,
  tags,
  status,
  locked,
  hidden,
  x,
  y,
  width,
  height,
  role,
  priority,
  columnStart,
  columnSpan,
  imageEnabled,
  imageAlignment,
  imageColumnSpan,
  imageColumnStart,
  imageHeight,
  imageHeightMode,
  imageHeightPreset,
  imageHeightProtection,
  autoSizeImage,
  imageWrapMode,
  imageShapeType,
  imageShapePoints,
  imageCrop,
  wrapContourPoints,
  wrapTextOffset,
  sourceWidth,
  sourceHeight,
  headlineFontFamily,
  fontSizeOverrides,
  headlineFontSize,
  subheadlineFontSize,
  bodyFontSize,
  headlineLineHeight,
  subheadlineLineHeight,
  bodyLineHeight,
  headlineLineHeightMode,
  subheadlineLineHeightMode,
  bodyLineHeightMode,
  headlineLeadingValue,
  subheadlineLeadingValue,
  bodyLeadingValue,
  headlineWeight,
  subheadlineWeight,
  autoFitHeadline,
  autoBalanceHeadline,
  enableHyphenation,
  forceFullWidthHeadlines,
  headlineLayoutMode,
  articleData: cloneArticleData(articleData),
  compositionSettings: {
    ...compositionSettings,
  },
  dirtyFlags: createCleanDirtyFlags(),
});

const initialStories: StoryFrame[] = [
  createStoryFrame({
    id: "story-1",
    x: 72,
    y: 90,
    width: 360,
    height: 540,
  }),
];
const initialDocument = createDocumentFromStoryFrames(initialStories);
const initialActivePageId = initialDocument.pages[0]?.id ?? "page-1";

const createStoryFrameFromDocumentPlacement = (
  story: NewspaperStoryObject,
  placement: NewspaperPageObject["stories"][number],
  document: NewspaperDocument,
): StoryFrame => {
  const photoAsset = story.photo ? document.assets[story.photo] : null;
  const restoredFrame = createStoryFrame({
    id: story.id,
    name: story.name,
    category: story.category,
    tags: story.tags,
    status: story.status,
    locked: placement.locked ?? story.locked,
    hidden: placement.hidden ?? story.hidden,
    role: placement.role,
    priority: placement.priority,
    columnStart: placement.columnStart,
    columnSpan: placement.columnSpan,
    x: placement.x,
    y: placement.y,
    width: placement.width,
    height: placement.height,
    articleData: createArticleDataFromStoryObject(story),
    compositionSettings: initialCompositionSettings,
    ...story.imageSettings,
    sourceWidth: photoAsset?.width ?? story.imageSettings?.sourceWidth,
    sourceHeight: photoAsset?.height ?? story.imageSettings?.sourceHeight,
    ...story.typography,
  });
  if (story.sandboxLayout) return { ...restoredFrame, contentLanguage: story.sandboxLayout.language, compositionSettings: structuredClone(story.sandboxLayout.settings) };
  if (story.cliffDualSection) {
    return { ...restoredFrame, templateStoryNumber: story.cliffDualSection.slotNumber,
      contentLanguage: story.cliffDualSection.language, compositionSettings: structuredClone(story.cliffDualSection.settings),
      articleData: { ...restoredFrame.articleData, headlineColor: story.cliffDualSection.headlineColor } };
  }
  if (story.swadeshPlainNine) {
    return { ...restoredFrame, templateStoryNumber: story.swadeshPlainNine.slotNumber,
      contentLanguage: story.swadeshPlainNine.language,
      compositionSettings: structuredClone(story.swadeshPlainNine.settings),
      articleData: { ...restoredFrame.articleData, ...story.swadeshPlainNine.colors } };
  }
  if (story.swadeshPage4) {
    const prepared = prepareSwadeshPage4Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage4.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage4.slotNumber, contentLanguage: story.swadeshPage4.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage1) {
    const prepared = prepareSwadeshPage1Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage1.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage1.slotNumber,
      contentLanguage: story.swadeshPage1.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage2) {
    const prepared = prepareShabdPage2Story({ ...restoredFrame, templateStoryNumber: story.shabdPage2.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage2.slotNumber,
      contentLanguage: story.shabdPage2.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage3) {
    const prepared = prepareShabdPage3Story({ ...restoredFrame, templateStoryNumber: story.shabdPage3.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage3.slotNumber,
      contentLanguage: story.shabdPage3.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage4) {
    const prepared = prepareShabdPage4Story({ ...restoredFrame, templateStoryNumber: story.shabdPage4.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage4.slotNumber,
      contentLanguage: story.shabdPage4.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage5) {
    const prepared = prepareShabdPage5Story({ ...restoredFrame, templateStoryNumber: story.shabdPage5.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage5.slotNumber,
      articleData: { ...restoredFrame.articleData, summaryBullets: story.shabdPage5.summaryBullets }, contentLanguage: story.shabdPage5.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage6) {
    const prepared = prepareShabdPage6Story({ ...restoredFrame, templateStoryNumber: story.shabdPage6.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage6.slotNumber,
      articleData: { ...restoredFrame.articleData, summaryBullets: story.shabdPage6.summaryBullets }, contentLanguage: story.shabdPage6.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage7) {
    const prepared = prepareShabdPage7Story({ ...restoredFrame, templateStoryNumber: story.shabdPage7.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage7.slotNumber,
      articleData: { ...restoredFrame.articleData, summaryBullets: story.shabdPage7.summaryBullets }, contentLanguage: story.shabdPage7.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage8) {
    const prepared = prepareShabdPage8Story({ ...restoredFrame, templateStoryNumber: story.shabdPage8.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage8.slotNumber,
      articleData: { ...restoredFrame.articleData, summaryBullets: story.shabdPage8.summaryBullets }, contentLanguage: story.shabdPage8.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.shabdPage1) {
    const prepared = prepareShabdPage1Story({ ...restoredFrame, templateStoryNumber: story.shabdPage1.slotNumber }, Boolean(story.photo) && story.imageSettings.imageEnabled);
    return { ...restoredFrame, templateStoryNumber: story.shabdPage1.slotNumber,
      articleData: { ...restoredFrame.articleData, summaryBullets: story.shabdPage1.summaryBullets }, contentLanguage: story.shabdPage1.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage8) {
    const prepared = prepareSwadeshPage8Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage8.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage8.slotNumber,
      contentLanguage: story.swadeshPage8.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage7) {
    const prepared = prepareSwadeshPage7Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage7.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage7.slotNumber,
      contentLanguage: story.swadeshPage7.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage6) {
    const prepared = prepareSwadeshPage6Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage6.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage6.slotNumber,
      contentLanguage: story.swadeshPage6.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage5) {
    const prepared = prepareSwadeshPage5Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage5.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage5.slotNumber,
      contentLanguage: story.swadeshPage5.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.swadeshPage3) {
    const prepared = prepareSwadeshPage3Story({ ...restoredFrame, templateStoryNumber: story.swadeshPage3.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.swadeshPage3.slotNumber,
      contentLanguage: story.swadeshPage3.language, compositionSettings: prepared.compositionSettings };
  }
  if (story.bhopalPage2) {
    const prepared = prepareBhopalPage2Story({ ...restoredFrame, templateStoryNumber: story.bhopalPage2.slotNumber }, Boolean(story.photo));
    return { ...restoredFrame, templateStoryNumber: story.bhopalPage2.slotNumber,
      contentLanguage: story.bhopalPage2.language, compositionSettings: prepared.compositionSettings,
      articleData: { ...restoredFrame.articleData, editorPortraitUrl: story.bhopalPage2.portraitSource } };
  }
  return restoredFrame;
};

const withSyncedDocument = (
  document: NewspaperDocument,
  stories: StoryFrame[],
  pageId: NewspaperPageId = document.settings.activePageId ?? document.pages[0]?.id ?? "page-1",
) => ({
  stories,
  document: updateDocumentPageFromStoryFrames(document, stories, pageId),
});

export const loadStoriesForPage = (document: NewspaperDocument, pageId: NewspaperPageId): StoryFrame[] =>
  getStoryFramesForPage(document, pageId, createStoryFrameFromDocumentPlacement).filter(
    (story, index, allStories) => allStories.findIndex((candidate) => candidate.id === story.id) === index,
  );

const refreshActivePageStories = (
  document: NewspaperDocument,
  pageId: NewspaperPageId,
  selectedFrameId: NewspaperFrameId | null,
) => {
  const stories = loadStoriesForPage(document, pageId);
  const selectedFrame = selectedFrameId ? document.frames[selectedFrameId] : null;
  const selectedStoryId =
    selectedFrame?.storyId && stories.some((story) => story.id === selectedFrame.storyId)
      ? selectedFrame.storyId
      : stories[0]?.id ?? null;

  return {
    stories,
    selectedStoryId,
    selectedObjects: selectedStoryId
      ? [{ storyId: selectedStoryId, objectType: "headline" as const, bounds: null }]
      : [],
  };
};

const findFrameIdForStory = (
  document: NewspaperDocument,
  pageId: NewspaperPageId,
  storyId: StoryFrameId | null,
) => {
  if (!storyId) {
    return null;
  }

  const page = document.pages.find((candidate) => candidate.id === pageId);

  return (
    page?.frameIds.find((frameId) => document.frames[frameId]?.storyId === storyId) ??
    page?.stories.find((placement) => placement.storyId === storyId)?.id ??
    null
  );
};

type EditorActions = {
  selectFrame: (frameId: NewspaperFrameId, additive?: boolean) => void;
  renameFrame: (frameId: NewspaperFrameId, name: string) => void;
  setFrameLocked: (frameId: NewspaperFrameId, locked: boolean) => void;
  setFrameHidden: (frameId: NewspaperFrameId, hidden: boolean) => void;
  reorderFrameLayer: (frameId: NewspaperFrameId, action: "bring-forward" | "send-backward" | "bring-to-front" | "send-to-back") => void;
  moveFrameBefore: (sourceFrameId: NewspaperFrameId, targetFrameId: NewspaperFrameId) => void;
  duplicateSelectedFrame: () => void;
  deleteSelectedFrame: () => void;
  groupSelectedFrames: () => void;
  ungroupSelectedFrames: () => void;
  soloFrame: (frameId: NewspaperFrameId) => void;
  setActivePage: (pageId: NewspaperPageId) => void;
  addEditionPage: (position?: "end" | "before" | "after") => void;
  duplicateActivePage: () => void;
  deleteActivePage: () => void;
  moveActivePage: (direction: "up" | "down") => void;
  updateActivePageProperties: (
    update: Partial<{
      sectionName: string;
      status: EditionPageStatus;
      colorLabel: EditionPageColorLabel;
      locked: boolean;
      hidden: boolean;
      masterPageId: NewspaperMasterPageId | "none";
    }>,
  ) => void;
  createMasterPage: () => void;
  duplicateMasterPage: (masterId: NewspaperMasterPageId) => void;
  renameMasterPage: (masterId: NewspaperMasterPageId, name: string) => void;
  deleteMasterPage: (masterId: NewspaperMasterPageId) => void;
  applyMasterToActivePage: (masterId: NewspaperMasterPageId | null) => void;
  detachActivePageMaster: () => void;
  overrideActivePageMasterElement: (elementId: NewspaperMasterElementId) => void;
  setCanvasMode: (canvasMode: EditionCanvasMode) => void;
  createStory: () => void;
  generateStoryLayout: (storyCount?: number) => void;
  generateFiveStoryLayout: () => void;
  importNewswireStories: (
    category: string,
    articles: NewswireStory[],
    options: NewswireImportOptions,
  ) => void;
  replaceStoryArticleFromNewswire: (
    storyId: StoryFrameId,
    article: NewswireStory,
    options: NewswireImportOptions,
  ) => void;
  clearPlacementWarning: () => void;
  applySwadeshPage4Horoscope: (expectedCopy: string, payload: Page4HoroscopePayload) => void;
  selectStory: (storyId: StoryFrameId, additive?: boolean) => void;
  selectStories: (storyIds: StoryFrameId[]) => void;
  selectStoriesInRect: (bounds: ArticleBoxModel, additive?: boolean) => void;
  selectAllStories: () => void;
  selectObject: (
    storyId: StoryFrameId,
    objectType: EditorObjectType,
    selectionBounds?: EditorSelectionBounds | null,
    additive?: boolean,
  ) => void;
  setSelectedObjectType: (objectType: EditorObjectType) => void;
  setSelectedRichTextRange: (range: EditorTextRange | null) => void;
  setSelectedParagraphIndex: (index: number) => void;
  setTypographyEditingScope: (scope: TypographyEditingScope) => void;
  setEditingMode: (mode: EditorEditingMode) => void;
  setCaretPosition: (position: number | null) => void;
  clearSelection: () => void;
  moveSelectedStories: (delta: Point) => void;
  resizeSelectedStoriesUniform: (scale: number) => void;
  deleteSelectedStories: () => void;
  setSelectedStoriesLocked: (locked: boolean) => void;
  duplicateSelectedStories: () => void;
  groupSelectedStories: () => void;
  ungroupSelectedStories: () => void;
  alignSelectedStories: (alignment: "left" | "right" | "top" | "bottom" | "center-horizontal" | "center-vertical") => void;
  distributeSelectedStories: (
    distribution: "horizontal-spacing" | "vertical-spacing" | "equal-width" | "equal-height" | "match-largest" | "match-smallest",
  ) => void;
  undoMultiSelectionOperation: () => void;
  redoMultiSelectionOperation: () => void;
  importAssets: (assets: AssetImportDescriptor[]) => void;
  placeAssetInSelectedFrame: (assetId: NewspaperAssetId) => void;
  replaceStoryImage: (storyId: string, descriptor: AssetImportDescriptor) => void;
  deleteAsset: (assetId: NewspaperAssetId) => void;
  relinkAsset: (assetId: NewspaperAssetId, source: string) => void;
  setAssetStatus: (assetId: NewspaperAssetId, status: "ok" | "missing" | "broken" | "moved" | "renamed") => void;
  createAdvertisementBooking: (input: AdvertisementBookingInput) => void;
  updateAdvertisementLifecycle: (adId: NewspaperAdvertisementId, status: NewspaperAdvertisementStatus) => void;
  createAdvertisementFrame: (adId?: NewspaperAdvertisementId | null) => void;
  autoPlaceAdvertisements: () => void;
  placeAdvertisementInSelectedFrame: (adId: NewspaperAdvertisementId) => void;
  replaceAdvertisementArtwork: (adId: NewspaperAdvertisementId, assetId: NewspaperAssetId | null) => void;
  createDocumentStyle: (input: StyleCreateInput) => void;
  duplicateDocumentStyle: (styleId: NewspaperStyleId) => void;
  renameDocumentStyle: (styleId: NewspaperStyleId, name: string) => void;
  updateDocumentStyle: (styleId: NewspaperStyleId, patch: StyleUpdateInput) => void;
  deleteDocumentStyle: (styleId: NewspaperStyleId) => void;
  applyDocumentStyle: (targetId: string, styleId: NewspaperStyleId) => void;
  markDocumentStyleOverride: (targetId: string) => void;
  clearDocumentStyleOverrides: (targetId: string) => void;
  importDocumentStyles: (source: string, format: StyleImportFormat) => void;
  exportDocumentStyles: (format: StyleExportFormat) => string;
  updateSelectedStoryArticleData: <Key extends keyof ArticleData>(
    key: Key,
    value: ArticleData[Key],
  ) => void;
  updateSelectedStoryCompositionSettings: <Key extends keyof ArticleCompositionSettings>(
    key: Key,
    value: ArticleCompositionSettings[Key],
  ) => void;
  updateSelectedStoryImageSettings: <Key extends keyof StoryImageSettings>(
    key: Key,
    value: StoryImageSettings[Key],
  ) => void;
  /**
   * Zoom/slide of the picture inside its frame (the frame itself is the
   * composer's). Story-scoped rather than selection-scoped because it is
   * committed at the end of a canvas drag, which must not depend on what the
   * selection happens to be by then.
   */
  updateStoryImageCrop: (storyId: StoryFrameId, crop: Pick<StoryImageCropSettings, "x" | "y" | "zoom">) => void;
  updateSelectedStoryTypographySettings: <Key extends keyof StoryTypographySettings>(
    key: Key,
    value: StoryTypographySettings[Key],
  ) => void;
  resetSelectedStoryTypographyToPriorityDefaults: () => void;
  updateSelectedStoryPriority: (priority: StoryFrame["priority"]) => void;
  renameStory: (storyId: StoryFrameId, name: string) => void;
  duplicateStory: (storyId: StoryFrameId) => void;
  deleteStory: (storyId: StoryFrameId) => void;
  confirmSmartDelete: () => void;
  cancelSmartDelete: () => void;
  reorderStory: (storyId: StoryFrameId, direction: "up" | "down") => void;
  setStoryLocked: (storyId: StoryFrameId, locked: boolean) => void;
  setStoryHidden: (storyId: StoryFrameId, hidden: boolean) => void;
  updateStoryPriority: (storyId: StoryFrameId, priority: StoryFrame["priority"]) => void;
  updateSelectedStoryColumnSpan: (columnSpan: StoryColumnSpan) => void;
  setPageType: (pageType: PageType) => void;
  applyHeaderSetDraft: (draft: {
    profileId: string;
    profile: PublicationProfile;
    frontLayout: HeaderLayoutKind;
    insideLayout: InsideHeaderLayoutKind;
  }) => void;
  updatePublicationProfile: (profileId: string, patch: Partial<PublicationProfile>) => void;
  setHeaderBannerImage: (kind: "front" | "inside", url: string, maskColors?: string[]) => void;
  setInsideHeaderHeight: (height: number) => void;
  setHeaderAccentColor: (color: string) => void;
  setFrontTeaserImageOverride: (url: string) => void;
  setFrontTeaserAutoPick: (headline: string, imageUrl: string) => void;
  setAbsoluteFrontTeaserSlots: (slots: Array<{ category: string; headline: string; imageUrl: string; pageNumber: number }>) => void;
  setFrontHeaderLayout: (layout: HeaderLayoutKind) => void;
  setInsideHeaderLayout: (layout: InsideHeaderLayoutKind) => void;
  saveActiveHeaderSetAs: (name: string) => void;
  duplicateActiveHeaderSet: () => void;
  renameActiveHeaderSet: (name: string) => void;
  deleteActiveHeaderSet: () => void;
  activateHeaderSet: (headerSetId: string) => void;
  setActiveHeaderSetAsDefault: () => void;
  exportActiveHeaderSet: () => string;
  importHeaderSet: (payload: string) => void;
  importHeaderLogoAsset: (
    profileId: string,
    role: "color" | "monochrome",
    descriptor: AssetImportDescriptor,
  ) => void;
  setActiveHeaderLocked: (locked: boolean) => void;
  setActiveHeaderHidden: (hidden: boolean) => void;
  resetActiveHeaderLayouts: () => void;
  setActiveHeaderSectionOverride: (input: {
    sectionName: string;
    displayName?: string;
    layout?: InsideHeaderLayoutKind;
    accentColor?: string;
    websiteSlug?: string;
  }) => void;
  removeActiveHeaderSectionOverride: (sectionName: string) => void;
  overrideActivePageHeader: (input: {
    sectionName: string;
    layout?: InsideHeaderLayoutKind;
    accentColor?: string;
  }) => void;
  returnActivePageToMasterHeader: () => void;
  undoHeaderOperation: () => void;
  redoHeaderOperation: () => void;
  toggleProductionView: () => void;
  togglePerformanceProfiler: () => void;
  moveStory: (storyId: StoryFrameId, position: Point) => void;
  resizeStory: (storyId: StoryFrameId, articleBox: ArticleBoxModel) => void;
  beginLiveResize: (
    storyId: StoryFrameId,
    articleBox: ArticleBoxModel,
    handle: LiveResizeHandle,
    pointer: LiveResizePointer,
  ) => void;
  updateLiveResize: (pointer: LiveResizePointer) => void;
  endLiveResize: () => void;
  cancelLiveResize: () => void;
  beginLiveMove: (storyId: StoryFrameId, articleBox: ArticleBoxModel, pointer: LiveResizePointer) => void;
  updateLiveMove: (pointer: LiveResizePointer) => void;
  endLiveMove: () => void;
  cancelLiveMove: () => void;
  setSmartLayoutEnabled: (enabled: boolean) => void;
  setZoom: (zoom: number) => void;
  setZoomLimits: (limits: { min: number; max: number }) => void;
  zoomIn: () => void;
  zoomOut: () => void;
};

type EditorStore = {
  document: NewspaperDocument;
  activePageId: NewspaperPageId;
  canvasMode: EditionCanvasMode;
  stories: StoryFrame[];
  selectedFrameId: string | null;
  selectedFrameIds: NewspaperFrameId[];
  selectedStoryId: StoryFrameId | null;
  selectedObjectType: EditorObjectType;
  selectedObjects: EditorSelectedObject[];
  selectedRichTextRange: EditorTextRange | null;
  selectedParagraphIndex: number;
  typographyEditingScope: TypographyEditingScope;
  editingMode: EditorEditingMode;
  caretPosition: number | null;
  selectionBounds: EditorSelectionBounds | null;
  pageType: PageType;
  placementWarning: string | null;
  productionView: boolean;
  performanceProfilerEnabled: boolean;
  zoom: number;
  zoomLimits: { min: number; max: number };
  smartLayout: {
    enabled: boolean;
  };
  liveResizePreviewDrawCommands: PreviewDrawCommand[];
} & EditorActions;

/**
 * Desktop zoom range -- unchanged, and the default everywhere.
 */
export const ZOOM_LIMITS = { min: 0.35, max: 1.5 } as const;

/**
 * Phones only. A whole 13x21in page needs roughly 0.23 to fit a small
 * handset, which the desktop floor of 0.35 cannot express. Applied by
 * EditorCanvas via setZoomLimits when the viewport is compact, so desktop
 * keeps exactly the range it always had.
 */
export const COMPACT_ZOOM_LIMITS = { min: 0.15, max: 2.4 } as const;

const clampStoryPosition = (position: Point, size: Size): Point => ({
  x: clamp(position.x, CONTENT_BOUNDS.x, CONTENT_BOUNDS.x + CONTENT_BOUNDS.width - size.width),
  y: clamp(position.y, CONTENT_BOUNDS.y, CONTENT_BOUNDS.y + CONTENT_BOUNDS.height - size.height),
});

const clampStoryPositionToBounds = (
  position: Point,
  size: Size,
  contentBounds: typeof CONTENT_BOUNDS = CONTENT_BOUNDS,
): Point => ({
  x: clamp(position.x, contentBounds.x, contentBounds.x + contentBounds.width - size.width),
  y: clamp(position.y, contentBounds.y, contentBounds.y + contentBounds.height - size.height),
});

const normalizeStoryGeometry = (
  articleBox: ArticleBoxModel & { compositionSettings?: StoryFrame["compositionSettings"] },
  contentBounds: typeof CONTENT_BOUNDS = CONTENT_BOUNDS,
): ArticleBoxModel => {
  const minimum = referenceMinimumSize(articleBox);
  const native = isReferenceTemplate(articleBox.compositionSettings?.editorialTemplateId);
  const position = { x: articleBox.x, y: articleBox.y };
  const snappedPosition = native ? position : snapPoint(position);
  const boundedPosition = {
    x: clamp(
      snappedPosition.x,
      contentBounds.x,
      contentBounds.x + contentBounds.width - minimum.width,
    ),
    y: clamp(
      snappedPosition.y,
      contentBounds.y,
      contentBounds.y + contentBounds.height - minimum.height,
    ),
  };
  const maxSizeFromPosition = {
    width: contentBounds.x + contentBounds.width - boundedPosition.x,
    height: contentBounds.y + contentBounds.height - boundedPosition.y,
  };
  const size = {
    width: Math.max(articleBox.width, minimum.width),
    height: Math.max(articleBox.height, minimum.height),
  };
  const snappedSize = native ? size : snapSize(size);

  return {
    x: native ? boundedPosition.x : snapValue(boundedPosition.x),
    y: native ? boundedPosition.y : snapValue(boundedPosition.y),
    width: Math.min(snappedSize.width, maxSizeFromPosition.width),
    height: Math.min(snappedSize.height, maxSizeFromPosition.height),
  };
};

const updateStory = (
  stories: StoryFrame[],
  storyId: StoryFrameId,
  update: (story: StoryFrame) => StoryFrame,
) => stories.map((story) => (story.id === storyId ? update(story) : story));

const rangesOverlap = (startA: number, endA: number, startB: number, endB: number) =>
  Math.max(startA, startB) < Math.min(endA, endB);

const rectsOverlap = (
  first: ArticleBoxModel,
  second: ArticleBoxModel,
) =>
  rangesOverlap(first.x, first.x + first.width, second.x, second.x + second.width) &&
  rangesOverlap(first.y, first.y + first.height, second.y, second.y + second.height);

const storyOverlapsAnother = (
  stories: StoryFrame[],
  storyId: StoryFrameId,
  candidate: ArticleBoxModel,
) =>
  stories.some((story) => {
    if (story.id === storyId || !rectsOverlap(candidate, story)) return false;
    const original = stories.find(s => s.id === storyId);
    const contains = (outer: ArticleBoxModel, inner: ArticleBoxModel) => outer.x <= inner.x + .01 && outer.y <= inner.y + .01 && outer.x + outer.width >= inner.x + inner.width - .01 && outer.y + outer.height >= inner.y + inner.height - .01;
    if (original && isReferenceTemplate(original.compositionSettings.editorialTemplateId) && rectsOverlap(original, story) && (contains(original, story) || contains(story, original))) return !(contains(candidate, story) || contains(story, candidate));
    return true;
  });

const rectContains = (bounds: ArticleBoxModel, story: StoryFrame) =>
  story.x >= bounds.x &&
  story.y >= bounds.y &&
  story.x + story.width <= bounds.x + bounds.width &&
  story.y + story.height <= bounds.y + bounds.height;

const getStoryIdsFromFrameIds = (
  document: NewspaperDocument,
  frameIds: NewspaperFrameId[],
) =>
  frameIds
    .map((frameId) => document.frames[frameId]?.storyId)
    .filter((storyId): storyId is StoryFrameId => Boolean(storyId));

const getSelectedStoryIds = (state: EditorStore) => {
  const ids = new Set<StoryFrameId>(getStoryIdsFromFrameIds(state.document, state.selectedFrameIds));

  if (state.selectedStoryId) {
    ids.add(state.selectedStoryId);
  }

  return [...ids].filter((storyId) => state.stories.some((story) => story.id === storyId)).sort();
};

const getSelectionFrameIds = (
  document: NewspaperDocument,
  pageId: NewspaperPageId,
  storyIds: StoryFrameId[],
) =>
  storyIds
    .map((storyId) => findFrameIdForStory(document, pageId, storyId))
    .filter((frameId): frameId is NewspaperFrameId => Boolean(frameId));

const getSelectionBounds = (stories: StoryFrame[]) => {
  const left = Math.min(...stories.map((story) => story.x));
  const top = Math.min(...stories.map((story) => story.y));
  const right = Math.max(...stories.map((story) => story.x + story.width));
  const bottom = Math.max(...stories.map((story) => story.y + story.height));

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
};

const cloneStoryWithOffset = (story: StoryFrame, id: StoryFrameId, offset: number): StoryFrame => ({
  ...story,
  id,
  name: `${story.name ?? (richTextToPlainText(story.articleData.headline) || story.id)} Copy`,
  x: snapValue(story.x + offset),
  y: snapValue(story.y + offset),
  articleData: cloneArticleData(story.articleData),
  tags: [...(story.tags ?? [])],
  locked: false,
  hidden: false,
  status: "draft",
  dirtyFlags: mergeDirtyFlags(createCleanDirtyFlags(), {
    geometryDirty: true,
    compositionDirty: true,
    renderDirty: true,
  }),
});

const buildPreviewCommandsFromUpdates = (
  updates: { storyId: string; after: ArticleBoxModel }[],
): PreviewDrawCommand[] =>
  updates.map((update, index) => ({
    id: ["preview-command", "multi-selection", update.storyId, index].join(":"),
    kind: "frame-outline",
    frameId: update.storyId,
    rect: { ...update.after },
    stroke: "#247a48",
    fill: "rgba(36, 122, 72, 0.08)",
    opacity: 1,
    dash: [4, 4],
    zIndex: index,
  }));

const commitMultiStoryGeometry = ({
  state,
  operation,
  rects,
}: {
  state: EditorStore;
  operation: "move-story" | "resize-story";
  rects: Record<string, ArticleBoxModel>;
}) => {
  const selectedIds = Object.keys(rects).filter((storyId) => state.stories.some((story) => story.id === storyId));

  if (selectedIds.length === 0) {
    return {
      placementWarning: "No selected stories",
    };
  }

  const frames = createLayoutFrameSnapshots(state.stories, state.activePageId);
  const snapshot = analyzeLayoutSnapshot({
    pageId: state.activePageId,
    pageBounds: PAGE_RECT,
    contentBounds: CONTENT_BOUNDS,
    columns: createLayoutColumns(),
    frames,
  });
  const proposed = new Map(
    snapshot.visibleFrames.map((frame) => [
      frame.id,
      {
        x: rects[frame.id]?.x ?? frame.x,
        y: rects[frame.id]?.y ?? frame.y,
        width: rects[frame.id]?.width ?? frame.width,
        height: rects[frame.id]?.height ?? frame.height,
      },
    ]),
  );
  const solution = buildLayoutSolution({
    snapshot,
    proposed,
    unresolvedCollisionCount: 0,
    warnings: [],
    errors: [],
  });

  multiSelectionSessionManager.begin({
    pageId: state.activePageId,
    operation,
    beforePageSnapshot: createGeometrySnapshot(frames),
  });
  const previewUpdates = solution.geometryChanges
    .filter((change) => change.changed)
    .map((change) => ({ storyId: change.frameId, after: change.after }));
  multiSelectionSessionManager.preview({
    preview: {
      id: ["preview-layout", "multi-selection", Date.now()].join(":"),
      sequence: 1,
      sourceFrameId: selectedIds[0],
      resizeDirection: operation === "move-story" ? "horizontal" : "vertical",
      requiredSpace: 0,
      status: "ready",
      frames: solution.geometryChanges.map((change) => ({
        frameId: change.frameId,
        role: selectedIds.includes(change.frameId) ? "source" : "affected",
        before: change.before,
        after: change.after,
        changed: change.changed,
      })),
      warnings: [],
      constraintViolations: [],
      solution,
      metrics: {
        snapshotTimeMs: 0,
        constraintTimeMs: 0,
        neighborTimeMs: 0,
        spaceTimeMs: 0,
        patchTimeMs: 0,
        solveTimeMs: 0,
        diffTimeMs: 0,
        totalTimeMs: 0,
      },
    },
    force: true,
  });
  const commit = commitLayoutSolution({
    stories: state.stories,
    document: state.document,
    pageId: state.activePageId,
    solution,
  });

  if (!commit.committed) {
    multiSelectionSessionManager.rollback();

    return {
      placementWarning: commit.errors[0] ?? "Multi-selection operation rolled back",
    };
  }

  multiSelectionSessionManager.commit({
    afterPageSnapshot: createGeometrySnapshot(commit.stories),
    commitTimeMs: 0,
    transaction: {
      layoutSolution: solution,
    },
  });

  return {
    stories: commit.stories,
    document: commit.document,
    selectedFrameIds: getSelectionFrameIds(commit.document, state.activePageId, selectedIds),
    selectedStoryId: selectedIds.at(-1) ?? null,
    selectedObjects: selectedIds.map((storyId) => ({ storyId, objectType: "headline" as const, bounds: null })),
    liveResizePreviewDrawCommands: buildPreviewCommandsFromUpdates(previewUpdates),
    placementWarning: commit.warnings[0] ?? null,
  };
};

const createLayoutFrameSnapshots = (
  stories: StoryFrame[],
  pageId: NewspaperPageId,
) =>
  stories.map((story, index) => ({
    id: story.id,
    pageId,
    storyId: story.id,
    kind: "story" as const,
    locked: Boolean(story.locked),
    hidden: Boolean(story.hidden),
    pinned: false,
    priority: story.priority,
    columnStart: story.columnStart,
    columnSpan: story.columnSpan,
    zIndex: index,
    x: story.x,
    y: story.y,
    width: story.width,
    height: story.height,
  }));

const createLayoutColumns = () =>
  createColumnGrid({
    pageWidth: DEFAULT_PAGE_MASTER.width,
    contentX: DEFAULT_PAGE_MASTER.contentX,
    contentWidth: DEFAULT_PAGE_MASTER.contentWidth,
    columnCount: DEFAULT_PAGE_MASTER.columns,
    gutter: DEFAULT_PAGE_MASTER.gutter,
  }).map((column) => ({
    index: column.index + 1,
    x: toPoints(column.x),
    y: CONTENT_BOUNDS.y,
    width: toPoints(column.width),
    height: CONTENT_BOUNDS.height,
  }));

const markRebalancedStoriesDirty = (
  previousStories: StoryFrame[],
  nextStories: StoryFrame[],
): StoryFrame[] => {
  const previousById = new Map(previousStories.map((story) => [story.id, story]));

  return nextStories.map((story) => {
    const previous = previousById.get(story.id);
    const geometryChanged =
      !previous ||
      previous.width !== story.width ||
      previous.height !== story.height ||
      previous.columnStart !== story.columnStart ||
      previous.columnSpan !== story.columnSpan;

    if (!geometryChanged) {
      return story;
    }

    return markStoryDirty(story, {
      geometryDirty: true,
      compositionDirty: true,
      renderDirty: true,
    });
  });
};

const getRoleFromPriority = (priority: StoryFrame["priority"]): StoryFrame["role"] => {
  if (priority === "secondary") {
    return "medium";
  }

  if (priority === "filler") {
    return "brief";
  }

  return priority;
};

const applyPageCompositionToStories = (stories: StoryFrame[]): StoryFrame[] => {
  const composition = composeEditorialPage({
    storyCount: stories.length,
    pageWidth: PAGE_BOUNDS.width,
    pageHeight: PAGE_BOUNDS.height,
    contentX: CONTENT_BOUNDS.x,
    contentY: CONTENT_BOUNDS.y,
    contentWidth: CONTENT_BOUNDS.width,
    contentHeight: CONTENT_BOUNDS.height,
  });

  if (!composition) {
    return stories;
  }

  return stories.map((story, index) => {
    const slot = composition.slots[index];

    return {
      ...story,
      role: slot.role,
      priority: slot.role === "medium" ? "secondary" : slot.role,
      columnStart: slot.columnStart as StoryColumnSpan,
      columnSpan: slot.columnSpan as StoryColumnSpan,
      x: slot.x,
      y: slot.y,
      width: slot.width,
      height: slot.height,
      imageEnabled: story.imageEnabled,
      compositionSettings: {
        ...story.compositionSettings,
      },
      dirtyFlags: mergeDirtyFlags(story.dirtyFlags, {
        geometryDirty: true,
        compositionDirty: true,
        renderDirty: true,
      }),
    };
  });
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  document: initialDocument,
  activePageId: initialActivePageId,
  canvasMode: "single",
  stories: initialStories,
  selectedFrameId: findFrameIdForStory(initialDocument, initialActivePageId, initialStories[0].id),
  selectedFrameIds: [findFrameIdForStory(initialDocument, initialActivePageId, initialStories[0].id)].filter(
    (frameId): frameId is NewspaperFrameId => Boolean(frameId),
  ),
  selectedStoryId: initialStories[0].id,
  selectedObjectType: "headline",
  selectedObjects: [{ storyId: initialStories[0].id, objectType: "headline", bounds: null }],
  selectedRichTextRange: null,
  selectedParagraphIndex: 0,
  typographyEditingScope: "story",
  editingMode: "none",
  caretPosition: null,
  selectionBounds: null,
  pageType: "city",
  placementWarning: null,
  productionView: false,
  performanceProfilerEnabled: false,
  smartLayout: {
    enabled: false,
  },
  liveResizePreviewDrawCommands: [],
  zoom: 0.45,
  zoomLimits: ZOOM_LIMITS,

  selectFrame: (frameId, additive = false) =>
    set((state) => {
      const frame = state.document.frames[frameId];

      if (!frame) {
        return state;
      }

      const selectedFrameIds = additive
        ? state.selectedFrameIds.includes(frameId)
          ? state.selectedFrameIds.filter((selectedId) => selectedId !== frameId)
          : [...state.selectedFrameIds, frameId]
        : [frameId];

      if (frame.pageId !== state.activePageId) {
        const syncedDocument = updateDocumentPageFromStoryFrames(
          state.document,
          state.stories,
          state.activePageId,
        );
        const targetStories = loadStoriesForPage(syncedDocument, frame.pageId);
        const selectedStoryId =
          frame.storyId && targetStories.some((story) => story.id === frame.storyId)
            ? frame.storyId
            : targetStories[0]?.id ?? null;
        const targetPage = syncedDocument.pages.find((page) => page.id === frame.pageId);

        return {
          document: {
            ...syncedDocument,
            settings: {
              ...syncedDocument.settings,
              activePageId: frame.pageId,
            },
          },
          activePageId: frame.pageId,
          pageType: targetPage?.pageType ?? state.pageType,
          stories: targetStories,
          selectedFrameId: frameId,
          selectedFrameIds,
          selectedStoryId,
          selectedObjectType: "headline",
          selectedObjects: [],
          selectedRichTextRange: null,
          editingMode: "none",
          caretPosition: null,
          selectionBounds: null,
        };
      }

      const selectedStoryId =
        frame.storyId && state.stories.some((story) => story.id === frame.storyId)
          ? frame.storyId
          : state.selectedStoryId;

      return {
        selectedFrameId: frameId,
        selectedFrameIds,
        selectedStoryId,
        selectedObjectType: "headline",
        selectedObjects: [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
      };
    }),

  renameFrame: (frameId, name) =>
    set((state) => ({
      document: updateFrameManagerProperties(state.document, frameId, { name }),
    })),

  setFrameLocked: (frameId, locked) =>
    set((state) => {
      const document = updateFrameManagerProperties(state.document, frameId, { locked });
      const refreshed = refreshActivePageStories(document, state.activePageId, state.selectedFrameId);

      return {
        document,
        ...refreshed,
      };
    }),

  setFrameHidden: (frameId, hidden) =>
    set((state) => {
      const document = updateFrameManagerProperties(state.document, frameId, { hidden });
      const refreshed = refreshActivePageStories(document, state.activePageId, state.selectedFrameId);

      return {
        document,
        ...refreshed,
      };
    }),

  reorderFrameLayer: (frameId, action) =>
    set((state) => ({
      document: reorderFrameLayer(state.document, frameId, action),
      selectedFrameId: frameId,
      selectedFrameIds: [frameId],
    })),

  moveFrameBefore: (sourceFrameId, targetFrameId) =>
    set((state) => ({
      document: moveFrameBefore(state.document, sourceFrameId, targetFrameId),
      selectedFrameId: sourceFrameId,
      selectedFrameIds: [sourceFrameId],
    })),

  duplicateSelectedFrame: () =>
    set((state) => {
      if (!state.selectedFrameId) {
        return state;
      }

      const document = duplicateFrame(state.document, state.selectedFrameId);

      return {
        document,
        placementWarning: "Frame duplicated. Shared-story frame previews remain synchronized in Layers.",
      };
    }),

  deleteSelectedFrame: () =>
    set((state) => {
      if (!state.selectedFrameId) {
        return state;
      }

      const document = deleteFrame(state.document, state.selectedFrameId);
      const nextSelectedFrameId =
        document.pages
          .find((page) => page.id === state.activePageId)
          ?.frameIds.find((frameId) => frameId !== state.selectedFrameId) ?? null;
      const refreshed = refreshActivePageStories(document, state.activePageId, nextSelectedFrameId);

      return {
        document,
        selectedFrameId: nextSelectedFrameId,
        selectedFrameIds: nextSelectedFrameId ? [nextSelectedFrameId] : [],
        ...refreshed,
      };
    }),

  groupSelectedFrames: () =>
    set((state) => ({
      document: groupFrames(state.document, state.selectedFrameIds),
    })),

  ungroupSelectedFrames: () =>
    set((state) => ({
      document: ungroupFrames(state.document, state.selectedFrameIds),
    })),

  soloFrame: (frameId) =>
    set((state) => {
      const frame = state.document.frames[frameId];

      if (!frame) {
        return state;
      }

      const page = state.document.pages.find((candidate) => candidate.id === frame.pageId);
      const pageFrameIds = page?.frameIds ?? [];
      const shouldUnsolo = pageFrameIds
        .filter((candidateFrameId) => candidateFrameId !== frameId)
        .every((candidateFrameId) => state.document.frames[candidateFrameId]?.hidden);
      const frames = Object.fromEntries(
        Object.entries(state.document.frames).map(([candidateFrameId, candidateFrame]) => [
          candidateFrameId,
          pageFrameIds.includes(candidateFrameId)
            ? {
                ...candidateFrame,
                hidden: shouldUnsolo ? false : candidateFrameId !== frameId,
                metadata: {
                  ...candidateFrame.metadata,
                  updatedAt: new Date().toISOString(),
                },
              }
            : candidateFrame,
        ]),
      );
      const document = {
        ...state.document,
        frames,
      };
      const refreshed = refreshActivePageStories(document, state.activePageId, frameId);

      return {
        document,
        selectedFrameId: frameId,
        selectedFrameIds: [frameId],
        ...refreshed,
      };
    }),

  setActivePage: (pageId) =>
    set((state) => {
      if (pageId === state.activePageId) {
        return {};
      }

      const syncedDocument = updateDocumentPageFromStoryFrames(
        state.document,
        state.stories,
        state.activePageId,
      );
      const targetStories = loadStoriesForPage(syncedDocument, pageId);
      const targetPage = syncedDocument.pages.find((page) => page.id === pageId);
      const selectedStoryId = targetStories[0]?.id ?? null;

      return {
        document: {
          ...syncedDocument,
          settings: {
            ...syncedDocument.settings,
            activePageId: pageId,
          },
        },
        activePageId: pageId,
        stories: targetStories,
        pageType: targetPage?.pageType ?? state.pageType,
        selectedStoryId,
        selectedFrameId: findFrameIdForStory(syncedDocument, pageId, selectedStoryId),
        selectedFrameIds: [findFrameIdForStory(syncedDocument, pageId, selectedStoryId)].filter(
          (frameId): frameId is NewspaperFrameId => Boolean(frameId),
        ),
        selectedObjectType: "headline",
        selectedObjects: selectedStoryId
          ? [{ storyId: selectedStoryId, objectType: "headline", bounds: null }]
          : [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: null,
      };
    }),

  addEditionPage: (position = "end") =>
    set((state) => {
      const syncedDocument = updateDocumentPageFromStoryFrames(
        state.document,
        state.stories,
        state.activePageId,
      );
      const activeIndex = syncedDocument.pages.findIndex((page) => page.id === state.activePageId);
      const insertIndex =
        position === "before"
          ? Math.max(activeIndex, 0)
          : position === "after"
            ? Math.max(activeIndex + 1, 0)
            : syncedDocument.pages.length;
      const nextDocument = addPage(syncedDocument, insertIndex);
      const activePageId = nextDocument.settings.activePageId ?? nextDocument.pages.at(-1)?.id ?? state.activePageId;

      return {
        document: nextDocument,
        activePageId,
        stories: [],
        selectedStoryId: null,
        selectedFrameId: null,
        selectedFrameIds: [],
        selectedObjects: [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: null,
      };
    }),

  duplicateActivePage: () =>
    set((state) => {
      const syncedDocument = updateDocumentPageFromStoryFrames(
        state.document,
        state.stories,
        state.activePageId,
      );
      const nextDocument = duplicatePage(syncedDocument, state.activePageId);
      const activePageId = nextDocument.settings.activePageId ?? nextDocument.pages.at(-1)?.id ?? state.activePageId;
      const stories = loadStoriesForPage(nextDocument, activePageId);
      const selectedStoryId = stories[0]?.id ?? null;

      return {
        document: nextDocument,
        activePageId,
        stories,
        selectedStoryId,
        selectedFrameId: findFrameIdForStory(nextDocument, activePageId, selectedStoryId),
        selectedFrameIds: [findFrameIdForStory(nextDocument, activePageId, selectedStoryId)].filter(
          (frameId): frameId is NewspaperFrameId => Boolean(frameId),
        ),
        selectedObjects: selectedStoryId
          ? [{ storyId: selectedStoryId, objectType: "headline", bounds: null }]
          : [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: null,
      };
    }),

  deleteActivePage: () =>
    set((state) => {
      const syncedDocument = updateDocumentPageFromStoryFrames(
        state.document,
        state.stories,
        state.activePageId,
      );
      const activeIndex = syncedDocument.pages.findIndex((page) => page.id === state.activePageId);
      const nextDocument = deletePage(syncedDocument, state.activePageId);
      const nextPage =
        nextDocument.pages[Math.min(Math.max(activeIndex, 0), nextDocument.pages.length - 1)] ??
        nextDocument.pages[0];
      const activePageId = nextPage?.id ?? state.activePageId;
      const stories = loadStoriesForPage(nextDocument, activePageId);
      const selectedStoryId = stories[0]?.id ?? null;

      return {
        document: {
          ...nextDocument,
          settings: {
            ...nextDocument.settings,
            activePageId,
          },
        },
        activePageId,
        stories,
        selectedStoryId,
        selectedFrameId: findFrameIdForStory(nextDocument, activePageId, selectedStoryId),
        selectedFrameIds: [findFrameIdForStory(nextDocument, activePageId, selectedStoryId)].filter(
          (frameId): frameId is NewspaperFrameId => Boolean(frameId),
        ),
        selectedObjects: selectedStoryId
          ? [{ storyId: selectedStoryId, objectType: "headline", bounds: null }]
          : [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: nextDocument.pages.length === syncedDocument.pages.length ? "Cannot delete the last page" : null,
      };
    }),

  moveActivePage: (direction) =>
    set((state) => {
      const syncedDocument = updateDocumentPageFromStoryFrames(
        state.document,
        state.stories,
        state.activePageId,
      );
      const activeIndex = syncedDocument.pages.findIndex((page) => page.id === state.activePageId);

      if (activeIndex < 0) {
        return {};
      }

      const nextIndex = direction === "up" ? activeIndex - 1 : activeIndex + 1;
      const nextDocument = movePage(syncedDocument, state.activePageId, nextIndex);

      return {
        document: nextDocument,
        placementWarning: null,
      };
    }),

  updateActivePageProperties: (update) =>
    set((state) => {
      const nextDocument = updatePageProperties(state.document, state.activePageId, update);
      const activePage = nextDocument.pages.find((page) => page.id === state.activePageId);

      return {
        document: nextDocument,
        pageType: activePage?.pageType ?? state.pageType,
      };
    }),

  createMasterPage: () =>
    set((state) => ({
      document: createDocumentMasterPage(state.document, `Master ${Object.keys(state.document.masters ?? {}).length + 1}`),
      placementWarning: null,
    })),

  duplicateMasterPage: (masterId) =>
    set((state) => ({
      document: duplicateDocumentMasterPage(state.document, masterId),
      placementWarning: null,
    })),

  renameMasterPage: (masterId, name) =>
    set((state) => ({
      document: renameDocumentMasterPage(state.document, masterId, name),
      placementWarning: null,
    })),

  deleteMasterPage: (masterId) =>
    set((state) => ({
      document: deleteDocumentMasterPage(state.document, masterId),
      placementWarning: null,
    })),

  applyMasterToActivePage: (masterId) =>
    set((state) => ({
      document: applyMasterToPage(state.document, state.activePageId, masterId),
      placementWarning: null,
    })),

  detachActivePageMaster: () =>
    set((state) => ({
      document: detachMasterFromPage(state.document, state.activePageId),
      placementWarning: null,
    })),

  overrideActivePageMasterElement: (elementId) =>
    set((state) => ({
      document: overrideMasterElementOnPage(state.document, state.activePageId, elementId),
      placementWarning: "Master element overridden locally. It is now editable on this page.",
    })),

  setCanvasMode: (canvasMode) =>
    set((state) => ({
      canvasMode,
      document: setDocumentCanvasMode(state.document, canvasMode),
    })),

  createStory: () =>
    set((state) => {
      const nextStoryNumber = Object.keys(state.document.stories).length + 1;
      const nextId = `story-${nextStoryNumber}`;
      const firstStory = state.stories[0] ?? initialStories[0];
      const targetComposition = composeEditorialPage({
        storyCount: state.stories.length + 1,
        pageWidth: PAGE_BOUNDS.width,
        pageHeight: PAGE_BOUNDS.height,
        contentX: CONTENT_BOUNDS.x,
        contentY: CONTENT_BOUNDS.y,
        contentWidth: CONTENT_BOUNDS.width,
        contentHeight: CONTENT_BOUNDS.height,
      });

      if (state.stories.length + 1 > 13) {
        return {
          placementWarning: "Page is full",
        };
      }

      if (targetComposition) {
        const nextSlot = targetComposition.slots[targetComposition.slots.length - 1];
        const nextStory = createStoryFrame({
          id: nextId,
          role: nextSlot.role,
          priority: nextSlot.role === "medium" ? "secondary" : nextSlot.role,
          columnStart: Math.min(Math.max(nextSlot.columnStart, 1), 6) as StoryColumnSpan,
          columnSpan: Math.min(Math.max(nextSlot.columnSpan, 1), 6) as StoryColumnSpan,
          x: nextSlot.x,
          y: nextSlot.y,
          width: nextSlot.width,
          height: nextSlot.height,
          articleData: {
            ...prototypeArticle,
            headline: `${richTextToPlainText(prototypeArticle.headline)} ${state.stories.length + 1}`,
          },
          compositionSettings: {
            ...firstStory.compositionSettings,
          },
        });
        const composedStories = applyPageCompositionToStories([...state.stories, nextStory]);

        return {
          ...withSyncedDocument(state.document, composedStories, state.activePageId),
          selectedStoryId: nextStory.id,
          selectedFrameId: findFrameIdForStory(
            updateDocumentPageFromStoryFrames(state.document, composedStories, state.activePageId),
            state.activePageId,
            nextStory.id,
          ),
          selectedFrameIds: [
            findFrameIdForStory(
              updateDocumentPageFromStoryFrames(state.document, composedStories, state.activePageId),
              state.activePageId,
              nextStory.id,
            ),
          ].filter((frameId): frameId is NewspaperFrameId => Boolean(frameId)),
          selectedObjectType: "headline",
          selectedObjects: [{ storyId: nextStory.id, objectType: "headline", bounds: null }],
          selectedRichTextRange: null,
          editingMode: "none",
          caretPosition: null,
          selectionBounds: null,
          placementWarning: null,
        };
      }

      const placement = findStoryPlacement({
        stories: state.stories,
        preferredSize: getDefaultStorySize(),
        pageWidth: PAGE_BOUNDS.width,
        pageHeight: PAGE_BOUNDS.height,
        contentX: CONTENT_BOUNDS.x,
        contentY: CONTENT_BOUNDS.y,
        contentWidth: CONTENT_BOUNDS.width,
        contentHeight: CONTENT_BOUNDS.height,
      });

      if (!placement.storyFrame) {
        return {
          placementWarning: placement.warning,
        };
      }

      const nextStory = createStoryFrame({
        id: nextId,
        x: placement.storyFrame.x,
        y: placement.storyFrame.y,
        width: placement.storyFrame.width,
        height: placement.storyFrame.height,
        articleData: {
          ...prototypeArticle,
          headline: `${richTextToPlainText(prototypeArticle.headline)} ${state.stories.length + 1}`,
        },
        compositionSettings: firstStory.compositionSettings,
      });

      const nextStories = [...state.stories, nextStory];

      return {
        ...withSyncedDocument(state.document, nextStories, state.activePageId),
        selectedStoryId: nextStory.id,
        selectedFrameId: findFrameIdForStory(
          updateDocumentPageFromStoryFrames(state.document, nextStories, state.activePageId),
          state.activePageId,
          nextStory.id,
        ),
        selectedFrameIds: [
          findFrameIdForStory(
            updateDocumentPageFromStoryFrames(state.document, nextStories, state.activePageId),
            state.activePageId,
            nextStory.id,
          ),
        ].filter((frameId): frameId is NewspaperFrameId => Boolean(frameId)),
        selectedObjectType: "headline",
        selectedObjects: [{ storyId: nextStory.id, objectType: "headline", bounds: null }],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: null,
      };
    }),

  generateStoryLayout: (storyCount = 5) =>
    set((state) => {
      const layout = generateRandomStoryLayout({
        storyCount,
        pageWidth: PAGE_BOUNDS.width,
        contentX: CONTENT_BOUNDS.x,
        contentY: CONTENT_BOUNDS.y,
        contentWidth: CONTENT_BOUNDS.width,
        contentHeight: CONTENT_BOUNDS.height,
        columnCount: DEFAULT_PAGE_MASTER.columns,
        gutter: toPoints(DEFAULT_PAGE_MASTER.gutter),
      });
      const storyNumberOffset = Object.keys(state.document.stories).length;
      const stories = layout.slots.map((slot) =>
        createStoryFrame({
          id: `story-${storyNumberOffset + slot.storyNumber}`,
          templateStoryNumber: slot.storyNumber,
          role: getRoleFromPriority(slot.priority),
          priority: slot.priority,
          columnStart: Math.min(Math.max(slot.columnStart, 1), DEFAULT_PAGE_MASTER.columns) as StoryColumnSpan,
          columnSpan: Math.min(Math.max(slot.columnSpan, 1), DEFAULT_PAGE_MASTER.columns) as StoryColumnSpan,
          x: slot.x,
          y: slot.y,
          width: slot.width,
          height: slot.height,
          articleData: {
            ...prototypeArticle,
            headline:
              slot.storyNumber === 1
                ? prototypeArticle.headline
                : `${richTextToPlainText(prototypeArticle.headline)} ${slot.storyNumber}`,
            columnCount: Math.min(Math.max(slot.columnSpan, 1), DEFAULT_PAGE_MASTER.columns),
          },
          compositionSettings: {
            ...initialCompositionSettings,
          },
        }),
      );

      return {
        ...withSyncedDocument(state.document, stories, state.activePageId),
        selectedStoryId: stories[0]?.id ?? null,
        selectedFrameId: findFrameIdForStory(
          updateDocumentPageFromStoryFrames(state.document, stories, state.activePageId),
          state.activePageId,
          stories[0]?.id ?? null,
        ),
        selectedFrameIds: [
          findFrameIdForStory(
            updateDocumentPageFromStoryFrames(state.document, stories, state.activePageId),
            state.activePageId,
            stories[0]?.id ?? null,
          ),
        ].filter((frameId): frameId is NewspaperFrameId => Boolean(frameId)),
        selectedObjectType: "headline",
        selectedObjects: stories[0] ? [{ storyId: stories[0].id, objectType: "headline", bounds: null }] : [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: null,
      };
    }),

  generateFiveStoryLayout: () => get().generateStoryLayout(5),

  importNewswireStories: (category, articles, options) =>
    set((state) => {
      if (options?.templateId === SHABD_PAGE1_ID) articles = articles.map(prepareShabdPage1Newswire);
      if (options?.templateId === SHABD_PAGE8_ID) articles = articles.map(prepareShabdPage8Newswire);
      if (options?.templateId === SHABD_PAGE7_ID) articles = articles.map(prepareShabdPage7Newswire);
      if (options?.templateId === SHABD_PAGE6_ID) articles = articles.map(prepareShabdPage6Newswire);
      if (options?.templateId === SHABD_PAGE5_ID) articles = articles.map(prepareShabdPage5Newswire);
      if (articles.length === 0) {
        return {
          placementWarning: "No news articles found for this category",
        };
      }
      const cliffCategories = options?.templateId === CLIFF_DUAL_SECTION_ID
        ? options.sectionCategories ?? CLIFF_DUAL_SECTION_DEFAULTS : null;
      const cliffAssignments = cliffCategories ? assignCliffSectionArticles(articles, cliffCategories) : null;
      const hasAnyNewswireImage = articles.some((a) => Boolean(a.imageUrl));

      // ── Step 1: Classify every incoming article by word count ──────────────
      const classified = classifyArticles(articles);

      // ── Step 2: Build a modular layout calibrated to the article classes ───
      // Assign a column span from each class's default, capped to page columns.
      // The page master's six columns, unless the chosen template states its
      // own. Only the editorial page does — it is traced off a printed sheet
      // set on four — so every news layout resolves to exactly what it did
      // before.
      const pageColumnCount = options?.templateId
        ? getTemplateColumnCount(options.templateId, DEFAULT_PAGE_MASTER.columns)
        : DEFAULT_PAGE_MASTER.columns;
      const classifiedForLayout = classified.map(({ sizeClass }) => {
        const defaultSpan = ARTICLE_SIZE_CLASS_CONFIG[sizeClass].defaultColumnSpan;
        return {
          sizeClass,
          columnSpan: Math.min(defaultSpan, pageColumnCount),
        };
      });

      // Front-page generation starts below the masthead band; inside pages use
      // the full content box exactly as before.
      const layoutBounds = getPageKindContentBounds(
        options?.pageKind,
        options?.templateId,
        options?.insideHeaderHeightOverridePt,
      );

      // An advertisement embedded in a regular page (as opposed to the
      // dedicated, ad-only Advertisement Page tab, which builds its own
      // explicit customLayout) — computed against this exact page kind's own
      // layoutBounds so it's placed and the residual editorial space is
      // carved out consistently with whatever layout would otherwise run
      // here. Only takes effect when the caller didn't already pass an
      // explicit customLayout, so the dedicated Advertisement Page path
      // (which always does) is completely unaffected.
      const pageAdvertisementResult =
        options?.templateId !== CLIFF_DUAL_SECTION_ID && options?.templateId !== SHABD_PAGE2_ID && options?.templateId !== SHABD_PAGE3_ID && options?.templateId !== SHABD_PAGE4_ID && options?.templateId !== SHABD_PAGE5_ID && options?.templateId !== SHABD_PAGE6_ID && options?.templateId !== SHABD_PAGE7_ID && options?.templateId !== SHABD_PAGE8_ID && options?.templateId !== SHABD_PAGE1_ID && options?.templateId !== BHOPAL_PAGE2_ID && options?.templateId !== SWADESH_PAGE3_ID && options?.templateId !== SWADESH_PAGE4_ID && options?.templateId !== SWADESH_PAGE5_ID && options?.templateId !== SWADESH_PAGE6_ID && options?.templateId !== SWADESH_PAGE1_ID && options?.templateId !== SWADESH_PAGE8_ID && options?.templateId !== SWADESH_PAGE7_ID && options?.pageAdvertisements?.length && !options?.customLayout
          ? buildPageAdvertisementsLayout(options.pageAdvertisements, layoutBounds, Math.max(1, articles.length))
          : null;
      const resolvedCustomLayout = options?.sandboxRuntime ?? options?.customLayout ?? pageAdvertisementResult?.customLayout;
      let resolvedCustomStories = pageAdvertisementResult
        ? [
            ...(options?.customStories ?? []),
            ...pageAdvertisementResult.adStoryFrameParamsList.map((params) => createStoryFrame(params)),
          ]
        : options?.customStories;

      const layout = resolvedCustomLayout
        ? resolvedCustomLayout
        : options?.templateId
        ? generateTemplateLayout({
            templateId: options.templateId,
            rowGapPt: isCompactEnglishIndianInsidePage(options.templateId, options.pageKind ?? "inside", options.languageMode)
              ? ENGLISH_INDIAN_INSIDE_ROW_GAP_PT : undefined,
            pageWidth: PAGE_BOUNDS.width,
            contentX: layoutBounds.x,
            contentY: layoutBounds.y,
            contentWidth: layoutBounds.width,
            contentHeight: layoutBounds.height,
            columnCount: pageColumnCount,
            gutter: toPoints(options.templateId === SWADESH_PLAIN_NINE_ID ? SWADESH_PLAIN_NINE_MASTER.gutter : DEFAULT_PAGE_MASTER.gutter),
          })
        : generateModularStoryLayout({
            classifiedArticles: classifiedForLayout,
            pageWidth: PAGE_BOUNDS.width,
            contentX: layoutBounds.x,
            contentY: layoutBounds.y,
            contentWidth: layoutBounds.width,
            contentHeight: layoutBounds.height,
            columnCount: pageColumnCount,
            gutter: toPoints(DEFAULT_PAGE_MASTER.gutter),
          });

      const storyNumberOffset = 0; // Replace existing stories entirely.
      const layoutSlots = options?.templateId === SWADESH_PAGE4_ID ? layout.slots.filter(slot => slot.storyNumber !== 7) : layout.slots;
      // A nested sidebar (a slot placed inside another slot rather than beside
      // it) has to be carved out of its parent's body, or the two overprint.
      // Collect those rectangles against the parent's story number.
      const insetSlotsByParent = new Map<number, any[]>();
      for (const insetSlot of layoutSlots as any[]) {
        const parentStoryNumber = insetSlot?.insetParentStoryNumber;

        if (typeof parentStoryNumber !== "number") {
          continue;
        }

        insetSlotsByParent.set(parentStoryNumber, [
          ...(insetSlotsByParent.get(parentStoryNumber) ?? []),
          insetSlot,
        ]);
      }
      const languageMode = options.languageMode ?? "hindi";
      const bylineName = options.bylineName?.trim() ?? "";
      const usedNewswireIds = new Set<string>();
      // Route articles by image availability to slot width: a story with no
      // image reads cleanest in a narrow (1-2 col) box that has no room for a
      // photo anyway, while a story WITH an image is wasted there — reserve
      // those for wider (3-6 col) slots where the image actually renders.
      // Two pools, tried before falling back to the full unrestricted pool
      // (so a category with too few image/no-image stories to go around
      // still fills every slot instead of failing).
      const imageArticles = articles.filter((article) => Boolean(article.imageUrl));
      const noImageArticles = articles.filter((article) => !article.imageUrl);

      // ── Step 2.5: Pair the longest available articles with the biggest slots ──
      // A fixed template's slots (generateTemplateLayout) are sized entirely by
      // template design, independent of the articles being imported — pairing
      // `classified[slotIndex]` to `layoutSlots[slotIndex]` by raw feed order (the
      // previous behaviour) meant a naturally short wire brief could land in a
      // tall narrow slot sized for a long story, leaving unavoidable white space
      // no amount of text-fitting/leading-stretch could close (that content
      // simply doesn't exist). Ranking slots by estimated capacity and articles
      // by real word count, then pairing rank-for-rank, ensures the longest
      // article goes to the slot that needs the most words. `preferred` below is
      // still only a preference — the existing fallback chain (used-check,
      // language, image-match, hasMeaningfulLocalizedContent) still applies, so
      // this never forces a mismatched article into a slot it doesn't qualify for.
      const slotCapacityEstimates = layoutSlots.map((slot: any) => {
        if (resolvedCustomLayout) {
          const dummyFrame = createStoryFrame({
            id: "capacity-estimate",
            x: slot.x,
            y: slot.y,
            width: slot.width,
            height: slot.height,
            columnStart: slot.columnStart,
            columnSpan: slot.columnSpan,
            priority: slot.priority,
          });
          return estimateStoryWordCapacity(dummyFrame);
        }
        return slot.width * slot.height;
      });
      const slotRankOrder = slotCapacityEstimates
        .map((estimate, slotIndex) => ({ slotIndex, estimate }))
        .sort((a, b) => b.estimate - a.estimate)
        .map(({ slotIndex }) => slotIndex);
      const articleRankOrder = classified
        .map((entry, articleIndex) => ({ articleIndex, wordCount: entry.wordCount }))
        .sort((a, b) => b.wordCount - a.wordCount)
        .map(({ articleIndex }) => articleIndex);
      const slotToPreferredArticleIndex = new Map<number, number>();

      if (options?.pageKind === "editorial") {
        // The editorial page has already decided what goes where: the caller
        // builds its stories slot by slot, with आज का राशिफल in the slot the
        // template reserves for it. Ranking slots by size and articles by
        // length — right for a news page, where the longest copy should find
        // the biggest hole — shuffles that, and the horoscope ends up wherever
        // its word count happens to rank. Pair them straight through instead.
        layoutSlots.forEach((_: unknown, slotIndex: number) => {
          slotToPreferredArticleIndex.set(slotIndex, slotIndex);
        });
      } else {
        slotRankOrder.forEach((slotIndex, rank) => {
          const articleIndex = articleRankOrder[rank];
          if (articleIndex !== undefined) {
            slotToPreferredArticleIndex.set(slotIndex, articleIndex);
          }
        });

        // A manual box entry from the wizard's split-screen seeder was
        // word-limit-checked against one specific slot's real width — the
        // rank-by-word-count pairing above has no idea that promise was made
        // and can happily send it somewhere else. Force it back to the slot
        // it was written for, after first freeing that slot from whatever the
        // ranking gave it and freeing this article from whichever OTHER slot
        // ranking may have also matched it to, so the mapping stays 1:1
        // regardless of iteration order below.
        //
        // Matched by storyNumber (the "बॉक्स N" label the seeder actually
        // showed the publisher), not the raw array index it was captured
        // with: the seeder computes its box preview against a fixed
        // reference content area, while this real layoutSlots array comes
        // from the page's own real content bounds. When those bounds
        // differ (a taller custom header, different margins), the template
        // layout engine can legitimately return slots in a different array
        // order between the two calls, silently sending a manual entry to
        // the wrong box (the one at the same array position, not the one
        // with the same storyNumber the publisher actually filled in for)
        // even though the code "successfully" forced *some* slot. storyNumber
        // is stable across both calls; falls back to the old array-index
        // field for callers that never set it (e.g. FrameManagerPanel.tsx).
        articles.forEach((article, articleIndex) => {
          if (!article.manualPinned) {
            return;
          }
          const targetStoryNumber = article.manualTargetStoryNumber;
          const targetSlotIndex = typeof targetStoryNumber === "number"
            ? layoutSlots.findIndex((slot: any) => slot.storyNumber === targetStoryNumber)
            : article.manualTargetSlotIndex;
          if (
            typeof targetSlotIndex === "number" &&
            targetSlotIndex >= 0 &&
            targetSlotIndex < layoutSlots.length
          ) {
            for (const [slotIndex, mappedArticleIndex] of slotToPreferredArticleIndex.entries()) {
              if (mappedArticleIndex === articleIndex && slotIndex !== targetSlotIndex) {
                slotToPreferredArticleIndex.delete(slotIndex);
              }
            }
            slotToPreferredArticleIndex.set(targetSlotIndex, articleIndex);
          }
        });
      }

      const plannedTeaserBySlot = new Map<number, NewswireStory>();
      if (options?.templateId === "CliffFrontSkybox10A" && options.pageKind === "front" && !resolvedCustomLayout) {
        const plannedTeasers = articles.filter((article) =>
          Number.isFinite(options.skyboxTeaserPageByArticleId?.[article.id]),
        );
        const teaserSlots = layoutSlots
          .map((slot: any, slotIndex: number) => ({ slot, slotIndex }))
          .filter(({ slot, slotIndex }: any) => slot.storyNumber <= 4 &&
            !articles[slotToPreferredArticleIndex.get(slotIndex) ?? -1]?.manualPinned)
          .sort((a: any, b: any) => a.slot.storyNumber - b.slot.storyNumber);
        teaserSlots.forEach(({ slotIndex }: any, index: number) => {
          if (plannedTeasers[index]) plannedTeaserBySlot.set(slotIndex, plannedTeasers[index]);
        });
      }
      const plannedTeaserIds = new Set([...plannedTeaserBySlot.values()].map((article) => article.id));
      const frontTopStoryY = Math.min(...layoutSlots.map((slot: any) => Number(slot.y ?? 0)));
      const slotAssignments = layoutSlots.map((slot: any, slotIndex: number) => {
        const language = getSlotLanguage(languageMode, slotIndex);
        let capacity = getClassWordCapacity("M");
        let sizeClass: any = "M";
        let preferred: NewswireStory | undefined;

        if (resolvedCustomLayout) {
          // Rule: Optimistic Word Range Matching for Custom Layouts
          // Provide a dummy StoryFrame to estimate capacity of the layout slot
          const dummyFrame = createStoryFrame({
            id: `dummy-${slotIndex}`,
            x: slot.x,
            y: slot.y,
            width: slot.width,
            height: slot.height,
            columnStart: slot.columnStart,
            columnSpan: slot.columnSpan,
            priority: slot.priority,
          });
          const estimated = estimateStoryWordCapacity(dummyFrame);
          capacity = selectOptimisticNewswireWordTier(estimated);
          const matchedArticleIndex = slotToPreferredArticleIndex.get(slotIndex);
          // A manual-pinned article must only ever land via its own explicit
          // force-target slot (slotToPreferredArticleIndex, set above) --
          // never by coincidentally sharing an array index with a slot it
          // wasn't written for. Manual entries always occupy the first few
          // array indices (see articles = [...manualResult.stories, ...
          // liveStories]), so an earlier, otherwise-unmapped slot could
          // "steal" one meant for a later slot purely by array position --
          // marking it used before its real target's turn came, so that
          // slot found it already used and silently fell back to a wire
          // article instead. Two manual boxes with distinct targets could
          // therefore each correctly compute the right slot and still not
          // end up there.
          const positionalFallback = articles[slotIndex];
          const safePositionalFallback = positionalFallback?.manualPinned ? undefined : positionalFallback;
          preferred = (matchedArticleIndex !== undefined ? articles[matchedArticleIndex] : undefined) ?? safePositionalFallback;
        } else {
          const matchedArticleIndex = slotToPreferredArticleIndex.get(slotIndex);
          const positionalFallback = classified[slotIndex];
          const safePositionalFallback = positionalFallback?.article?.manualPinned ? undefined : positionalFallback;
          const classifiedItem = (matchedArticleIndex !== undefined ? classified[matchedArticleIndex] : undefined) ?? safePositionalFallback;
          sizeClass = classifiedItem?.sizeClass ?? "M";
          capacity = getClassWordCapacity(sizeClass);
          preferred = classifiedItem?.article;
        }

        // Big (4+ col) boxes have real room for a long article — always
        // request the API's largest available word tier (1000 words)
        // instead of trusting a capacity estimate that can undershoot for
        // wide boxes, so there's enough real text to fill the box rather
        // than leaving a blank column at the end.
        // Ask for enough copy to reach the foot of the box.
        //
        // This is the lever that actually closes end-of-box white space. The
        // composer can compress and vertically justify what it is given, but it
        // cannot invent sentences: a box sized for 900 words and handed 500 ends
        // short however it is set. Requesting the longest tier and letting the
        // composer trim at a sentence boundary fills the box instead.
        //
        // Front pages boosted only their 4-column-and-wider boxes, so every
        // narrower box on the page still ran out early — measured at 17.6pt of
        // white against the editorial page's 7.7pt, which boosts from 2 columns
        // up. Both news page kinds now use the same threshold.
        if (
          (options?.pageKind === "front" || options?.pageKind === "inside" || !options?.pageKind) &&
          slot.columnSpan >= NEWS_FILL_MIN_COLUMN_SPAN
        ) {
          capacity = Math.max(capacity, NEWS_FILL_WORD_TIER);
        }

        // Same reasoning on the editorial page, at its own threshold: a
        // two-column box on a five-column sheet is already a large hole, and
        // asking for the largest tier is what stops it running out of copy and
        // leaving white space above its bottom rule.
        //
        // Except when the box hosts nested boxes. The signed comment has the
        // feature and the horoscope sitting in its lower half, so its usable
        // area is roughly the top half of its rectangle — sized off the whole
        // rectangle it was handed about twice the copy it could hold, and the
        // overflow printed straight through the nested feature's headline.
        const hostsNestedBoxes = (insetSlotsByParent.get(slot.storyNumber) ?? []).length > 0;

        if (
          options?.pageKind === "editorial" &&
          slot.columnSpan >= EDITORIAL_FILL_MIN_COLUMN_SPAN &&
          !hostsNestedBoxes
        ) {
          capacity = Math.max(capacity, EDITORIAL_FILL_WORD_TIER);
        }

        // And scale it back for a box that hosts nested children. Capacity is
        // estimated from the box's rectangle, but the signed comment only owns
        // the band above the feature and the horoscope — a little over half its
        // depth. Asked for a full box's worth of copy it overran, and the
        // overflow printed through the nested feature's headline. The fitter
        // only tries tiers at or above the one this implies, so lowering it is
        // what lets a shorter tier be chosen at all.
        if (options?.pageKind === "editorial" && hostsNestedBoxes) {
          capacity = Math.max(
            1,
            Math.round(capacity * EDITORIAL_MIDDLE_BAND_TOP_FRACTION),
          );
        }

        const isCliffFrontSkyboxTopTeaserSlot =
          options?.templateId === "CliffFrontSkybox10A" &&
          options?.pageKind === "front" &&
          [1, 2, 3, 4].includes(slot.storyNumber);
        if (options?.sandboxRuntime) { capacity = options.sandboxRuntime.slots[slotIndex].recommendedApiTier; preferred = articles[slotIndex]; }
        const plannedTeaser = plannedTeaserBySlot.get(slotIndex);
        if (plannedTeaser) preferred = plannedTeaser;
        let availableArticles = plannedTeaserIds.size
          ? articles.filter((article) => !plannedTeaserIds.has(article.id) || article === plannedTeaser)
          : articles;
        const sandboxCategory = options?.sandboxRuntime?.slots[slotIndex].article.category;
        if (sandboxCategory && sandboxCategory !== "Any") {
          availableArticles = availableArticles.filter(article => article.category.toLowerCase() === sandboxCategory.toLowerCase());
          if (preferred?.category.toLowerCase() !== sandboxCategory.toLowerCase()) preferred = undefined;
        }
        const availableImageArticles = plannedTeaserIds.size || options?.sandboxRuntime ? availableArticles.filter((article) => Boolean(article.imageUrl)) : imageArticles;
        const availableNoImageArticles = plannedTeaserIds.size || options?.sandboxRuntime ? availableArticles.filter((article) => !article.imageUrl) : noImageArticles;
        if (preferred && plannedTeaserIds.has(preferred.id) && preferred !== plannedTeaser) preferred = undefined;
        const wantsImage = options?.sandboxRuntime ? options.sandboxRuntime.slots[slotIndex].article.imagePreference !== "none" && Boolean(options.sandboxRuntime.slots[slotIndex].settings.sandbox.imageBounds) : !resolvedCustomLayout && (options?.templateId === SHABD_PAGE1_ID ? Boolean(SHABD_PAGE1_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE8_ID ? Boolean(SHABD_PAGE8_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE7_ID ? Boolean(SHABD_PAGE7_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE6_ID ? Boolean(SHABD_PAGE6_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE5_ID ? Boolean(SHABD_PAGE5_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE4_ID ? Boolean(SHABD_PAGE4_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE3_ID ? Boolean(SHABD_PAGE3_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SHABD_PAGE2_ID ? Boolean(SHABD_PAGE2_SLOTS.find(s => s.number === slot.storyNumber)?.image) : options?.templateId === SWADESH_PAGE1_ID ? [1, 2, 3, 6, 7, 8, 9, 10, 11].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE8_ID ? [6, 7, 8, 10, 12, 13].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE7_ID ? [6, 7, 8, 10, 12, 13, 14].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE6_ID ? [2, 3, 4].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE5_ID ? [2, 3, 7, 10].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE4_ID ? [1, 2, 4, 6].includes(slot.storyNumber) : options?.templateId === SWADESH_PAGE3_ID || isCliffFrontSkyboxTopTeaserSlot || slot.columnSpan >= 3);
        const isFrontTopStorySlot = !isCliffFrontSkyboxTopTeaserSlot && isFrontPageTopStorySlot(slot, frontTopStoryY, options);
        const frontTopImagePool = (wantsImage ? availableImageArticles : availableNoImageArticles).filter(isFrontPageLeadCategoryArticle);
        const frontTopAnyImagePool = availableArticles.filter(isFrontPageLeadCategoryArticle);
        const preferredMatchesFrontTop =
          !isFrontTopStorySlot ||
          (preferred ? isFrontPageLeadCategoryArticle(preferred) : false);
        // The editorial page's stories are chosen per slot before they get
        // here — the desk's leader in the leader's box, the signed comment in
        // the comment's, आज का राशिफल in the box the template reserves for it.
        // Keep them there.
        //
        // The newswire rule below also requires a wide box's story to carry a
        // photograph. The editorial feed ships no images at all, so every box
        // of three columns or more failed that test and was swapped out for a
        // generic newswire article: the comment box printed a sports story with
        // a stadium picture instead of the leader, and the writer's rail came up
        // empty because a newswire story has no editor's summary to print.
        const editorialPinned =
          options?.pageKind === "editorial" &&
          preferred &&
          !usedNewswireIds.has(preferred.id) &&
          hasMeaningfulLocalizedContent(preferred, language, capacity);
        // A publisher-supplied manual article is a guaranteed slot, not a
        // best-effort wire pick — there's no larger pool to fall back to if
        // its own photo doesn't match this slot's usual image convention,
        // so (unlike wire content) that aesthetic preference is skipped for
        // it specifically. Everything else — unused, has real content —
        // still applies.
        const manualPinned =
          preferred?.manualPinned &&
          !usedNewswireIds.has(preferred.id) &&
          hasMeaningfulLocalizedContent(preferred, language, capacity);
        if (cliffAssignments) { preferred = cliffAssignments.get(slot.storyNumber); capacity = 1000; }
        const item = cliffAssignments ? preferred : resolvedCustomLayout
          ? preferred
          : editorialPinned || manualPinned
          ? preferred
          : preferredMatchesFrontTop && preferred
            && !usedNewswireIds.has(preferred.id)
            && hasMeaningfulLocalizedContent(preferred, language, capacity)
            && Boolean(preferred.imageUrl) === wantsImage
            ? preferred
            : isFrontTopStorySlot
              ? selectUnusedNewswireArticle(frontTopImagePool, usedNewswireIds, language, capacity)
                ?? selectUnusedNewswireArticle(frontTopAnyImagePool, usedNewswireIds, language, capacity)
                ?? selectUnusedNewswireArticle(wantsImage ? availableImageArticles : availableNoImageArticles, usedNewswireIds, language, capacity)
                ?? selectUnusedNewswireArticle(availableArticles, usedNewswireIds, language, capacity)
            : selectUnusedNewswireArticle(wantsImage ? availableImageArticles : availableNoImageArticles, usedNewswireIds, language, capacity)
              ?? selectUnusedNewswireArticle(availableArticles, usedNewswireIds, language, capacity);

        if (!item) {
          throw new Error(getMissingLanguageMessage(languageMode, language));
        }
        if (options?.sandboxRuntime?.slots[slotIndex].article.imagePreference === "required" && !item.imageUrl) {
          throw new Error(`Article ${slot.storyNumber} requires a news photograph, but no suitable story with a photograph is available.`);
        }

        usedNewswireIds.add(item.id);

        return {
          item,
          language,
          sizeClass,
          capacity,
        };
      });

      // This template deliberately keeps empty photo slots for manual replacement.
      // Custom/ad/Sandbox layouts continue to follow their own image policies.
      const reserveImageFrameForSlot = (slotIndex: number) =>
        !resolvedCustomLayout && !options?.sandboxRuntime && keepsIndianFront8BImageFrame(
          options?.templateId, options?.pageKind ?? "inside", slotAssignments[slotIndex]?.language,
          layoutSlots[slotIndex]?.storyNumber, layoutSlots[slotIndex]?.columnSpan,
        );

      // ── Step 3: Create StoryFrame objects from the layout slots ──────────
      let isPreviousStyled = false;
      let isPreviousStoryTinted = false;
      let previousVisualStyle: StoryVisualStyle | null = null;
      const activeBannerSlots: { y: number; columnStart: number; columnSpan: number; priority: string }[] = [];

      const newStories: StoryFrame[] = layoutSlots.map((slot: any, slotIndex: number) => {
        const assignment = slotAssignments[slotIndex];
        const item = assignment?.item;
        const capacity = assignment?.capacity ?? getClassWordCapacity("M");
        const language = assignment?.language ?? "hindi";

        const isProfessional10A = options?.templateId === "ProfessionalNews10A";
        const imageAllowed = isProfessional10A ? [1, 2, 9].includes(slot.storyNumber) : true;
        // Priority-based image rule (Phase 1.6): very small stories never show
        // images regardless of what the source item has. filler = never.
        // brief = only when the slot is at least 2 columns wide (a 1-col brief
        // box has no room to place both text and photo readably).
        const priorityForbidsImage =
          slot.priority === "filler" ||
          (slot.priority === "brief" && slot.columnSpan < 2);
        // Even when a "brief" (very small) story is otherwise eligible, only
        // let ~20% of them actually carry an image — most tiny boxes read
        // cleaner as text-only, and squeezing a small photo into every one
        // competes with the text for very little payoff. Deterministic per
        // story so the same document always regenerates identically.
        const verySmallImageRoll =
          hashStringToInt(`${item?.id ?? "no-item"}-${storyNumberOffset + slot.storyNumber}-image-roll`) % 100;
        const verySmallImageDenied = slot.priority === "brief" && verySmallImageRoll >= 20;
        // Advertisement Page only: a shallow box carries no photo.
        //
        // The ad page's article boxes are cut from whatever the ads leave, so
        // a box can come out very wide and not very deep -- nothing like the
        // proportions a template slot is designed around. Once the headline,
        // byline and caption have taken their share of a box that shallow,
        // what is left for the photo is a long thin letterbox, and a news
        // photo (usually a portrait) dropped into it reads as stretched.
        // Reported from a real page: a full-width box roughly 4in deep whose
        // photo band came out over five times wider than it was tall.
        //
        // Text-only is the right answer for those boxes -- a wide shallow
        // run of type is ordinary newspaper furniture, a smeared face is not.
        // Gated on the slot's own isAdResidualSpace marker, so no template
        // layout on any other page kind is affected.
        const adResidualShallowBoxImageDenied =
          options?.isAdvertisementPage === true && (slot.height ?? 0) < AD_PAGE_SHALLOW_BOX_HEIGHT;
        // Same box shape, the rest of the shallow-box treatment: no kicker
        // above the headline, and the headline held to one line at a smaller
        // size so it does not eat the depth the story needs.
        const isShallowAdBox = isShallowAdvertisementPageBox(options, {
          height: slot.height,
          columnSpan: slot.columnSpan,
        });
        // Publisher-exclusive: Youth UPDATE's own "SHORT NEWS" rail (story 3)
        // always carries its fixed section banner -- drawn as a hardcoded
        // overlay (see youthUpdateEditorialRailBox's own pattern in
        // EditorCanvas.tsx), not through this generic photo pipeline, which
        // has no "image caps the box, text starts below it" layout for a
        // single-column box (its headline always sits at a fixed top inset,
        // independent of any image). This flag only reserves the headline's
        // own top padding, below where that overlay paints. Every other
        // template's story 3 (or any story on any other publisher's page)
        // is completely unaffected, since this only fires when both the
        // template id and the slot number match exactly.
        const isYouthUpdateShortNewsSlot =
          isYouthUpdateFrontTemplateId(options?.templateId) && slot.storyNumber === 3;
        // This template is never offered to any other publisher (see
        // CliffFrontYouthUpdate1A's doc comment in TemplateRegistry.ts), so
        // gating purely on templateId here is already publisher-exclusive —
        // no storyNumber check needed like the short-news slot above.
        const isYouthUpdateFrontStory = isYouthUpdateFrontTemplateId(options?.templateId);
        // Same reasoning, for the inside page's own exclusive template --
        // its 7 real story slots pick up the same cyan theme as the front
        // page's stories.
        const isYouthUpdateInsideStory = isYouthUpdateInsideTemplateId(options?.templateId);
        const isAkhandEditorial5A = options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID;
        const isAkhandVicharManthan6A = options?.templateId === AKHAND_VICHAR_MANTHAN_6A_TEMPLATE_ID;
        const isEightColumnTemplate = options?.templateId?.includes("EightColumn") ?? false;
        const isCliffInsideSixColumnTemplate = options?.templateId
          ? CLIFF_INSIDE_SIX_COLUMN_TEMPLATE_IDS.has(options.templateId)
          : false;
        const isEightColumnTwoColumnSlot = isEightColumnTemplate && slot.columnSpan <= 2;
        const isCliffInsideSixColumnTwoColumnSlot = isCliffInsideSixColumnTemplate && slot.columnSpan <= 2;
        const isEightColumnThreeColumnSlot = isEightColumnTemplate && slot.columnSpan === 3;
        const isShortEightColumnNarrowSlot =
          isEightColumnTemplate &&
          slot.columnSpan === 3 &&
          slot.height < 260;
        const isAkhandVicharManthanImageSlot =
          isAkhandVicharManthan6A && [2, 3, 4, 5, 6].includes(slot.storyNumber);
        // The three English-only corrections this template needs. Every one of
        // them is off for Hindi, whose boxes print correctly as traced -- see
        // AKHAND_VICHAR_MANTHAN_6A_NARROW_SLOTS for what each one fixes.
        const isAkhandVicharManthanEnglish = isAkhandVicharManthan6A && language === "english";
        const isAkhandVicharManthanEnglishNarrowSlot =
          isAkhandVicharManthanEnglish &&
          AKHAND_VICHAR_MANTHAN_6A_NARROW_SLOTS.includes(slot.storyNumber);
        const isAkhandVicharManthanEnglishFootSlot =
          isAkhandVicharManthanEnglish && slot.storyNumber === AKHAND_VICHAR_MANTHAN_6A_FOOT_SLOT;
        const youthUpdateInsideCompactSlot = isYouthUpdateInsideStory && slot.columnSpan <= 2;
        // Story numbers moved when the left rail went from three briefs to two
        // (11 slots -> 10): the middle package is 7 and the related-news box 8.
        const isCliffFrontSep15MidPackage = options?.templateId === "CliffFrontSep15" && slot.storyNumber === 7;
        const isCliffFrontSkyboxTopTeaser =
          options?.templateId === "CliffFrontSkybox10A" &&
          options?.pageKind === "front" &&
          [1, 2, 3, 4].includes(slot.storyNumber);
        // A tinted cut-in: a box set inside another story's text, standing on a
        // pale wash instead of a hairline frame. Driven by the slot's own
        // `insetInto` declaration, so any template can have one -- and so the
        // untinted cut-ins that already exist (CliffFront11A, CliffFrontLWrap9A)
        // keep exactly the treatment they have always had.
        const slotInset = options?.templateId ? getSlotInset(options.templateId, slot.storyNumber) : undefined;
        const cutInTint = slotInset?.mode === "cutIn" ? slotInset.tint : undefined;
        const isTintedCutIn = Boolean(cutInTint);
        const isEditorRailFrontLayout = options?.templateId === EDITOR_RAIL_FRONT_TEMPLATE_ID;
        const isEditorRailFrontFurnitureSlot = isEditorRailFrontLayout && slot.storyNumber === 1;
        // The Urdu composer assigns its own photo slots; backing-frame geometry
        // must not discard photos before that assignment can happen.
        const isUrduEditionDesign = options?.urduMode === true &&
          [...URDU_NEW_FRONT_LAYOUTS, ...URDU_NEW_INSIDE_LAYOUTS].some(layout => layout.id === options.urduLayoutId);
        const resolvedImageEnabled = reserveImageFrameForSlot(slotIndex)
          ? true
          : isUrduEditionDesign
          ? Boolean(item?.imageUrl)
          : isCliffFrontSkyboxTopTeaser
          ? Boolean(item?.imageUrl)
          : isAkhandEditorial5A || isAkhandVicharManthanImageSlot
          ? true
          : priorityForbidsImage ||
            verySmallImageDenied ||
            adResidualShallowBoxImageDenied ||
            youthUpdateInsideCompactSlot ||
            isEightColumnTwoColumnSlot ||
            isCliffInsideSixColumnTwoColumnSlot ||
            isTintedCutIn ||
            isEditorRailFrontFurnitureSlot
          ? false
          : isProfessional10A
            ? imageAllowed && (Boolean(item?.imageUrl) || hasAnyNewswireImage)
            : item ? Boolean(item.imageUrl) : false;
        let resolvedColumnCount = determineInternalTextColumnCount(slot.width, slot.columnSpan, options?.templateId, Boolean(resolvedCustomLayout));
        // A full-width (6-col) box defaults to whatever its priority's image
        // preset says — often a small, side-aligned thumbnail, which reads
        // as unprofessional next to that much headline/body width. Force a
        // prominent, centred top image instead, with no side wrap (text
        // starts cleanly below it rather than trying to wrap around a
        // centred image, which only makes sense for a side-aligned one).
        const isFullWidthBox = slot.columnSpan >= 6 && !isCliffInsideSixColumnTemplate;
        const frontPageTwoColumnImageAlignment =
          options?.pageKind === "front" && slot.columnSpan === 2 && resolvedImageEnabled
            ? hashStringToInt(`${item?.id ?? "no-item"}-${storyNumberOffset + slot.storyNumber}-image-side`) % 2 === 0
              ? ("top-left" as const)
              : ("top-right" as const)
            : null;
        const isFrontPageBottomThreeColumn =
          options?.pageKind === "front" &&
          slot.columnSpan === 3 &&
          slot.y > toPoints(DEFAULT_PAGE_MASTER.height) * 0.6;
        // A box hosting a nested sidebar keeps its full headline measure, but its
        // photo has to stay clear of the sidebar — reservedRegions only steer body
        // text. Pin the image left and cap it to the columns the sidebar leaves.
        const nestedSlots = insetSlotsByParent.get(slot.storyNumber) ?? [];
        // Sidebars sit *inside* the parent rectangle (CliffFront11A, L-Wrap).
        // Full-width packages nested *below* the copy (`trimToInsets`, as on
        // CliffFrontSep15 and the editorial comment) land at or past the
        // parent's trimmed foot — they are not beside the photograph, so they
        // must not shrink imageColumnSpan. Filtering on intersection keeps
        // every existing sidebar template on the previous path.
        const nestedInsideParent = nestedSlots.filter(
          (nested: { y?: number; height?: number }) =>
            typeof nested.y === "number" && nested.y + 0.5 < slot.y + slot.height,
        );
        const nestedColumnSpan = nestedInsideParent.reduce(
          (total: number, nested: any) => total + Math.max(1, nested.columnSpan ?? 1),
          0,
        );
        const imageColumnsClearOfNested = Math.max(1, slot.columnSpan - nestedColumnSpan);

        // The writer's rail on a signed editorial comment: portrait, name and a
        // short summary down the left of the box.
        //
        // Resolved here rather than only inside the composition settings because
        // the photograph has to know about it too. With a rail holding the left
        // column, a top-left photo lands directly under the portrait in the same
        // narrow column; page 8 sets it in the top centre instead, with the copy
        // running either side.
        const authorRail =
          options?.pageKind === "editorial"
            ? getAuthorRailReservation({
                x: slot.x,
                y: slot.y,
                width: slot.width,
                height: slot.height,
                columnSpan: slot.columnSpan,
                // Only page 8's two signed pieces carry a rail; the reservation
                // is keyed off the slot, not off whether a name happens to be
                // present.
                storyNumber: slot.storyNumber,
                compositionSettings: {
                  editorialTemplateId: options?.templateId,
                },
              })
            : null;
        // Page 8 sets a signed comment's photograph exactly ONE text column
        // wide, in the middle column of the article portion, with copy running
        // down both sides — measured off the printed sheet, where the picture
        // occupies the column between the two outer text columns.
        //
        // Deliberately not capped by `imageColumnsClearOfNested`: that cap is
        // for a sidebar nested *beside* the box, whereas the editorial
        // template nests its two boxes in a band *below* the comment.
        const editorialImageColumnSpan = Math.max(
          1,
          Math.min(EDITORIAL_IMAGE.columnSpan, slot.columnSpan - 1),
        );
        const useTwoColumnImageForThreeColumnBox =
          resolvedImageEnabled &&
          slot.columnSpan === 3 &&
          options?.pageKind !== "editorial" &&
          !isEightColumnTemplate &&
          !isCliffInsideSixColumnTemplate &&
          !isYouthUpdateInsideStory &&
          !isAkhandEditorial5A &&
          !isAkhandVicharManthanImageSlot &&
          nestedInsideParent.length === 0;

        // A box with a writer's rail is composed on one extra column, so the
        // rail occupies a whole column rather than part of one. See
        // `getEditorialTextColumnCount` — a partial column leaves a sliver that
        // the line breaker fills and the justifier then stretches, which is what
        // strung the comment's copy out into isolated words.
        if (options?.pageKind === "editorial" && isEditorialAuthorSlot(slot.storyNumber, options?.templateId)) {
          resolvedColumnCount =
            isAkhandEditorial5A && slot.storyNumber === 4
              ? Math.max(3, Math.min(slot.columnSpan, 4))
              // Same pixel width as story 2 (both columnStart 2, columnSpan 4),
              // but the printed page sets this one's copy in 3 columns instead
              // of 4 -- the whole reason this template exists. See
              // AKHAND_VICHAR_MANTHAN_6A's doc comment in TemplateRegistry.ts.
              : isAkhandVicharManthan6A && (slot.storyNumber === 2 || slot.storyNumber === 5)
                ? 3
                : getEditorialTextColumnCount(slot.columnSpan);
        }
        if (isYouthUpdateShortNewsSlot) {
          resolvedColumnCount = 1;
        }
        if (isEightColumnTwoColumnSlot) {
          resolvedColumnCount = 1;
        }
        // CliffFrontSep15's related-news box is a 2-column slot, but it reads as
        // one standing block on the printed page, not as a miniature two-column
        // story -- two columns inside a box this narrow left ~14ch measures.
        // Setting one column also drops storyColumnSpan to 1, which takes the
        // headline-to-body step off the two-column branch (fontSize * 0.24, the
        // widest of the three) and onto the default fontSize * 0.08.
        // A cut-in two columns wide is ~296pt. Two text columns inside that
        // leave roughly 14-character measures, below anything readable, so a
        // narrow cut-in always sets as one column.
        if (isTintedCutIn && slot.columnSpan <= 2) {
          resolvedColumnCount = 1;
        }

        const defaultTypography = getDefaultStoryTypographySettings(slot.priority);
        const isAkhandEditorial5AMiddleBand = isAkhandEditorial5A && slot.storyNumber === 3;
        const isAkhandEditorial5AStory3Headline =
          isAkhandEditorial5A && slot.storyNumber === 3;
        const isAkhandEditorial5ACompactHeadline =
          isAkhandEditorial5A && slot.storyNumber === 4;
        // Stories 1 (Ram Darbar lead) and 2 (Shiva, narrow rail) both print
        // at the generic "lead"/"secondary" priority's default headline
        // size, which reads oversized against how compact this page's real
        // boxes are -- same kind of fix as the story-3/4 case just above,
        // separate condition because these two are shaped differently and
        // may need their own tuning later.
        const isAkhandEditorial5ATopHeadline =
          isAkhandEditorial5A && (slot.storyNumber === 1 || slot.storyNumber === 2);
        const isWideShallowNewsBand =
          (options?.pageKind === "front" || options?.pageKind === "inside") &&
          slot.priority !== "lead" &&
          slot.columnSpan >= 4 &&
          slot.height <= 310;

        let baseStory = createStoryFrame({
          id: `story-${storyNumberOffset + slot.storyNumber}`,
          templateStoryNumber: slot.storyNumber,
          role: getRoleFromPriority(slot.priority),
          priority: slot.priority,
          columnStart: Math.min(Math.max(slot.columnStart, 1), pageColumnCount) as StoryColumnSpan,
          columnSpan: Math.min(Math.max(slot.columnSpan, 1), pageColumnCount) as StoryColumnSpan,
          x: slot.x,
          y: slot.y,
          width: slot.width,
          height: slot.height,
          ...(isAkhandEditorial5ACompactHeadline
            ? {
                headlineFontSize: Math.max(18, Math.round(defaultTypography.headlineFontSize * 0.72)),
                headlineLineHeight: 0.86,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          ...(isAkhandEditorial5AStory3Headline
            ? {
                headlineFontSize: Math.max(16, Math.round(defaultTypography.headlineFontSize * 0.52)),
                headlineLineHeight: 0.76,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          ...(isAkhandEditorial5ATopHeadline
            ? {
                headlineFontSize: Math.max(20, Math.round(defaultTypography.headlineFontSize * 0.78)),
                headlineLineHeight: 0.88,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          ...(isWideShallowNewsBand
            ? {
                headlineFontSize: Math.max(18, defaultTypography.headlineFontSize - 4),
                headlineLineHeight: 0.92,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          ...(isShallowAdBox
            ? {
                // Small enough that a single line is actually reachable: the
                // composer shrinks toward its own floor to honour a one-line
                // cap, so starting lower means it lands on a size that still
                // reads. The cap itself is NOT set here -- headlineMaxLines
                // belongs to ArticleCompositionSettings, not to StoryFrame,
                // so setting it on the frame is silently dropped (it was, and
                // the headlines stayed two lines on the live page). It is set
                // with the rest of the composition settings below.
                headlineFontSize: Math.max(16, defaultTypography.headlineFontSize - 6),
                headlineLineHeight: 0.92,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          ...(isAkhandVicharManthan6A && (slot.storyNumber === 2 || slot.storyNumber === 5)
            ? {
                headlineFontSize: Math.max(
                  18,
                  defaultTypography.headlineFontSize - (slot.storyNumber === 2 ? 16 : 9),
                ),
                headlineLineHeight: slot.storyNumber === 2 ? 0.76 : 0.84,
                headlineLineHeightMode: "percentage" as const,
              }
            : {}),
          bodyFontSize:
            isAkhandEditorial5A
              ? Math.max(8, defaultTypography.bodyFontSize - 0.6)
              : isEightColumnTemplate
              ? Math.max(8, defaultTypography.bodyFontSize - 1)
              : language === "english"
              ? Math.max(8, defaultTypography.bodyFontSize - 1)
              : defaultTypography.bodyFontSize,
          ...(isYouthUpdateInsideStory
            ? {
                bodyLineHeight: 1.25,
                bodyLineHeightMode: "percentage" as const,
              }
            : {}),
          imageEnabled: resolvedImageEnabled,
          // "top" is NOT what we want here — EditorialLayoutQualityEngine's
          // getNewspaperAlignment rewrites it into top-left/top-right by
          // priority (a deliberate, tested behavior for the normal case),
          // which is exactly why this looked unchanged (still left-aligned)
          // last time. "top-center" is a distinct value that engine never
          // rewrites, so it stays genuinely centred.
          ...(isFullWidthBox
            ? { imageAlignment: "top-center" as const, imageColumnSpan: 3, imageWrapMode: "none" as const }
            : {}),
          ...(frontPageTwoColumnImageAlignment
            ? { imageAlignment: frontPageTwoColumnImageAlignment, imageColumnSpan: 1 as StoryColumnSpan }
            : {}),
          ...(isCliffFrontSkyboxTopTeaser && resolvedImageEnabled
            ? {
                imageAlignment: "top-right" as const,
                imageColumnSpan: 1 as StoryColumnSpan,
                imageHeight: Math.max(42, slot.height - 8),
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: "none" as const,
                imageSizeLocked: true,
              }
            : {}),
          ...(isFrontPageBottomThreeColumn && resolvedImageEnabled
            ? { imageAlignment: "top-right" as const, imageColumnSpan: 1 as StoryColumnSpan }
            : {}),
          ...(useTwoColumnImageForThreeColumnBox
            ? {
                imageAlignment: "top-left" as const,
                imageColumnSpan: 2 as StoryColumnSpan,
                imageHeight:
                  slot.priority === "lead"
                    ? 156
                    : slot.priority === "major"
                      ? 132
                      : 112,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: "newspaper" as const,
              }
            : {}),
          ...(isEightColumnTemplate && resolvedImageEnabled
            ? {
                imageColumnSpan: Math.min(2, slot.columnSpan) as StoryColumnSpan,
                imageHeight:
                  slot.priority === "lead"
                    ? 156
                    : slot.priority === "major"
                      ? 132
                      : 112,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
              }
            : {}),
          ...(isCliffInsideSixColumnTemplate && resolvedImageEnabled
            ? {
                imageAlignment: "top-right" as const,
                imageColumnSpan: Math.min(2, slot.columnSpan) as StoryColumnSpan,
                imageHeight:
                  slot.priority === "lead"
                    ? 156
                    : slot.priority === "major"
                      ? 132
                      : 112,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: "newspaper" as const,
              }
            : {}),
          ...(isYouthUpdateInsideStory && resolvedImageEnabled
            ? {
                imageAlignment: "top-center" as const,
                imageColumnSpan: Math.min(2, slot.columnSpan) as StoryColumnSpan,
                imageHeight: slot.priority === "lead" ? 118 : 86,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: "none" as const,
              }
            : {}),
          ...(nestedInsideParent.length > 0
            ? {
                imageAlignment: "top-left" as const,
                imageColumnSpan: imageColumnsClearOfNested as StoryColumnSpan,
              }
            : {}),
          ...(isCliffFrontSep15MidPackage && resolvedImageEnabled
            ? {
                imageAlignment: "top-left" as const,
                imageColumnSpan: 3 as StoryColumnSpan,
                imageColumnStart: 2,
                imageWrapMode: "newspaper" as const,
                autoSizeImage: false,
              }
            : {}),
          // Last, so it wins over both rules above: a signed editorial comment
          // sets its photograph in the top centre, clear of the writer's rail.
          // Editorial pages only — every other page keeps the alignment above.
          ...(authorRail
            ? {
                imageAlignment: EDITORIAL_IMAGE.alignment,
                imageColumnSpan: editorialImageColumnSpan as StoryColumnSpan,
                // Held down explicitly: the priority preset sizes a lead box's
                // picture far taller than page 8 prints it, which squeezes the
                // copy into thin bands down either side.
                imageHeight: EDITORIAL_IMAGE.height,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
              }
            : {}),
          ...(isAkhandEditorial5A && resolvedImageEnabled
            ? {
                imageAlignment: "top-center" as const,
                imageColumnSpan: Math.min(slot.columnSpan, slot.columnSpan >= 4 ? 2 : 1) as StoryColumnSpan,
                imageHeight:
                  slot.storyNumber === 1
                    ? 210
                    : slot.storyNumber === 2
                      ? 176
                    : slot.storyNumber === 4
                      ? 165
                      : slot.storyNumber === 5
                        ? 156
                      : slot.columnSpan === 1
                        ? 150
                        : 118,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: slot.columnSpan >= 4 ? ("rectangular" as const) : ("none" as const),
              }
            : {}),
          // Stories 2 (मुख्य संपादकीय) and 5 (गांधी) mirror AkhandEditorial5A's
          // own story 1 and story 4 exactly -- both are 4-column author-rail
          // boxes there too, and the printed Vichar-Manthan page places its
          // photos the same way theirs does: centred across two of the four
          // columns, not the narrow single-column rail portrait the generic
          // `authorRail` block above would otherwise give them.
          ...(isAkhandVicharManthan6A && (slot.storyNumber === 2 || slot.storyNumber === 5) && resolvedImageEnabled
            ? {
                imageAlignment: "top-center" as const,
                imageColumnSpan: Math.min(slot.columnSpan, 2) as StoryColumnSpan,
                imageHeight: slot.storyNumber === 2 ? 210 : 165,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: slot.storyNumber === 2 ? ("none" as const) : ("rectangular" as const),
              }
            : {}),
          // Stories 3 (सुनी सुनाई) and 6 (आध्यात्मिक ज्ञान) each carry one inset
          // photo in their single narrow column; story 4 (नमो घाट + बात मुद्दे
          // की, merged) prints its picture larger since the photo is the
          // box's own lead image, not just an accent. None of these three are
          // author-rail slots, so the `authorRail` block above never fires for
          // them -- sized here instead, same pattern as AkhandEditorial5A's
          // own per-story image block just above.
          ...(isAkhandVicharManthan6A && resolvedImageEnabled && !authorRail
            ? {
                imageAlignment: "top-center" as const,
                imageColumnSpan: Math.min(slot.columnSpan, 1) as StoryColumnSpan,
                imageHeight: slot.storyNumber === 4 ? 170 : 90,
                imageHeightMode: "fixed" as const,
                autoSizeImage: false,
                imageWrapMode: "none" as const,
              }
            : {}),
          articleData: {
            ...prototypeArticle,
            headline: item?.headline ?? `Article ${slot.storyNumber}`,
            columnCount: resolvedColumnCount,
            // A tinted cut-in drops its hairline frame and stands on the wash its
            // slot declares -- the pale colours Indian dailies use to mark a
            // sidebar off from the package it sits inside.
            ...(cutInTint
              ? {
                  containerStyles: {
                    ...((prototypeArticle as any).containerStyles ?? {}),
                    article: {
                      ...(((prototypeArticle as any).containerStyles?.article) ?? {}),
                      containerBackgroundColor: cutInTint,
                      containerBorderWidth: 0,
                      containerBorderRadius: 0,
                    },
                  },
                }
              : {}),
            // Youth UPDATE's "SHORT NEWS" banner is painted as a hardcoded
            // overlay above this box (see youthUpdateShortNewsBanner in
            // EditorCanvas.tsx) -- the headline's own top inset is normally
            // fixed regardless of any image (composeArticleBox.ts places it
            // at `topInset` unconditionally), so pushing it down via its own
            // frame padding is what actually reserves the banner's space,
            // rather than fighting the generic photo pipeline for a
            // "image caps the box" layout it doesn't support on a single
            // narrow column.
            ...(isYouthUpdateShortNewsSlot
              ? {
                  containerStyles: {
                    ...prototypeArticle.containerStyles,
                    headline: {
                      ...prototypeArticle.containerStyles.headline,
                      // Small gap under the banner before the headline starts.
                      framePaddingTop: slot.width * (551 / 1600) + 3,
                    },
                  },
                }
              : {}),
            // Every box on this template's headline sits flush (or near it)
            // against whatever flows under it -- byline, or an inline bullet
            // summary -- because composeArticleBox.ts's default gaps for
            // narrow/badge-kicker boxes are flat and small by design for the
            // boxes they were tuned on. This template's own kicker badges and
            // larger headlines make that read as touching. Scoped to every
            // story here (never any other publisher -- see
            // isYouthUpdateFrontStory above), not just the short-news slot.
            // The inside page's own exclusive template carries the same
            // theme (isYouthUpdateInsideStory).
            ...(isYouthUpdateFrontStory || isYouthUpdateInsideStory ? { headlineToBylineExtraGap: 6 } : {}),
            ...(isAkhandEditorial5AMiddleBand ? { headlineToBylineExtraGap: 6 } : {}),
            ...(isAkhandEditorial5A && slot.storyNumber === 4 ? { headlineToBylineExtraGap: 7 } : {}),
            ...(isAkhandVicharManthan6A && slot.storyNumber === 2 ? { headlineToBylineExtraGap: -2 } : {}),
            // A one-column box's photo sits directly under its title, and the
            // editorial page reclaims the headline's trailing leading, so the
            // two met on the printed page. Additive clearance, English only.
            ...(isAkhandVicharManthanEnglishNarrowSlot
              ? { headlineToBylineExtraGap: AKHAND_VICHAR_MANTHAN_6A_NARROW_TITLE_CLEARANCE }
              : {}),
            // The foot band's one-row headline is set in a ruled box. Only the
            // headline's own container is touched; the box's article container
            // (finalContainerStyles, below) is left exactly as it was.
            ...(isAkhandVicharManthanEnglishFootSlot
              ? {
                  containerStyles: {
                    ...prototypeArticle.containerStyles,
                    headline: {
                      ...prototypeArticle.containerStyles.headline,
                      mode: "frame" as const,
                      frameMode: "frame" as const,
                      frameBackgroundColor: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.background,
                      containerBackgroundColor: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.background,
                      frameBorderWidth: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.borderWidth,
                      containerBorderWidth: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.borderWidth,
                      frameBorderColor: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.border,
                      containerBorderColor: AKHAND_VICHAR_MANTHAN_6A_FOOT_HEADLINE_BOX.border,
                    },
                  },
                }
              : {}),
            ...(isEightColumnTwoColumnSlot ? { headlineToBylineExtraGap: 4 } : {}),
            // NOTE on the related-news box's headline-to-body step: it is not a
            // free dial. The body's first line sits on its own ~12pt advance, so
            // the only reachable positions are 5pt and 17pt -- measured, and
            // unchanged by baselineGridSize, headline leading, body leading or
            // headline container padding (that container is transparent, so its
            // padding is dropped). 5pt read as the copy touching the headline, so
            // the box keeps the snapped default of 17pt. Anything between the two
            // needs the region engine to stop snapping the first body line, which
            // is a shared path used by every story.
            // This template's kicker label (the part through the colon)
            // matches the page's own cyan theme instead of the standard
            // kicker red. Narrow/badge kickers ignore this field by design
            // (solid white-on-colour), so it only affects the two-toned
            // kicker style.
            ...(isYouthUpdateFrontStory || isYouthUpdateInsideStory
              ? { kickerLabelColor: YOUTH_UPDATE_COLORS.bodyDivider }
              : {}),
            ...(isEditorRailFrontLayout ? { kickerLabelColor: EDITOR_RAIL_FRONT_THEME.accent } : {}),
          },
          compositionSettings: {
            ...initialCompositionSettings,
            editorialTemplateId: options?.templateId,
            bodyRendererMode: "segmented" as const,
            // Enable fact-box / pull-quote gating based on whether the newswire
            // item actually carries the data — Phase 1 chrome plumbing.
            enableFactBox: Boolean(item?.factBoxRows && item.factBoxRows.length > 0),
            enablePullQuote: Boolean(item?.pullQuoteText),
            ...(isEightColumnTwoColumnSlot ? { tightTwoColumnBylineToBodyGap: true } : {}),
            ...(isShortEightColumnNarrowSlot ? { suppressSubheadline: true } : {}),
            ...(isTintedCutIn
              ? { suppressByline: true, suppressArticleContainerBorder: true }
              : {}),
            ...(isEightColumnThreeColumnSlot ? { suppressInlineSubheadings: true } : {}),
            ...(isCliffInsideSixColumnTemplate ? { suppressArticleContainerBorder: true } : {}),
            ...(options?.pageKind === "front" ? { frontPageStyle: FRONT_PAGE_ARTICLE_STYLE } : {}),
            // Inside pages take the same typography through their own field, so
            // the front page's band geometry stays off. Editorial pages take
            // neither — they have a house style of their own.
            ...(options?.pageKind !== "front" && options?.pageKind !== "editorial"
              ? { insidePageStyle: INSIDE_PAGE_ARTICLE_STYLE }
              : {}),
            ...(isYouthUpdateShortNewsSlot ||
            ((isYouthUpdateFrontStory || isYouthUpdateInsideStory) && language === "english")
              ? {
                  suppressBodySegments: true,
                  nativeBodyJustifyText:
                    (isYouthUpdateFrontStory || isYouthUpdateInsideStory) && language === "english",
                }
              : {}),
            ...(isYouthUpdateInsideStory ? { suppressColumnRules: true } : {}),
            // Advertisement Page, shallow box: one line of headline. Set here
            // rather than on the story frame -- this is the object the
            // composer actually reads headlineMaxLines from.
            ...(isShallowAdBox ? { headlineMaxLines: 1 } : {}),
            ...(isCliffFrontSkyboxTopTeaser
              ? {
                  suppressByline: true,
                  suppressSubheadline: true,
                  suppressInlineSubheadings: true,
                  suppressBodySegments: true,
                  headlineMaxLines: 1,
                }
              : {}),
            ...(isYouthUpdateFrontStory || isYouthUpdateInsideStory
              ? {
                  englishBodyHyphenation: true,
                  bodyColumnEdgeInsetPt: language === "english" ? 2 : 0,
                  youthUpdateEnglishBodyFontFamily: `"Times New Roman", Times, serif`,
                  // English only: the headline slack model is sized for
                  // Devanagari ink, which leaves a white band under a Latin
                  // headline. Hindi stories on this same page keep the
                  // existing behaviour untouched.
                  reclaimUnusedHeadlineDescender: language === "english",
                  // Both languages: the byline-to-body gap is a grid rounding
                  // artefact, not a script metric, so it is wrong in Hindi too
                  // wherever the image sits on the right.
                  tightBylineToBodyGap: true,
                }
              : {}),
            ...(options?.pageKind === "editorial"
              ? {
                  editorialPageStyle: EDITORIAL_PAGE_ARTICLE_STYLE,
                  // Editorial pages use a house drop cap on every story box.
                  // The DropCapEngine owns the two-row geometry, so canvas and
                  // PDF export share the same text flow.
                  enableDropCap: true,
                  // No white space at the foot of an editorial box: the copy is
                  // justified down to the bottom rule, as the sub-editor sets it.
                  ...EDITORIAL_FILL_TO_FOOT,
                  ...(isAkhandEditorial5AStory3Headline ? { headlineMaxLines: 1 } : {}),
                  // Vichar Manthan's foot band, English only: one row. This is
                  // also what sizes it -- the fitter shrinks toward a single
                  // line, which lands this box at roughly half the "hero" tier
                  // it otherwise scores (see AKHAND_VICHAR_MANTHAN_6A_FOOT_SLOT).
                  // In Hindi the box is the राशिफल grid and prints no headline
                  // at all, so nothing there is affected.
                  ...(isAkhandVicharManthanEnglishFootSlot ? { headlineMaxLines: 1 } : {}),
                }
              : {}),
            // No deliberate white at the end of an article, on any news page.
            // The composer otherwise reserves a margin at the foot of EVERY
            // box, which is what left a gap under each story rather than only
            // at the page foot. The editorial page switches it off through
            // EDITORIAL_FILL_TO_FOOT.
            ...(options?.pageKind !== "editorial"
              ? { articleEndBreathingSpaceEnabled: false }
              : {}),
            ...(options?.nmsBylinePortrait ? { nmsBylinePortrait: true } : {}),
            ...(() => {
              // `cutIn` tells the composer to keep a runaround gutter around the
              // box and to block the shallow band above it, so the parent cannot
              // orphan a single row across its top. Only slots that declare
              // `mode: "cutIn"` get it -- the untinted, untrimmed insets that
              // predate the field keep the wrap they were tuned against.
              const nested = nestedInsideParent.map((nestedSlot: any) => ({
                x: nestedSlot.x,
                y: nestedSlot.y,
                width: nestedSlot.width,
                height: nestedSlot.height,
                cutIn:
                  (options?.templateId
                    ? getSlotInset(options.templateId, nestedSlot.storyNumber)?.mode
                    : undefined) === "cutIn",
              }));
              // On an editorial page a signed comment leaves a column free down
              // its left for the writer's rail, so the copy sets beside the
              // portrait rather than running underneath it.
              const regions = authorRail ? [...nested, ...authorRail] : nested;

              return regions.length > 0 ? { reservedRegions: regions } : {};
            })(),
          },
          category,
        });

        if (cliffCategories) baseStory = prepareCliffDualSectionStory(baseStory, Boolean(item?.imageUrl), cliffCategories[slot.storyNumber <= 3 ? 0 : 1]);
        if (options?.templateId === SWADESH_PLAIN_NINE_ID) baseStory = prepareSwadeshPlainNineStory(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE2_ID) baseStory = prepareShabdPage2Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE3_ID) baseStory = prepareShabdPage3Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE4_ID) baseStory = prepareShabdPage4Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE5_ID) baseStory = prepareShabdPage5Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE6_ID) baseStory = prepareShabdPage6Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE7_ID) baseStory = prepareShabdPage7Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE8_ID) baseStory = prepareShabdPage8Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SHABD_PAGE1_ID) baseStory = prepareShabdPage1Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SWADESH_PAGE4_ID) baseStory = prepareSwadeshPage4Story(baseStory, Boolean(item?.imageUrl));
        if (options?.templateId === SWADESH_PAGE1_ID) {
          baseStory = prepareSwadeshPage1Story(baseStory, Boolean(item?.imageUrl) && [1, 2, 3, 6, 7, 8, 9, 10, 11].includes(slot.storyNumber));
        }
        if (options?.templateId === SWADESH_PAGE8_ID) {
          baseStory = prepareSwadeshPage8Story(baseStory, Boolean(item?.imageUrl) && [6, 7, 8, 10, 12, 13].includes(slot.storyNumber));
        }
        if (options?.templateId === SWADESH_PAGE7_ID) {
          baseStory = prepareSwadeshPage7Story(baseStory, Boolean(item?.imageUrl) && [6, 7, 8, 10, 12, 13, 14].includes(slot.storyNumber));
        }
        if (options?.templateId === SWADESH_PAGE6_ID) {
          baseStory = prepareSwadeshPage6Story(baseStory, Boolean(item?.imageUrl) && [2, 3, 4].includes(slot.storyNumber));
        }
        if (options?.templateId === SWADESH_PAGE5_ID) {
          baseStory = prepareSwadeshPage5Story(baseStory, Boolean(item?.imageUrl) && [2, 3, 7, 10].includes(slot.storyNumber));
        }
        if (options?.templateId === SWADESH_PAGE3_ID) {
          baseStory = prepareSwadeshPage3Story(baseStory, Boolean(item?.imageUrl));
        }
        if (options?.templateId === BHOPAL_PAGE2_ID) {
          baseStory = prepareBhopalPage2Story(baseStory, Boolean(item?.imageUrl));
        }
        if (options?.sandboxRuntime) baseStory = applySandboxSlot({...baseStory,compositionSettings:{...baseStory.compositionSettings,...getSandboxCompositionSettings()}}, options.sandboxRuntime.slots[slotIndex], Boolean(item?.imageUrl),item);
        if (!item) {
          return baseStory;
        }

        const storyBylineName = (typeof item.bylineName === "string" && item.bylineName.trim()) ? item.bylineName.trim() : bylineName;
        const initialArticleData = createArticleDataFromNewswireStory(
          baseStory,
          item,
          language,
          storyBylineName,
          options.subheadingStyle,
          capacity,
          options.inlineColumnSubheadings,
          options.inlineSubheadingColor,
          // Dharm-Sanskriti's photos are decorative page furniture (Ram
          // Darbar, Shiva, Tulsidas), not news photos needing a source/credit
          // caption underneath -- the printed page never captions them.
          isAkhandEditorial5A ||
            isEightColumnTemplate ||
            isCliffInsideSixColumnTemplate ||
            options.isAdvertisementPage === true,
          // disableKicker. Applied on the draft as well as on the fitted
          // result that replaces it -- a flag on only one of the two never
          // reaches the printed page.
          isAkhandEditorial5A || isShallowAdBox,
          isAkhandEditorial5A && slot.storyNumber !== 5
            ? {
                fontSize: baseStory.headlineFontSize,
                lineHeight: baseStory.headlineLineHeight,
                lineHeightMode: baseStory.headlineLineHeightMode as "percentage",
          }
            : undefined,
          isAkhandEditorial5A,
          isAkhandEditorial5A &&
            (slot.storyNumber === 2 || slot.storyNumber === 3 || slot.storyNumber === 5),
          undefined,
          isAkhandVicharManthanEnglishNarrowSlot,
        );

        // Prevent subheading background box collisions on adjacent/consecutive stories
        const isAdjacentToActiveBanner = activeBannerSlots.some((prev) => {
          const yDistance = Math.abs(slot.y - prev.y);
          const isHorizontallyAdjacent =
            slot.columnStart === prev.columnStart + prev.columnSpan ||
            prev.columnStart === slot.columnStart + slot.columnSpan ||
            (slot.columnStart <= prev.columnStart + prev.columnSpan &&
              slot.columnStart + slot.columnSpan >= prev.columnStart);

          return yDistance < 180 && isHorizontallyAdjacent;
        });

        let finalSubheadlineBanner = initialArticleData.subheadlineBanner;

        if (isAdjacentToActiveBanner) {
          // Skip subheading background box for adjacent smaller story to prevent colliding boxes
          finalSubheadlineBanner = {
            ...initialArticleData.subheadlineBanner,
            mode: "none",
          };
        } else if ((initialArticleData.subheadlineBanner.backgroundOpacity ?? 1) > 0 && initialArticleData.subheadlineBanner.mode !== "none") {
          activeBannerSlots.push({
            y: slot.y,
            columnStart: slot.columnStart,
            columnSpan: slot.columnSpan,
            priority: slot.priority,
          });
        }

        let finalHeadlineColor: string | undefined;
        const paletteImpliesHeadlineAccent = Boolean(
          options?.palettePreset &&
            options.palettePreset.id !== "classic",
        );
        if ((options?.colouredHeadings || paletteImpliesHeadlineAccent) && item.headline) {
          const applyStyle = shouldApplyEditorialHeadlineStyle(slotIndex, slot.priority, isPreviousStyled);
          if (applyStyle) {
            finalHeadlineColor = options.palettePreset
              ? getPaletteHeadlineAccent(options.palettePreset, slotIndex)
              : options.subheadingStyle.backgroundColor;
            isPreviousStyled = true;
          } else {
            isPreviousStyled = false;
          }
        } else {
          isPreviousStyled = false;
        }

        // Page 8 sets its two signed pieces — सम्पादकीय and विचार मंथन — in the
        // masthead red, and everything else in black. Applied last so it wins
        // over the palette rotation above, which is a news-page device.
        if (
          options?.pageKind === "editorial" &&
          isEditorialAuthorSlot(slot.storyNumber, options?.templateId)
        ) {
          finalHeadlineColor = EDITORIAL_COLOURS.accent;
        }
        if (isAkhandEditorial5A) {
          finalHeadlineColor = AKHAND_EDITORIAL_5A_SLOT_STYLES[slot.storyNumber]?.headline ?? finalHeadlineColor;
        }
        if (isAkhandVicharManthan6A) {
          finalHeadlineColor = AKHAND_VICHAR_MANTHAN_6A_SLOT_STYLES[slot.storyNumber]?.headline ?? finalHeadlineColor;
        }
        if (isEditorRailFrontLayout && slot.priority === "lead") {
          finalHeadlineColor = EDITOR_RAIL_FRONT_THEME.leadHeadline;
        }

        let finalContainerStyles = initialArticleData.containerStyles;
        // ── Story visual personality ────────────────────────────────────────
        // Every story gets one of three styles (plain / tinted / boxed). The
        // selector guarantees variety across the page and forbids two adjacent
        // stories sharing the same non-plain treatment. When the wizard's
        // "Tinted Story Background" checkbox is off, we still assign boxed
        // to some stories (plain vs boxed only) so the page has hierarchy
        // contrast even without tint.
        const isLead = slot.priority === "lead";
        let visualStyle = selectStoryVisualStyle({
          slotIndex,
          priority: slot.priority,
          previousStyle: previousVisualStyle,
          isLeadStory: isLead,
        });
        if (!options?.tintedStoryBackground && visualStyle === "tinted" && !isEditorRailFrontLayout) {
          // Wizard tint disabled → downgrade tinted picks to plain
          // (leave boxed picks intact — they don't depend on the tint toggle).
          visualStyle = "plain";
        }

        if (visualStyle === "tinted") {
          const tintSourceColor = isEditorRailFrontLayout
            ? EDITOR_RAIL_FRONT_THEME.tint
            : options.tintColor || options.subheadingStyle.backgroundColor;
          const tintRgba = convertColorToLightTintRgba(tintSourceColor, isEditorRailFrontLayout ? 0.18 : 0.25);
          const tintBorderColor = convertColorToTintBorder(tintSourceColor, 0.6);
          finalContainerStyles = normalizeContainerStyles({
            ...initialArticleData.containerStyles,
            article: {
              mode: "frame",
              frameMode: "frame",
              contentHorizontalAlignment: "left",
              contentVerticalAlignment: "top",
              minimumFrameHeight: 0,
              minimumFrameWidth: 0,
              autoFrameHeight: true,
              framePaddingTop: 0,
              framePaddingBottom: 0,
              framePaddingLeft: 0,
              framePaddingRight: 0,
              frameBorderWidth: 0,
              frameBorderColor: "transparent",
              frameBorderStyle: "solid",
              frameBackgroundColor: tintRgba,
              frameRadius: 0,
              frameOpacity: 1,
              containerPaddingTop: 0,
              containerPaddingBottom: 0,
              containerPaddingLeft: 0,
              containerPaddingRight: 0,
              containerBorderRadius: 0,
              containerBorderWidth: 2,
              containerBorderColor: tintBorderColor,
              containerBackgroundColor: tintRgba,
              containerOpacity: 1,
            },
          });
          isPreviousStoryTinted = true;
        } else if (visualStyle === "boxed") {
          // Thin dark hairline border + inner padding. The frame-border fields
          // are model+render supported via `ContainerBackgroundEngine` but no
          // engine ever assigned them before — this is the first "boxed story"
          // treatment in the codebase.
          finalContainerStyles = normalizeContainerStyles({
            ...initialArticleData.containerStyles,
            article: {
              mode: "frame",
              frameMode: "frame",
              contentHorizontalAlignment: "left",
              contentVerticalAlignment: "top",
              minimumFrameHeight: 0,
              minimumFrameWidth: 0,
              autoFrameHeight: true,
              framePaddingTop: BOXED_STYLE_SPEC.framePadding,
              framePaddingBottom: BOXED_STYLE_SPEC.framePadding,
              framePaddingLeft: BOXED_STYLE_SPEC.framePadding,
              framePaddingRight: BOXED_STYLE_SPEC.framePadding,
              frameBorderWidth: BOXED_STYLE_SPEC.frameBorderWidth,
              frameBorderColor: isEditorRailFrontLayout
                ? EDITOR_RAIL_FRONT_THEME.boxRule
                : BOXED_STYLE_SPEC.frameBorderColor,
              frameBorderStyle: "solid",
              frameBackgroundColor: "transparent",
              frameRadius: BOXED_STYLE_SPEC.frameRadius,
              frameOpacity: 1,
              containerPaddingTop: 0,
              containerPaddingBottom: 0,
              containerPaddingLeft: 0,
              containerPaddingRight: 0,
              containerBorderRadius: 0,
              containerBorderWidth: 0,
              containerBorderColor: "transparent",
              containerBackgroundColor: "transparent",
              containerOpacity: 1,
            },
          });
          isPreviousStoryTinted = false;
        } else {
          isPreviousStoryTinted = false;
        }
        previousVisualStyle = visualStyle;

        if (isAkhandEditorial5A) {
          const style = AKHAND_EDITORIAL_5A_SLOT_STYLES[slot.storyNumber];
          if (style) {
            finalContainerStyles = normalizeContainerStyles({
              ...initialArticleData.containerStyles,
              article: createAkhandEditorialContainerStyle(style.fill, style.border),
            });
          }
        }
        if (isAkhandVicharManthan6A) {
          const style = AKHAND_VICHAR_MANTHAN_6A_SLOT_STYLES[slot.storyNumber];
          if (style) {
            finalContainerStyles = normalizeContainerStyles({
              ...initialArticleData.containerStyles,
              article: createAkhandEditorialContainerStyle(style.fill, style.border),
            });
          }
        }

        // ── Layout 16 Specific Overrides ────────────────────────────────────
        if (isEightColumnTemplate) {
          const style =
            CLIFF_EIGHT_COLUMN_SLOT_STYLE_SEQUENCE[
              (slot.storyNumber - 1) % CLIFF_EIGHT_COLUMN_SLOT_STYLE_SEQUENCE.length
            ];
          finalContainerStyles = normalizeContainerStyles({
            ...initialArticleData.containerStyles,
            article: createAkhandEditorialContainerStyle(style.fill, style.border),
          });
        }
        if (isCliffInsideSixColumnTemplate && options?.templateId) {
          const fillSequence = CLIFF_INSIDE_SIX_COLUMN_FILL_SEQUENCES[options.templateId] ?? [
            "#fff5f2",
            "#eff9fc",
            "#fff5cd",
            "#f9e7fd",
            "#f3fae9",
          ];
          const fill = fillSequence[(slot.storyNumber - 1) % fillSequence.length];
          finalContainerStyles = normalizeContainerStyles({
            ...initialArticleData.containerStyles,
            article: createFillOnlyArticleContainerStyle(fill),
          });
        }

        if (options?.templateId === "Layout16") {
          // 1. Eclips images (rounded corners) for all stories
          baseStory.imageShapeType = "ellipse";

          // 2. Round corner subheading boxes
          if (finalSubheadlineBanner.mode !== "none") {
            finalSubheadlineBanner = {
              ...finalSubheadlineBanner,
              mode: "rounded",
              backgroundOpacity: 1,
              backgroundColor: options.subheadingStyle.backgroundColor,
              textColor: options.subheadingStyle.textColor,
              borderColor: options.subheadingStyle.borderColor,
              borderWidth: 0,
            };
          }

          if (slotIndex === 0) {
            // Top Lead Story: Force Fact Box
            baseStory.compositionSettings.enableFactBox = true;
          } else if (slotIndex === 1) {
            // Side article: Left side text inside image box (contour wrap)
            baseStory.imageAlignment = "left";
            baseStory.imageWrapMode = "contour";
            baseStory.imageColumnSpan = Math.min(2, baseStory.columnSpan);
          } else if (slotIndex >= 4) {
            // Bottom stories: News box ribbons / Kickers
            initialArticleData.kicker.enabled = true;
            initialArticleData.kicker.text = initialArticleData.kicker.text || "SPECIAL REPORT";
            finalContainerStyles = {
              ...finalContainerStyles,
              kicker: {
                ...finalContainerStyles.kicker,
                mode: "frame",
                containerBackgroundColor: options.palettePreset
                  ? getPaletteHeadlineAccent(options.palettePreset, slotIndex)
                  : options.subheadingStyle.backgroundColor,
                containerBorderRadius: 4,
                containerPaddingTop: 4,
                containerPaddingBottom: 4,
                containerPaddingLeft: 8,
                containerPaddingRight: 8,
              },
            };
          }
        }
        // ────────────────────────────────────────────────────────────────────

        // Urdu fits text in composeUrduBox; the backing template only supplies
        // frames. Running the Latin/Devanagari fitter here blocks generation.
        // Teasers likewise render their own geometry.
        let articleData = options?.urduMode === true || isCliffFrontSkyboxTopTeaser
          ? applyNewswireImportTypography({
              ...initialArticleData,
              headlineColor: finalHeadlineColor,
              subheadlineBanner: finalSubheadlineBanner,
              containerStyles: finalContainerStyles,
            }, language, options, usesRaggedRightBody(baseStory, item))
          : chooseLayoutFittedNewswireArticleData({
          baseStory,
          item: isYouthUpdateShortNewsSlot ? { ...item, raggedRight: true } : item,
          language,
          bylineName,
          subheadingStyle: options.subheadingStyle,
          initialCapacity: capacity,
          finalSubheadlineBanner,
          finalContainerStyles,
          finalHeadlineColor,
          options,
          typographyTransform:
            (isYouthUpdateFrontStory || isYouthUpdateInsideStory) && language === "english"
              ? applyYouthUpdateEnglishBodyTypography
              : undefined,
        });
        if (isYouthUpdateFrontStory || isYouthUpdateInsideStory) {
          articleData.caption = {
            ...articleData.caption,
            enabled: false,
            text: "",
            creditText: "",
            photographer: "",
            agency: "",
            source: "",
            showCredit: false,
            showSource: false,
          };
        }

        // ── Template Specific Overrides (Post-Generation) ───────────────────
        if (isAkhandEditorial5A) {
          articleData.caption = {
            ...articleData.caption,
            enabled: false,
            text: "",
            creditText: "",
            photographer: "",
            agency: "",
            source: "",
            showCredit: false,
            showSource: false,
          };
        }

        if (isCliffFrontSkyboxTopTeaser) {
          const teaserCategory = String(item.category || category || "").trim();
          const teaserHeadline = String(item.headline || "").trim();
          articleData = {
            ...articleData,
            kicker: {
              ...articleData.kicker,
              enabled: false,
              text: normalizeRichText(""),
            },
            strap: {
              ...articleData.strap,
              enabled: false,
              text: normalizeRichText(""),
            },
            headline: normalizeRichText(""),
            subheadline: normalizeRichText(""),
            summaryBullets: [],
            inlineSubheadingEnabled: false,
            body: normalizeRichText(""),
            bodyParagraphs: [],
            caption: {
              ...articleData.caption,
              enabled: false,
              text: "",
              creditText: "",
              photographer: "",
              agency: "",
              source: "",
              showCredit: false,
              showSource: false,
            },
            skyboxTeaser: {
              category: teaserCategory,
              headline: teaserHeadline,
              // The planned page wins. categoryPageNumbers only says where a
              // category lives, which is not a promise about this story --
              // relying on it alone is what made the badge point at pages the
              // teased article was never placed on (see skyboxTeaserPlan.ts).
              pageNumber:
                options.skyboxTeaserPageByArticleId?.[String(item.id ?? "")] ??
                resolveCategoryPageNumber(options.categoryPageNumbers, teaserCategory),
            },
          };
        }

        if (options?.templateId === "Layout16") {
          if (slotIndex === 0) {
            // Force dummy fact box data if the item didn't have any
            if (articleData.factBox.bullets.length === 0 || typeof articleData.factBox.bullets[0] === "string") {
              articleData.factBoxTheme = {
                name: "custom",
                background: "#4f2b5a",
                border: "#4f2b5a",
                headerColor: "#ffffff",
                bulletColor: "#f4c430",
                textColor: "#ffffff",
              };
              articleData.factBox = {
                headline: "",
                bullets: [
                  {
                    spans: [
                      { text: "1888\n", color: "#fbb847", fontSize: 24, bold: true },
                      { text: "से अब तक की खोज\nयात्राओं को समर्पित है\nयह म्यूजियम।", color: "#ffffff", fontSize: 9 },
                    ]
                  },
                  {
                    spans: [
                      { text: "05\n", color: "#fbb847", fontSize: 24, bold: true },
                      { text: "मुख्य कक्ष हैं जहां\nप्रदर्शनियां चलेंगी", color: "#ffffff", fontSize: 9 },
                    ]
                  },
                  {
                    spans: [
                      { text: "138\n", color: "#fbb847", fontSize: 24, bold: true },
                      { text: "साल पुरानी चीजें हैं\nइस म्यूजियम में।", color: "#ffffff", fontSize: 9 },
                    ]
                  }
                ],
              };
            }
          } else if (slotIndex >= 4) {
            articleData.kicker.enabled = true;
            articleData.kicker.text = articleData.kicker.text || "SPECIAL REPORT";
          }
        }
        // ────────────────────────────────────────────────────────────────────

        // Every Youth UPDATE story's inline bullet markers read cyan
        // (wordmarkLight, the masthead's own cyan), not the shared default
        // near-black -- only when the story didn't already ask for a
        // specific colour of its own, so the badge-kicker override above
        // (and any future explicit per-story colour) still wins.
        if (
          (isYouthUpdateFrontTemplateId(options?.templateId) || isYouthUpdateInsideTemplateId(options?.templateId)) &&
          articleData.inlineSubheadingColor === "#18181b"
        ) {
          articleData.inlineSubheadingColor = YOUTH_UPDATE_COLORS.wordmarkLight;
        }
        if (isEditorRailFrontLayout && articleData.inlineSubheadingColor === "#18181b") {
          articleData.inlineSubheadingColor = EDITOR_RAIL_FRONT_THEME.accent;
        }

        if (options?.pageKind === "editorial" && isEditorialAuthorSlot(slot.storyNumber, options?.templateId)) {
          const authorIndex =
            options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID
              ? slot.storyNumber === 4 ? 1 : 0
              : slot.storyNumber === 2 ? 1 : 0;
          const authorDefaults =
            options.editorialAuthorSelections?.[authorIndex] ??
            options.editorialAuthorDefaults;
          if (authorDefaults?.name) {
            articleData.editorName = authorDefaults.name;
          }
          if (authorDefaults?.imageUrl) {
            articleData.editorPortraitUrl = authorDefaults.imageUrl;
          }
        }

        const importedStory = {
          ...markStoryDirty(baseStory, {
            textDirty: true,
            compositionDirty: true,
            renderDirty: true,
          }),
          name: item.headline || baseStory.name,
          status: "edited" as StoryFrame["status"],
          articleData,
          contentLanguage: language,
        };
        if (cliffCategories) return prepareCliffDualSectionStory(importedStory, Boolean(item.imageUrl), cliffCategories[slot.storyNumber <= 3 ? 0 : 1]);
        if (options?.templateId === SWADESH_PLAIN_NINE_ID) return prepareSwadeshPlainNineStory(importedStory, Boolean(item.imageUrl));
        if (options?.templateId === SWADESH_PAGE4_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareSwadeshPage4Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage4Headline(item, slot.storyNumber, language)), subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } },
            Boolean(item.imageUrl), createSwadeshPage4Copy(item, slot.storyNumber, language));
        }
        if (options?.templateId === SWADESH_PAGE1_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const prepared = prepareSwadeshPage1Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage1Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } },
            Boolean(item.imageUrl) && [1, 2, 3, 6, 7, 8, 9, 10, 11].includes(slot.storyNumber), createSwadeshPage1Copy(item, slot.storyNumber, language));
          return fitSwadeshPage1Newswire(prepared,item.manualPinned);
        }
        if (options?.templateId === SHABD_PAGE2_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareShabdPage2Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectShabdPage2Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE3_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareShabdPage3Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectShabdPage3Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE4_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage4Body(item, language);
          return prepareShabdPage4Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            headline: normalizeRichText(selectShabdPage4Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE5_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage5Body(item, language);
          return prepareShabdPage5Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            summaryBullets: selectShabdPage5Topics(item, language),
            headline: normalizeRichText(selectShabdPage5Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE6_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage6Body(item, language);
          return prepareShabdPage6Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            summaryBullets: selectShabdPage6Topics(item, language),
            headline: normalizeRichText(selectShabdPage6Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE7_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage7Body(item, language);
          return prepareShabdPage7Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            summaryBullets: selectShabdPage7Topics(item, language),
            headline: normalizeRichText(selectShabdPage7Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE8_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage8Body(item, language);
          return prepareShabdPage8Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            summaryBullets: selectShabdPage8Topics(item, language),
            headline: normalizeRichText(selectShabdPage8Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SHABD_PAGE1_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const fullBody = selectShabdPage1Body(item, language);
          return prepareShabdPage1Story({ ...importedStory, articleData: { ...importedStory.articleData,
            body: fullBody ? normalizeRichText(normalizeArticleBodyText(fullBody, localized?.headline || item.headline, localized?.subheadline || item.subheadline || "")) : importedStory.articleData.body,
            summaryBullets: selectShabdPage1Topics(item, language),
            headline: normalizeRichText(selectShabdPage1Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } }, Boolean(item.imageUrl));
        }
        if (options?.templateId === SWADESH_PAGE8_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const prepared = prepareSwadeshPage8Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage8Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } },
            Boolean(item.imageUrl) && [6, 7, 8, 10, 12, 13].includes(slot.storyNumber), createSwadeshPage8Copy(item, slot.storyNumber, language));
          return fitSwadeshPage8Newswire(prepared,item.manualPinned);
        }
        if (options?.templateId === SWADESH_PAGE7_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const prepared = prepareSwadeshPage7Story({ ...importedStory, articleData: { ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage7Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || "") } },
            Boolean(item.imageUrl) && [6, 7, 8, 10, 12, 13, 14].includes(slot.storyNumber), createSwadeshPage7Copy(item, slot.storyNumber, language));
          return fitSwadeshPage7Newswire(prepared,item.manualPinned);
        }
        if (options?.templateId === SWADESH_PAGE6_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          const prepared = prepareSwadeshPage6Story({ ...importedStory, articleData: {
            ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage6Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || ""),
          } }, Boolean(item.imageUrl) && [2, 3, 4].includes(slot.storyNumber), createSwadeshPage6Copy(item, slot.storyNumber, language));
          return fitSwadeshPage6Newswire(prepared, item.manualPinned);
        }
        if (options?.templateId === SWADESH_PAGE5_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareSwadeshPage5Story({ ...importedStory, articleData: {
            ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage5Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || ""),
          } }, Boolean(item.imageUrl) && [2, 3, 7, 10].includes(slot.storyNumber), createSwadeshPage5Copy(item, slot.storyNumber, language));
        }
        if (options?.templateId === SWADESH_PAGE3_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareSwadeshPage3Story({ ...importedStory, articleData: {
            ...importedStory.articleData,
            headline: normalizeRichText(selectSwadeshPage3Headline(item, slot.storyNumber, language)),
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || ""),
          } }, Boolean(item.imageUrl), createSwadeshPage3Copy(item, slot.storyNumber, language));
        }
        if (options?.templateId === BHOPAL_PAGE2_ID) {
          const localized = getLocalizedArticleContent(item, language, 1000);
          return prepareBhopalPage2Story({ ...importedStory, articleData: {
            ...importedStory.articleData,
            subheadline: normalizeRichText(localized?.subheadline || item.subheadline || ""),
            editorPortraitUrl: item.editorPortraitUrl || importedStory.articleData.editorPortraitUrl,
          } }, Boolean(item.imageUrl));
        }
        return importedStory;
      });

      if (options?.templateId === SWADESH_PAGE4_ID) {
        const rail = layout.slots.find(slot => slot.storyNumber === 7)!;
        newStories.push(prepareSwadeshPage4Story(createStoryFrame({ id: "story-7", ...rail, templateStoryNumber: 7,
          articleData: { ...cloneArticleData(prototypeArticle), headline: "पंचांग एवं दैनिक राशिफल", subheadline: "", body: "" }, contentLanguage: "hindi" }), false));
      }

      if (options?.sandboxRuntime) {
        const runtime = options.sandboxRuntime;
        newStories.forEach((story, index) => {
          newStories[index] = applySandboxSlot(story, runtime.slots[index], Boolean(slotAssignments[index]?.item?.imageUrl),slotAssignments[index]?.item);
        });
      }

      // ── Narrow-column badge kicker: exactly one per page ───────────────────
      // The pill-on-a-bordered-box treatment is a page accent. Applying it to
      // every eligible narrow story put several competing boxes on one page, so
      // the most prominent eligible story is granted it and the rest fall back
      // to the ordinary kicker. Must mirror composeArticleBox's own narrow test:
      // the badge only renders when the box is narrow enough for the treatment
      // but still wide enough to be allotted kicker words.
      {
        const badgePriorityRank: Record<string, number> = {
          lead: 0,
          major: 1,
          secondary: 2,
          brief: 3,
          filler: 4,
        };
        const pageContentWidthPt = CONTENT_BOUNDS.width;
        const badgeCandidates = newStories.filter((story) => {
          const widthRatio = story.width / pageContentWidthPt;
          const hasKickerText = richTextToPlainText(story.articleData.kicker.text).trim().length > 0;

          return (
            story.articleData.kicker.enabled &&
            hasKickerText &&
            widthRatio >= 0.3 &&
            widthRatio < 0.45 &&
            story.height < 800
          );
        });
        const badgeStory = badgeCandidates.sort((first, second) => {
          const rankDelta =
            (badgePriorityRank[first.priority] ?? 9) - (badgePriorityRank[second.priority] ?? 9);
          if (rankDelta !== 0) {
            return rankDelta;
          }
          return first.y - second.y || first.x - second.x;
        })[0];

        if (badgeStory) {
          badgeStory.articleData.badgeKickerEnabled = true;
          // The badge pill's fill is storyAccentColor (articleData.inline
          // SubheadingColor, falling back to headline/red) -- Youth UPDATE's
          // own bullet points read cyan (wordmarkLight, the same cyan as
          // "UPDATE" in the masthead), not the generic near-black default or
          // bodyDivider's blue (visually distinct from true cyan despite the
          // name this line used to reuse it under).
          if (
            isYouthUpdateFrontTemplateId(options?.templateId) ||
            isYouthUpdateInsideTemplateId(options?.templateId)
          ) {
            badgeStory.articleData.inlineSubheadingColor = YOUTH_UPDATE_COLORS.wordmarkLight;
          }
        }
      }

      // ── Youth UPDATE inside page: "SHORT NEWS" rail content ────────────────
      // The wizard's catalogue entry for this template requests more articles
      // (storyCount: 10) than the template has real slots (7) specifically so
      // there is a real leftover pool here. articleRankOrder ranks every
      // fetched article longest-to-shortest; slotRankOrder only consumes the
      // first `layoutSlots.length` of that ranking (the longest, matched to
      // the biggest slots -- see Step 2.5 above), so
      // articleRankOrder.slice(layoutSlots.length) is exactly the shortest
      // leftover articles, unused by any real slot -- naturally right for a
      // "SHORT NEWS" rail. Populated fresh on every generation; not gated
      // behind a used/unused check the way slot assignment is, since a
      // repeat here is harmless page furniture, not a duplicated composed
      // story.
      if (isYouthUpdateInsideTemplateId(options?.templateId) && !isYouthUpdateHeaderOnlyInsideTemplateId(options?.templateId)) {
        const getRailBodyText = (article: NewswireStory) =>
          article.longBody || article.body || article.mediumBody || article.shortBody || "";
        const getWordCount = (text: string) => text.trim().split(/\s+/u).filter(Boolean).length;
        const railWordTarget = 165;
        const railMinimumWords = 135;
        const assignedArticleSet = new Set(slotAssignments.map((assignment: any) => assignment.item as NewswireStory));
        const railCandidates = articles
          .filter((article) => !assignedArticleSet.has(article))
          .map((article) => {
            const body = getRailBodyText(article);
            const wordCount = getWordCount(body);
            return { article, body, wordCount };
          })
          .filter(({ wordCount }) => wordCount >= railMinimumWords)
          .sort((a, b) => {
            const aPenalty = a.wordCount < railWordTarget ? (railWordTarget - a.wordCount) * 2 : a.wordCount - railWordTarget;
            const bPenalty = b.wordCount < railWordTarget ? (railWordTarget - b.wordCount) * 2 : b.wordCount - railWordTarget;
            return aPenalty - bPenalty;
          });
        const leftoverArticles = articleRankOrder
          .slice(layoutSlots.length)
          .map((articleIndex) => articles[articleIndex])
          .filter((article): article is NewswireStory => Boolean(article));
        // Split the leftover pool so the rail and the teaser-strip cards
        // below never show the same article: the rail's own render caps at
        // 3 boxes regardless of how many items this store holds, so the
        // first 3 go there and the *next* 2 (not reused) go to the teaser
        // cards. The wizard catalogue's storyCount was raised specifically
        // to keep both pools non-empty (see GenerationWizardModal.tsx).
        const railArticles = [
          ...railCandidates.map(({ article }) => article),
          ...leftoverArticles,
        ].filter((article, index, list) => list.indexOf(article) === index).slice(0, 3);
        const railArticleSet = new Set(railArticles);
        const teaserArticles = leftoverArticles.filter((article) => !railArticleSet.has(article)).slice(0, 2);
        useYouthUpdateInsideRailStore.getState().setItems(
          railArticles.map((article) => ({
            // Same narrow single-column rule used elsewhere: the third
            // summary bullet the API sends (article.summary) reads as a
            // punchier "headline" for a small box than the full original
            // headline, which is what usually overran a 2-line cap. Falls
            // back to the real headline when a third bullet isn't there.
            headline: article.summary?.[2] || article.headline,
            // Prefer the longer body tiers so the fixed-height box actually
            // fills instead of leaving a run of white space under a short
            // excerpt -- measureParagraph's own maxHeight still clips it to
            // the box, so this never overflows.
            body: getRailBodyText(article),
          })),
        );
        useYouthUpdateInsideTeaserLiveStore.getState().setItems(
          teaserArticles.map((article) => ({
            imageUrl: article.imageUrl || "",
            // Same third-summary-bullet convention as the rail's own title,
            // for the same reason: punchier and shorter than the real
            // headline in a small card.
            title: article.summary?.[2] || article.headline,
            // Shortest tier first here (unlike the rail) -- this card's body
            // column is much narrower than the rail's, so even the "short"
            // tier reads as plenty of copy; ellipsis still clips it to
            // whatever the card actually has room for.
            body: article.shortBody || article.mediumBody || article.body || article.longBody || "",
          })),
        );
      }

      // ── Step 4: Register image assets ──────────────────────────────────────
      const assignedArticles = slotAssignments.map((assignment: any) => assignment.item as NewswireStory);
      const reserveAkhandEditorialImageFields =
        options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID ||
        options?.templateId === AKHAND_VICHAR_MANTHAN_6A_TEMPLATE_ID;
      // Batch-generated editorial pages never borrow one slot's image for
      // another, and never show an inside image at all except the publisher's
      // own signed author portraits (see isBatchGeneration's doc comment
      // above) -- the interactive single-page wizard's own editorial image
      // behavior (including the generic fallback below, which exists for
      // news pages: a page-representative photo reused where a story has
      // none) is untouched.
      const isBatchEditorialPage = options?.pageKind === "editorial" && options?.isBatchGeneration === true;
      const fallbackImageUrl = options?.templateId === CLIFF_DUAL_SECTION_ID || options?.templateId === SWADESH_PLAIN_NINE_ID || options?.templateId === SHABD_PAGE1_ID || options?.templateId === SHABD_PAGE8_ID || options?.templateId === SHABD_PAGE7_ID || options?.templateId === SHABD_PAGE6_ID || options?.templateId === SHABD_PAGE5_ID || options?.templateId === SHABD_PAGE4_ID || options?.templateId === SHABD_PAGE3_ID || options?.templateId === SHABD_PAGE2_ID || options?.templateId === BHOPAL_PAGE2_ID || options?.templateId === SWADESH_PAGE3_ID || options?.templateId === SWADESH_PAGE4_ID || options?.templateId === SWADESH_PAGE5_ID || options?.templateId === SWADESH_PAGE6_ID || options?.templateId === SWADESH_PAGE1_ID || options?.templateId === SWADESH_PAGE8_ID || options?.templateId === SWADESH_PAGE7_ID || reserveAkhandEditorialImageFields || isBatchEditorialPage
        ? ""
        : assignedArticles.find((a: NewswireStory) => a.imageUrl)?.imageUrl ?? "";
      const effectiveImageUrls = assignedArticles.map((a: NewswireStory, index: number) =>
        // An intentionally empty frame must not borrow another article's photo.
        reserveImageFrameForSlot(index) && !a.imageUrl ? "" :
        (isBatchEditorialPage
          ? (isEditorialAuthorSlot(layoutSlots[index]?.storyNumber, options?.templateId) ? a.imageUrl : "")
          : a.imageUrl) ||
        (reserveAkhandEditorialImageFields && newStories[index]?.imageEnabled
          ? AKHAND_EDITORIAL_IMAGE_PLACEHOLDER_URL
          : fallbackImageUrl),
      );
      const imageAssets = assignedArticles
        .map((item: NewswireStory, index: number) => createNewswireImageAsset(item, index, effectiveImageUrls[index]))
        .filter((asset): asset is NewspaperAsset => Boolean(asset));
      const assetIdsByUrl = new Map(
        [
          ...Object.values(state.document.assets),
          ...imageAssets,
        ]
          .filter((asset: any) => asset.source)
          .map((asset: any) => [asset.source as string, asset.id]),
      );

      if (options?.sandboxRuntime) {
        for (const { element, source } of decorationSources(options.sandboxRuntime)) {
          const decoration = createStoryFrame({ id: `${state.activePageId}-artwork-${element.id}`, ...element.bounds,
            imageEnabled: true, imageHeightMode: "fixed", imageHeight: element.bounds.height,
            articleData: artworkData(cloneArticleData(prototypeArticle), source) });
          decoration.role = "advertisement" as StoryFrame["role"];
          decoration.compositionSettings = { ...decoration.compositionSettings, sandboxArtworkLayer: element.zIndex };
          (resolvedCustomStories ??= []).push(decoration);
        }
      }
      if (resolvedCustomStories) {
        newStories.push(...resolvedCustomStories);
        // Create synthetic assets for custom stories (Ads)
        resolvedCustomStories.forEach((story: StoryFrame, idx: number) => {
          const adData = story.articleData as any;
          effectiveImageUrls.push(adData.imageUrl || "");
          if (adData.imageUrl) {
            const syntheticAsset = {
              id: `asset-custom-${Date.now()}-${idx}`,
              type: "image" as const,
              source: adData.imageUrl,
              name: `Custom Ad ${idx + 1}`,
              width: story.width,
              height: story.height,
              aspectRatio: story.width / Math.max(1, story.height),
              createdAt: new Date().toISOString(),
            };
            imageAssets.push(syntheticAsset);
            assetIdsByUrl.set(adData.imageUrl, syntheticAsset.id);
            adData.photo = syntheticAsset.id;
          }
        });
      }

      const importCount = newStories.length;

      const syncedDocument = updateDocumentPageFromStoryFrames(
        {
          ...state.document,
          assets: {
            ...state.document.assets,
            ...Object.fromEntries(imageAssets.map((asset) => [asset.id, asset])),
          },
        },
        newStories,
        state.activePageId,
      );
      /* Which page this generate is for. urduLayoutByPage is keyed on the page
         NUMBER rather than the page id so the PDF export, which walks pages by
         number, can look it up without resolving ids. */
      const activePageNumber =
        syncedDocument.pages.find((candidate) => candidate.id === state.activePageId)?.pageNumber ?? 1;
      const nextDocument = {
        ...syncedDocument,
        settings: {
          ...syncedDocument.settings,
          languageMode,
          // Persisted so a reloaded page stays Urdu; false for every other
          // publisher, which is every publisher but cliffdemo1.
          urduMode: options?.urduMode === true,
          /* The Urdu layout picked for THIS page, kept per page number rather
             than per document: an edition is generated a page at a time, so a
             single document-level value would make the last generate retag
             every other page. A page with no entry here falls back to
             pickUrduLayoutId's rotation, which is what an untouched page
             should do. */
          urduLayoutByPage: options?.urduLayoutId
            ? {
                ...(syncedDocument.settings?.urduLayoutByPage ?? {}),
                [activePageNumber]: options.urduLayoutId,
              }
            : syncedDocument.settings?.urduLayoutByPage,
          bylineName,
        },
        stories: Object.fromEntries(
          Object.entries(syncedDocument.stories).map(([storyId, storyObject]) => {
            const storyIndex = newStories.findIndex((story) => story.id === storyId);
            // Other pages keep their own story objects. This loop used to
            // treat every unmatched id as "no image" and clear photo /
            // imageEnabled, so composing page 2 blanked page 1's pictures
            // even after ids were namespaced.
            if (storyIndex < 0) {
              return [storyId, storyObject];
            }
            const storyFrame = newStories[storyIndex];
            const imageUrl = storyFrame?.imageEnabled ? effectiveImageUrls[storyIndex] : "";
            const assetId = imageUrl ? assetIdsByUrl.get(imageUrl) ?? null : null;
            const hasValidImage = Boolean(assetId);
            const allowReservedImageFrame =
              (options?.templateId === AKHAND_EDITORIAL_5A_TEMPLATE_ID || reserveImageFrameForSlot(storyIndex)) &&
              Boolean(storyFrame?.imageEnabled);

            return [
              storyId,
              {
                ...storyObject,
                role: (storyFrame as any)?.role ?? (storyObject as any).role,
                photo: assetId,
                imageSettings: {
                  ...storyObject.imageSettings,
                  ...(storyFrame
                    ? {
                        imageAlignment: storyFrame.imageAlignment,
                        imageColumnSpan: storyFrame.imageColumnSpan,
                        imageHeightMode: storyFrame.imageHeightMode,
                        imageHeight: storyFrame.imageHeight,
                        autoSizeImage: storyFrame.autoSizeImage,
                      }
                    : {}),
                  imageEnabled: (hasValidImage || allowReservedImageFrame) && storyObject.imageSettings.imageEnabled,
                },
              },
            ];
          }),
        ),
        pages: syncedDocument.pages.map((page) =>
          page.id === state.activePageId
            ? {
                ...page,
                photos: [
                  ...new Set([
                    ...page.photos,
                    ...assignedArticles
                      .slice(0, importCount)
                      .map((_, index) => (effectiveImageUrls[index] && newStories[index]?.imageEnabled) ? assetIdsByUrl.get(effectiveImageUrls[index]) : null)
                      .filter((assetId): assetId is NewspaperAssetId => Boolean(assetId)),
                  ]),
                ],
              }
            : page,
        ),
      };
      const selectedStoryId = newStories[0]?.id ?? null;
      const selectedFrameId = findFrameIdForStory(nextDocument, state.activePageId, selectedStoryId);
      // Retype the page so the canvas draws the right header band. Regenerating
      // a front-typed page from any non-front tab has to drop it back to an
      // inside type, otherwise the page would keep the 6.1cm masthead while its
      // stories are laid out from the inside-page content box and collide with
      // it. Non-front section types (sports, editorial, …) are left alone.
      const activePageType = state.document.pages.find(
        (page) => page.id === state.activePageId,
      )?.pageType;
      const nextPageType: PageType | null =
        options?.pageKind === "front"
          ? "front"
          // A page built from the Editorial tab is typed as one. Without this it
          // kept whatever section it had, and the page-level furniture that asks
          // "is this the editorial page?" — the folio strip's अभिव्यक्ति and
          // dateline — never fired.
          : options?.pageKind === "editorial"
            ? "editorial"
            : activePageType === "front"
              ? "city"
              : null;
      let typedDocument = nextPageType
        ? updatePageProperties(nextDocument, state.activePageId, { pageType: nextPageType })
        : nextDocument;
      if (options?.sandboxRuntime) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId
          ? { ...page, masterPage: { ...options.sandboxRuntime!.pageMaster } } : page) };
      } else if (options?.templateId === CLIFF_DUAL_SECTION_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId
          ? { ...page, masterPage: { ...CLIFF_DUAL_SECTION_MASTER, contentY: layoutBounds.y / 72, contentHeight: layoutBounds.height / 72, headerHeight: Math.max(54, options.insideHeaderHeightOverridePt || 0) / 72 }, pageType: "city" as const, sectionName: cliffCategories![0] } : page) };
      } else if (options?.templateId === SWADESH_PLAIN_NINE_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PLAIN_NINE_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE4_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE4_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE1_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE1_MASTER }, pageType: "front" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE2_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE2_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE3_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE3_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE4_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE4_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE5_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE5_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE6_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE6_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE7_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE7_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE8_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE8_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SHABD_PAGE1_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SHABD_PAGE1_MASTER }, pageType: "front" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE8_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE8_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE7_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE7_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE6_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE6_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE5_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId ? { ...page, masterPage: { ...SWADESH_PAGE5_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === SWADESH_PAGE3_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId
          ? { ...page, masterPage: { ...SWADESH_PAGE3_MASTER }, pageType: "city" as const } : page) };
      } else if (options?.templateId === BHOPAL_PAGE2_ID) {
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId
          ? { ...page, masterPage: { ...BHOPAL_PAGE2_MASTER }, pageType: "city" as const }
          : page) };
      } else if ([CLIFF_DUAL_SECTION_MASTER.id, SWADESH_PLAIN_NINE_MASTER.id, SHABD_PAGE1_MASTER.id, SHABD_PAGE8_MASTER.id, SHABD_PAGE7_MASTER.id, SHABD_PAGE6_MASTER.id, SHABD_PAGE5_MASTER.id, SHABD_PAGE4_MASTER.id, SHABD_PAGE3_MASTER.id, SHABD_PAGE2_MASTER.id, BHOPAL_PAGE2_MASTER.id, SWADESH_PAGE3_MASTER.id, SWADESH_PAGE4_MASTER.id, SWADESH_PAGE5_MASTER.id, SWADESH_PAGE6_MASTER.id, SWADESH_PAGE7_MASTER.id, SWADESH_PAGE8_MASTER.id, SWADESH_PAGE1_MASTER.id].includes(typedDocument.pages.find(page => page.id === state.activePageId)?.masterPage.id || "")) {
        // Switching away from the new layout restores the pre-existing sheet.
        typedDocument = { ...typedDocument, pages: typedDocument.pages.map(page => page.id === state.activePageId
          ? { ...page, masterPage: { ...DEFAULT_PAGE_MASTER } } : page) };
      }
      const importMessage = options?.templateId === SWADESH_PAGE4_ID ? "Loaded 6 news articles and the dated Panchang/horoscope rail" :
        options?.pageKind === "editorial"
          ? `Loaded ${importCount} Editorial stor${importCount === 1 ? "y" : "ies"}`
          : `Loaded ${importCount} ${category} article${importCount === 1 ? "" : "s"} (${classified.map((c) => c.sizeClass).join(", ")})`;

      return {
        stories: newStories,
        document: typedDocument,
        ...(nextPageType ? { pageType: nextPageType } : {}),
        selectedStoryId,
        selectedFrameId,
        selectedFrameIds: selectedFrameId ? [selectedFrameId] : [],
        selectedObjectType: "headline",
        selectedObjects: selectedStoryId ? [{ storyId: selectedStoryId, objectType: "headline", bounds: null }] : [],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: importMessage,
      };
    }),

  replaceStoryArticleFromNewswire: (storyId, article, options) =>
    set((state) => {
      const story = state.stories.find((candidate) => candidate.id === storyId);

      if (!story) {
        return { placementWarning: "Story box not found" };
      }

      if (story.locked) {
        return { placementWarning: "Locked story cannot be replaced" };
      }

      const cliffSectionReplacement = story.compositionSettings.editorialTemplateId === CLIFF_DUAL_SECTION_ID;
      if (cliffSectionReplacement && article.category.trim().toLowerCase() !== story.compositionSettings.cliffSectionCategory?.toLowerCase()) {
        return { placementWarning: `Choose a ${story.compositionSettings.cliffSectionCategory} article for this section.` };
      }

      const languageMode = options.languageMode ?? state.document.settings.languageMode ?? "hindi";
      const language = story.contentLanguage ?? (languageMode === "english" ? "english" : "hindi");
      const bylineName = options.bylineName?.trim() ?? state.document.settings.bylineName ?? "";
      const capacity =
        options.pageKind === "editorial" && story.columnSpan >= EDITORIAL_FILL_MIN_COLUMN_SPAN
          ? Math.max(estimateStoryWordCapacity(story), EDITORIAL_FILL_WORD_TIER)
          : estimateStoryWordCapacity(story);

      let articleData: ArticleData;

      try {
        articleData = chooseLayoutFittedNewswireArticleData({
          baseStory: story,
          item: article,
          language,
          bylineName,
          subheadingStyle: options.subheadingStyle,
          initialCapacity: capacity,
          finalSubheadlineBanner: story.articleData.subheadlineBanner,
          finalContainerStyles: story.articleData.containerStyles,
          finalHeadlineColor: story.articleData.headlineColor,
          options,
          typographyTransform:
            options.templateId && isYouthUpdateInsideTemplateId(options.templateId)
              ? applyYouthUpdateEnglishBodyTypography
              : undefined,
        });
      } catch (error) {
        return {
          placementWarning: error instanceof Error ? error.message : "Replacement article could not fit this box",
        };
      }

      const referenceReplacement = isReferenceTemplate(story.compositionSettings.editorialTemplateId) ? adaptReferenceReplacement(story, article, articleData, language) : null;
      if (referenceReplacement) articleData = referenceReplacement.articleData;
      if (cliffSectionReplacement) articleData = { ...articleData, columnCount: story.articleData.columnCount,
        kicker: { ...articleData.kicker, enabled: false }, strap: { ...articleData.strap, enabled: false },
        caption: { ...articleData.caption, enabled: false }, inlineSubheadingEnabled: false };
      const replacementImageEnabled = cliffSectionReplacement ? Boolean(article.imageUrl?.trim()) : referenceReplacement?.imageEnabled ?? story.imageEnabled;
      const previousStoryObjects = state.document.stories;
      const previousSelectedStoryObject = previousStoryObjects[storyId];
      const previousSelectedPhotoAsset = previousSelectedStoryObject?.photo
        ? state.document.assets[previousSelectedStoryObject.photo]
        : null;
      const replacementImageUrl = article.imageUrl?.trim() ?? "";
      const previousSelectedPhotoUrl =
        previousSelectedPhotoAsset?.source ??
        previousSelectedPhotoAsset?.previewUrl ??
        previousSelectedPhotoAsset?.thumbnailUrl ??
        "";
      const replacementUsesNewImage = Boolean(
        replacementImageUrl && replacementImageUrl !== previousSelectedPhotoUrl,
      );
      const existingAsset = replacementImageUrl
        ? Object.values(state.document.assets).find((asset) =>
            asset.source === replacementImageUrl ||
            asset.previewUrl === replacementImageUrl ||
            asset.thumbnailUrl === replacementImageUrl,
          )
        : null;
      const imageAsset = replacementImageEnabled && replacementImageUrl && !existingAsset
        ? createNewswireImageAsset(
            article,
            state.stories.findIndex((candidate) => candidate.id === storyId),
            replacementImageUrl,
          )
        : null;
      const assetId = replacementImageUrl
        ? existingAsset?.id ?? imageAsset?.id ?? previousSelectedStoryObject?.photo ?? null
        : referenceReplacement || cliffSectionReplacement ? null : previousSelectedStoryObject?.photo ?? null;
      const nextStories = updateStory(state.stories, storyId, (currentStory) =>
        markStoryDirty(
          {
            ...currentStory,
            name: article.headline || currentStory.name,
            category: article.category || currentStory.category,
            status: "edited",
            contentLanguage: language,
            ...(referenceReplacement ? { imageEnabled: replacementImageEnabled, imageHeight: referenceReplacement.imageHeight } : {}),
            ...(cliffSectionReplacement ? { imageEnabled: replacementImageEnabled,
              imageHeight: replacementImageEnabled ? currentStory.imageHeight || prepareCliffDualSectionStory(currentStory, true).imageHeight : 0 } : {}),
            articleData,
          },
          {
            textDirty: true,
            compositionDirty: true,
            renderDirty: true,
          },
        ),
      );
      const synced = withSyncedDocument(
        {
          ...state.document,
          assets: imageAsset
            ? {
                ...state.document.assets,
                [imageAsset.id]: imageAsset,
              }
            : state.document.assets,
        },
        nextStories,
        state.activePageId,
      );
      const nextStoryObject = synced.document.stories[storyId];
      const restoredStoryObjects = Object.fromEntries(
        Object.entries(synced.document.stories).map(([currentStoryId, storyObject]) => {
          const previousStoryObject = previousStoryObjects[currentStoryId];

          if (!previousStoryObject) {
            return [currentStoryId, storyObject];
          }

          if (currentStoryId !== storyId) {
            return [
              currentStoryId,
              {
                ...storyObject,
                photo: previousStoryObject.photo,
                imageSettings: previousStoryObject.imageSettings,
              },
            ];
          }

          return [
            currentStoryId,
            {
              ...storyObject,
              photo: assetId,
              imageSettings: referenceReplacement ? { ...storyObject.imageSettings, imageEnabled: Boolean(assetId) && replacementImageEnabled } : replacementUsesNewImage
                ? {
                    ...storyObject.imageSettings,
                    imageEnabled: Boolean(assetId) && storyObject.imageSettings.imageEnabled,
                  }
                : previousStoryObject.imageSettings,
            },
          ];
        }),
      );
      const nextDocument = {
        ...synced.document,
        stories: restoredStoryObjects,
        pages: synced.document.pages.map((page) =>
          page.id === state.activePageId && assetId
            ? {
                ...page,
                photos: [...new Set([...page.photos, assetId])],
              }
            : page,
        ),
      };
      const selectedFrameId = findFrameIdForStory(nextDocument, state.activePageId, storyId);

      return {
        stories: nextStories,
        document: nextDocument,
        selectedStoryId: storyId,
        selectedFrameId,
        selectedFrameIds: selectedFrameId ? [selectedFrameId] : [],
        selectedObjectType: "headline",
        selectedObjects: [{ storyId, objectType: "headline", bounds: null }],
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
        placementWarning: "Story article replaced",
      };
    }),


  clearPlacementWarning: () => set({ placementWarning: null }),

  selectStory: (storyId, additive = false) =>
    set((state) => {
      const frameId = findFrameIdForStory(state.document, state.activePageId, storyId);
      const selectedFrameIds = additive
        ? frameId
          ? state.selectedFrameIds.includes(frameId)
            ? state.selectedFrameIds.filter((selectedId) => selectedId !== frameId)
            : [...state.selectedFrameIds, frameId]
          : state.selectedFrameIds
        : [frameId].filter((selectedId): selectedId is NewspaperFrameId => Boolean(selectedId));
      const storyIds = getStoryIdsFromFrameIds(state.document, selectedFrameIds);
      const selectedStoryId = storyIds.at(-1) ?? (additive ? state.selectedStoryId : storyId);

      return {
        selectedStoryId,
        selectedFrameId: selectedFrameIds.at(-1) ?? null,
        selectedFrameIds,
        selectedObjectType: "headline",
        selectedObjects: storyIds.map((selectedId) => ({ storyId: selectedId, objectType: "headline" as const, bounds: null })),
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
      };
    }),

  selectStories: (storyIds) =>
    set((state) => {
      const selectedFrameIds = getSelectionFrameIds(state.document, state.activePageId, storyIds);
      const selectedStoryId = storyIds.at(-1) ?? null;

      return {
        selectedStoryId,
        selectedFrameId: selectedFrameIds.at(-1) ?? null,
        selectedFrameIds,
        selectedObjectType: "headline",
        selectedObjects: storyIds.map((storyId) => ({ storyId, objectType: "headline" as const, bounds: null })),
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
      };
    }),

  selectStoriesInRect: (bounds, additive = false) =>
    set((state) => {
      const containedIds = state.stories
        .filter((story) => !story.hidden && rectContains(bounds, story))
        .map((story) => story.id);
      const currentIds = additive ? getSelectedStoryIds(state) : [];
      const storyIds = [...new Set([...currentIds, ...containedIds])].sort();
      const selectedFrameIds = getSelectionFrameIds(state.document, state.activePageId, storyIds);

      return {
        selectedStoryId: storyIds.at(-1) ?? null,
        selectedFrameId: selectedFrameIds.at(-1) ?? null,
        selectedFrameIds,
        selectedObjectType: "headline",
        selectedObjects: storyIds.map((storyId) => ({ storyId, objectType: "headline" as const, bounds: null })),
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: bounds,
      };
    }),

  selectAllStories: () =>
    set((state) => {
      const storyIds = state.stories.filter((story) => !story.hidden).map((story) => story.id).sort();
      const selectedFrameIds = getSelectionFrameIds(state.document, state.activePageId, storyIds);

      return {
        selectedStoryId: storyIds.at(-1) ?? null,
        selectedFrameId: selectedFrameIds.at(-1) ?? null,
        selectedFrameIds,
        selectedObjectType: "headline",
        selectedObjects: storyIds.map((storyId) => ({ storyId, objectType: "headline" as const, bounds: null })),
        selectedRichTextRange: null,
        editingMode: "none",
        caretPosition: null,
        selectionBounds: null,
      };
    }),

  selectObject: (storyId, objectType, selectionBounds = null, additive = false) =>
    set((state) => {
      const nextObject = { storyId, objectType, bounds: selectionBounds };
      const selectedObjects = additive
        ? state.selectedObjects.some(
            (selected) => selected.storyId === storyId && selected.objectType === objectType,
          )
          ? state.selectedObjects.filter(
              (selected) => !(selected.storyId === storyId && selected.objectType === objectType),
            )
          : [...state.selectedObjects, nextObject]
        : [nextObject];

      return {
        selectedStoryId: storyId,
        selectedFrameId: findFrameIdForStory(state.document, state.activePageId, storyId),
        selectedFrameIds: [findFrameIdForStory(state.document, state.activePageId, storyId)].filter(
          (frameId): frameId is NewspaperFrameId => Boolean(frameId),
        ),
        selectedObjectType: objectType,
        selectedObjects,
        selectedRichTextRange: null,
        selectedParagraphIndex: objectType === "body" ? state.selectedParagraphIndex : 0,
        typographyEditingScope: objectType === "body" ? state.typographyEditingScope : "story",
        editingMode: "none",
        caretPosition: null,
        selectionBounds,
      };
    }),

  setSelectedObjectType: (objectType) =>
    set((state) => ({
      selectedObjectType: objectType,
      selectedObjects: state.selectedStoryId
        ? [{ storyId: state.selectedStoryId, objectType, bounds: null }]
        : [],
      selectedRichTextRange: null,
      selectedParagraphIndex: objectType === "body" ? state.selectedParagraphIndex : 0,
      typographyEditingScope: objectType === "body" ? state.typographyEditingScope : "story",
      editingMode: "none",
      caretPosition: null,
      selectionBounds: null,
    })),

  setSelectedRichTextRange: (range) => set({ selectedRichTextRange: range }),

  setSelectedParagraphIndex: (index) =>
    set({
      selectedParagraphIndex: Math.max(0, Math.floor(index)),
      selectedObjectType: "body",
      typographyEditingScope: "paragraph",
    }),

  setTypographyEditingScope: (scope) => set({ typographyEditingScope: scope }),

  setEditingMode: (mode) => set({ editingMode: mode }),

  setCaretPosition: (position) => set({ caretPosition: position }),

  clearSelection: () =>
    set({
      selectedStoryId: null,
      selectedFrameId: null,
      selectedFrameIds: [],
      selectedObjects: [],
      selectedRichTextRange: null,
      editingMode: "none",
      caretPosition: null,
      selectionBounds: null,
    }),

  moveSelectedStories: (delta) =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const rects = Object.fromEntries(
        state.stories
          .filter((story) => storyIds.includes(story.id) && !story.locked)
          .map((story) => [
            story.id,
            normalizeStoryGeometry({
              ...story,
              x: story.x + delta.x,
              y: story.y + delta.y,
            }),
          ]),
      );

      return commitMultiStoryGeometry({ state, operation: "move-story", rects });
    }),

  resizeSelectedStoriesUniform: (scale) =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const selectedStories = state.stories.filter((story) => storyIds.includes(story.id) && !story.locked);

      if (selectedStories.length === 0) {
        return { placementWarning: "No selected stories" };
      }

      const bounds = getSelectionBounds(selectedStories);
      const factor = Math.max(0.05, scale);
      const rects = Object.fromEntries(
        selectedStories.map((story) => {
          const relativeX = story.x - bounds.x;
          const relativeY = story.y - bounds.y;

          return [
            story.id,
            normalizeStoryGeometry({
              x: bounds.x + relativeX * factor,
              y: bounds.y + relativeY * factor,
              width: story.width * factor,
              height: story.height * factor,
            }),
          ];
        }),
      );

      return commitMultiStoryGeometry({ state, operation: "resize-story", rects });
    }),

  deleteSelectedStories: () =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const deletableIds = storyIds.filter((storyId) => {
        const story = state.stories.find((item) => item.id === storyId);

        return story && !story.locked;
      });

      if (deletableIds.length === 0 || state.stories.length - deletableIds.length < 1) {
        return { placementWarning: "Selected stories cannot be deleted" };
      }

      multiSelectionSessionManager.begin({
        pageId: state.activePageId,
        operation: "delete-story",
        beforePageSnapshot: createGeometrySnapshot(state.stories),
      });
      const nextStories = state.stories.filter((story) => !deletableIds.includes(story.id));
      const nextDocument = updateDocumentPageFromStoryFrames(state.document, nextStories, state.activePageId);
      const sessionResult = multiSelectionSessionManager.commit({
        afterPageSnapshot: createGeometrySnapshot(nextStories),
        commitTimeMs: 0,
      });

      return {
        stories: nextStories,
        document: nextDocument,
        selectedStoryId: nextStories[0]?.id ?? null,
        selectedFrameId: nextStories[0] ? findFrameIdForStory(nextDocument, state.activePageId, nextStories[0].id) : null,
        selectedFrameIds: nextStories[0]
          ? [findFrameIdForStory(nextDocument, state.activePageId, nextStories[0].id)].filter((frameId): frameId is NewspaperFrameId => Boolean(frameId))
          : [],
        selectedObjects: nextStories[0] ? [{ storyId: nextStories[0].id, objectType: "headline" as const, bounds: null }] : [],
        liveResizePreviewDrawCommands: [],
        placementWarning: sessionResult.transaction ? null : "Delete transaction was not recorded",
      };
    }),

  setSelectedStoriesLocked: (locked) =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const nextStories = state.stories.map((story) =>
        storyIds.includes(story.id)
          ? {
              ...story,
              locked,
              dirtyFlags: mergeDirtyFlags(story.dirtyFlags, { renderDirty: true }),
            }
          : story,
      );

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  duplicateSelectedStories: () =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const selectedStories = state.stories.filter((story) => storyIds.includes(story.id));
      const copies = selectedStories.map((story, index) =>
        cloneStoryWithOffset(story, `${story.id}-copy-${Date.now().toString(36)}-${index}`, 24),
      );
      const nextStories = [...state.stories, ...copies];
      const document = updateDocumentPageFromStoryFrames(state.document, nextStories, state.activePageId);
      const copyIds = copies.map((story) => story.id);

      multiSelectionSessionManager.begin({
        pageId: state.activePageId,
        operation: "insert-story",
        beforePageSnapshot: createGeometrySnapshot(state.stories),
      });
      multiSelectionSessionManager.commit({
        afterPageSnapshot: createGeometrySnapshot(nextStories),
        commitTimeMs: 0,
      });

      return {
        stories: nextStories,
        document,
        selectedStoryId: copyIds.at(-1) ?? state.selectedStoryId,
        selectedFrameIds: getSelectionFrameIds(document, state.activePageId, copyIds),
        selectedObjects: copyIds.map((storyId) => ({ storyId, objectType: "headline" as const, bounds: null })),
        placementWarning: null,
      };
    }),

  groupSelectedStories: () =>
    set((state) => ({
      document: groupFrames(state.document, getSelectionFrameIds(state.document, state.activePageId, getSelectedStoryIds(state))),
      placementWarning: null,
    })),

  ungroupSelectedStories: () =>
    set((state) => ({
      document: ungroupFrames(state.document, getSelectionFrameIds(state.document, state.activePageId, getSelectedStoryIds(state))),
      placementWarning: null,
    })),

  alignSelectedStories: (alignment) =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const selectedStories = state.stories.filter((story) => storyIds.includes(story.id) && !story.locked);

      if (selectedStories.length < 2) {
        return { placementWarning: "Select at least two stories to align" };
      }

      const bounds = getSelectionBounds(selectedStories);
      const rects = Object.fromEntries(
        selectedStories.map((story) => {
          const next = { x: story.x, y: story.y, width: story.width, height: story.height };

          if (alignment === "left") next.x = bounds.x;
          if (alignment === "right") next.x = bounds.x + bounds.width - story.width;
          if (alignment === "top") next.y = bounds.y;
          if (alignment === "bottom") next.y = bounds.y + bounds.height - story.height;
          if (alignment === "center-horizontal") next.x = bounds.x + (bounds.width - story.width) / 2;
          if (alignment === "center-vertical") next.y = bounds.y + (bounds.height - story.height) / 2;

          return [story.id, normalizeStoryGeometry(next)];
        }),
      );

      return commitMultiStoryGeometry({ state, operation: "move-story", rects });
    }),

  distributeSelectedStories: (distribution) =>
    set((state) => {
      const storyIds = getSelectedStoryIds(state);
      const selectedStories = state.stories.filter((story) => storyIds.includes(story.id) && !story.locked);

      if (selectedStories.length < 2) {
        return { placementWarning: "Select at least two stories to distribute" };
      }

      const bounds = getSelectionBounds(selectedStories);
      const horizontal = [...selectedStories].sort((first, second) => first.x - second.x || first.id.localeCompare(second.id));
      const vertical = [...selectedStories].sort((first, second) => first.y - second.y || first.id.localeCompare(second.id));
      const largestWidth = Math.max(...selectedStories.map((story) => story.width));
      const largestHeight = Math.max(...selectedStories.map((story) => story.height));
      const smallestWidth = Math.min(...selectedStories.map((story) => story.width));
      const smallestHeight = Math.min(...selectedStories.map((story) => story.height));
      const legalLargestHeight = Math.min(
        largestHeight,
        ...selectedStories.map((story) => normalizeStoryGeometry({ ...story, height: largestHeight }).height),
      );
      const rects: Record<string, ArticleBoxModel> = {};

      if (distribution === "horizontal-spacing") {
        const totalWidth = horizontal.reduce((sum, story) => sum + story.width, 0);
        const gap = horizontal.length > 1 ? (bounds.width - totalWidth) / (horizontal.length - 1) : 0;
        let x = bounds.x;
        for (const story of horizontal) {
          rects[story.id] = normalizeStoryGeometry({ ...story, x });
          x += story.width + gap;
        }
      } else if (distribution === "vertical-spacing") {
        const totalHeight = vertical.reduce((sum, story) => sum + story.height, 0);
        const gap = vertical.length > 1 ? (bounds.height - totalHeight) / (vertical.length - 1) : 0;
        let y = bounds.y;
        for (const story of vertical) {
          rects[story.id] = normalizeStoryGeometry({ ...story, y });
          y += story.height + gap;
        }
      } else {
        for (const story of selectedStories) {
          rects[story.id] = normalizeStoryGeometry({
            ...story,
            width: distribution === "equal-width" || distribution === "match-largest"
              ? largestWidth
              : distribution === "match-smallest"
                ? smallestWidth
                : story.width,
            height: distribution === "equal-height" || distribution === "match-largest"
              ? legalLargestHeight
              : distribution === "match-smallest"
                ? smallestHeight
                : story.height,
          });
        }
      }

      return commitMultiStoryGeometry({ state, operation: distribution.includes("spacing") ? "move-story" : "resize-story", rects });
    }),

  undoMultiSelectionOperation: () =>
    set((state) => {
      const transaction = multiSelectionSessionManager.undo();

      if (!transaction) {
        return { placementWarning: "Nothing to undo" };
      }

      const nextStories = state.stories.map((story) => ({
        ...story,
        ...(transaction.beforeGeometry[story.id] ?? {}),
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  redoMultiSelectionOperation: () =>
    set((state) => {
      const transaction = multiSelectionSessionManager.redo();

      if (!transaction) {
        return { placementWarning: "Nothing to redo" };
      }

      const nextStories = state.stories.map((story) => ({
        ...story,
        ...(transaction.afterGeometry[story.id] ?? {}),
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  importAssets: (assets) =>
    set((state) => ({
      document: importDocumentAssets(state.document, assets),
      placementWarning: assets.length > 0 ? `${assets.length} asset${assets.length === 1 ? "" : "s"} imported` : null,
    })),

  placeAssetInSelectedFrame: (assetId) =>
    set((state) => {
      if (!state.selectedFrameId) {
        return {
          placementWarning: "Select an image or story frame before placing an asset",
        };
      }

      const document = placeAssetInFrame({
        document: state.document,
        assetId,
        frameId: state.selectedFrameId,
      });

      return {
        document,
        placementWarning: "Asset linked to selected frame",
      };
    }),

  replaceStoryImage: (storyId, descriptor) =>
    set((state) => {
      const frameId = findFrameIdForStory(state.document, state.activePageId, storyId);

      if (!frameId) {
        return { placementWarning: "No image frame found for this story" };
      }

      const asset = createAssetRecord(descriptor);
      const documentWithAsset = {
        ...state.document,
        assets: { ...state.document.assets, [asset.id]: asset },
      };
      const document = placeAssetInFrame({
        document: documentWithAsset,
        assetId: asset.id,
        frameId,
      });

      const current = state.stories.find(story => story.id === storyId);
      if (current && isReferenceTemplate(current.compositionSettings.editorialTemplateId)) {
        const stories = updateStory(state.stories, storyId, story => ({ ...markStoryDirty(story, { imageDirty: true, compositionDirty: true, renderDirty: true }), imageEnabled: true,
          articleData: recordReferenceEdit(story, "image", "imageEnabled", true), sourceWidth: asset.width ?? story.sourceWidth, sourceHeight: asset.height ?? story.sourceHeight }));
        return { ...withSyncedDocument(document, stories), placementWarning: "Image replaced" };
      }
      return {
        document,
        placementWarning: "Image replaced",
      };
    }),

  deleteAsset: (assetId) =>
    set((state) => ({
      document: deleteDocumentAsset(state.document, assetId),
      placementWarning: "Asset deleted and usages cleared",
    })),

  relinkAsset: (assetId, source) =>
    set((state) => ({
      document: relinkDocumentAsset(state.document, assetId, source),
      placementWarning: "Asset relinked",
    })),

  setAssetStatus: (assetId, status) =>
    set((state) => ({
      document: setAssetLinkStatus(state.document, assetId, status),
      placementWarning: status === "ok" ? null : `Asset marked ${status}`,
    })),

  createAdvertisementBooking: (input) =>
    set((state) => ({
      document: addAdvertisement(state.document, input),
      placementWarning: "Advertisement booking created",
    })),

  updateAdvertisementLifecycle: (adId, status) =>
    set((state) => ({
      document: updateAdvertisementStatus(state.document, adId, status),
      placementWarning: `Advertisement marked ${status}`,
    })),

  createAdvertisementFrame: (adId = null) =>
    set((state) => {
      const document = createAdvertisementFrame({
        document: state.document,
        pageId: state.activePageId,
        adId,
        bounds: {
          x: CONTENT_BOUNDS.x,
          y: CONTENT_BOUNDS.y + CONTENT_BOUNDS.height - 180,
          width: Math.min(300, CONTENT_BOUNDS.width),
          height: 160,
        },
      });
      const activePage = document.pages.find((page) => page.id === state.activePageId);
      const frameId = activePage?.frameIds.at(-1) ?? null;

      return {
        document,
        selectedFrameId: frameId,
        selectedFrameIds: frameId ? [frameId] : [],
        placementWarning: "Advertisement frame created",
      };
    }),

  autoPlaceAdvertisements: () =>
    set((state) => ({
      document: autoPlaceAdvertisements(state.document),
      placementWarning: "Reserved advertisements auto-placed into matching ad frames",
    })),

  placeAdvertisementInSelectedFrame: (adId) =>
    set((state) => {
      if (!state.selectedFrameId) {
        return {
          placementWarning: "Select an advertisement frame first",
        };
      }

      return {
        document: placeAdvertisementInFrame(state.document, adId, state.selectedFrameId),
        placementWarning: "Advertisement placed in selected frame",
      };
    }),

  replaceAdvertisementArtwork: (adId, assetId) =>
    set((state) => ({
      document: replaceAdvertisementArtwork(state.document, adId, assetId),
      placementWarning: assetId ? "Advertisement artwork replaced" : "Advertisement artwork cleared",
    })),

  createDocumentStyle: (input) =>
    set((state) => ({
      document: createStyle(state.document, input),
      placementWarning: `${input.kind} style created`,
    })),

  duplicateDocumentStyle: (styleId) =>
    set((state) => ({
      document: duplicateStyle(state.document, styleId),
      placementWarning: "Style duplicated",
    })),

  renameDocumentStyle: (styleId, name) =>
    set((state) => ({
      document: renameStyle(state.document, styleId, name),
      placementWarning: "Style renamed",
    })),

  updateDocumentStyle: (styleId, patch) =>
    set((state) => ({
      document: updateStyle(state.document, styleId, patch),
      placementWarning: "Style updated",
    })),

  deleteDocumentStyle: (styleId) =>
    set((state) => ({
      document: deleteStyle(state.document, styleId),
      placementWarning: "Style deleted",
    })),

  applyDocumentStyle: (targetId, styleId) =>
    set((state) => {
      const result = applyStyle(state.document, targetId, styleId);

      return {
        document: result.document,
        placementWarning: `Style applied to ${targetId}`,
      };
    }),

  markDocumentStyleOverride: (targetId) =>
    set((state) => ({
      document: markStyleOverride(state.document, targetId),
      placementWarning: "Style override marked",
    })),

  clearDocumentStyleOverrides: (targetId) =>
    set((state) => ({
      document: clearStyleOverrides(state.document, targetId),
      placementWarning: "Style overrides cleared",
    })),

  importDocumentStyles: (source, format) =>
    set((state) => ({
      document: importStyles(state.document, source, format),
      placementWarning: "Styles imported",
    })),

  exportDocumentStyles: (format) => exportStyles(get().document, format),

  updateSelectedStoryArticleData: (key, value) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      const semanticPatch=selectedStory?nativeTextOverride(selectedStory,key,value):{};
      if (!selectedStory || valuesEqual(selectedStory.articleData[key], value)&&!semanticPatch.compositionSettings) {
        return state;
      }

      const nextStories = updateStory(state.stories, state.selectedStoryId, (story) => {
        const nextArticleData = {
          ...recordReferenceEdit(story, "data", String(key), value),
          [key]: value,
        };

        if (key === "body") {
          nextArticleData.bodyParagraphs = normalizeParagraphTypography({
            content: value as ArticleData["body"],
            existing: story.articleData.bodyParagraphs,
          });
          if (nextArticleData.referenceEdits) nextArticleData.referenceEdits = { ...nextArticleData.referenceEdits, bodyParagraphs: structuredClone(nextArticleData.bodyParagraphs) };
        }

        return {
          ...markStoryDirty(story, getArticleDataChangeDirtyFlags(key, story.articleData[key], value)),
          ...semanticPatch,
          articleData: nextArticleData,
        };
      });

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  applySwadeshPage4Horoscope: (expectedCopy, payload) => set((state) => {
    const railStory = state.stories.find(story => story.compositionSettings.editorialTemplateId === SWADESH_PAGE4_ID && story.templateStoryNumber === 7);
    const copy = railStory?.articleData.swadeshPage4;
    if (!railStory || !copy?.rail || JSON.stringify(copy) !== expectedCopy) return state;
    const rail = applyPage4DailyHoroscope(copy.rail, payload);
    const next = state.stories.map(story => story.id === railStory.id ? { ...markStoryDirty(story, { textDirty: true, compositionDirty: true, renderDirty: true }), articleData: { ...story.articleData, swadeshPage4: { ...copy, rail } } } : story);
    return withSyncedDocument(state.document, next, state.activePageId);
  }),

  updateSelectedStoryPriority: (priority) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      if (!selectedStory) {
        return state;
      }

      const storiesWithPriority = updateStory(state.stories, selectedStory.id, (story) => ({
        ...markStoryDirty(story, {
          styleDirty: true,
          typographyDirty: true,
          compositionDirty: true,
          renderDirty: true,
        }),
        priority,
        ...getDefaultStoryTypographySettings(priority),
      }));
      const rebalanced = rebalanceStorySpans({
        selectedStoryId: selectedStory.id,
        stories: storiesWithPriority,
        requestedColumnSpan: getDefaultStoryColumnSpan(priority),
        bounds: STORY_SPAN_BOUNDS,
      });

      if (!rebalanced.success) {
        return {
          ...withSyncedDocument(state.document, storiesWithPriority),
          placementWarning: rebalanced.message,
        };
      }

      const nextStories = markRebalancedStoriesDirty(storiesWithPriority, rebalanced.stories);

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  renameStory: (storyId, name) =>
    set((state) => {
      const nextStories = updateStory(state.stories, storyId, (story) => ({
        ...markStoryDirty(story, {
          renderDirty: true,
        }),
        name: name.trim() || undefined,
        status: story.locked ? "locked" : "edited",
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  duplicateStory: (storyId) =>
    set((state) => {
      const source = state.stories.find((story) => story.id === storyId);

      if (!source) {
        return state;
      }

      const nextId = `story-${state.stories.length + 1}-${Date.now().toString(36)}`;
      const placement = findStoryPlacement({
        stories: state.stories,
        preferredSize: {
          width: source.width,
          height: source.height,
        },
        pageWidth: PAGE_BOUNDS.width,
        pageHeight: PAGE_BOUNDS.height,
        contentX: CONTENT_BOUNDS.x,
        contentY: CONTENT_BOUNDS.y,
        contentWidth: CONTENT_BOUNDS.width,
        contentHeight: CONTENT_BOUNDS.height,
      });
      const fallbackPosition = clampStoryPosition(
        {
          x: source.x + 24,
          y: source.y + 24,
        },
        {
          width: source.width,
          height: source.height,
        },
      );
      const sourceName = source.name ?? (richTextToPlainText(source.articleData.headline) || source.id);
      const nextStory: StoryFrame = {
        ...source,
        id: nextId,
        name: `${sourceName} Copy`,
        x: placement.storyFrame?.x ?? fallbackPosition.x,
        y: placement.storyFrame?.y ?? fallbackPosition.y,
        width: placement.storyFrame?.width ?? source.width,
        height: placement.storyFrame?.height ?? source.height,
        articleData: cloneArticleData(source.articleData),
        compositionSettings: {
          ...source.compositionSettings,
        },
        tags: [...(source.tags ?? [])],
        locked: false,
        hidden: false,
        status: "draft",
        dirtyFlags: mergeDirtyFlags(createCleanDirtyFlags(), {
          geometryDirty: true,
          compositionDirty: true,
          renderDirty: true,
        }),
      };
      const nextStories = [...state.stories, nextStory];

      return {
        ...withSyncedDocument(state.document, nextStories),
        selectedStoryId: nextStory.id,
        placementWarning: placement.storyFrame ? null : "Duplicated story placed at next logical position",
      };
    }),

  deleteStory: (storyId) =>
    set((state) => {
      if (state.stories.length <= 1) {
        return {
          placementWarning: "At least one story is required",
        };
      }

      const storyIndex = state.stories.findIndex((story) => story.id === storyId);
      const story = state.stories[storyIndex];

      if (!story) {
        return state;
      }

      if (state.smartLayout.enabled) {
        if (story.locked) {
          logSmartDelete("begin-skipped", {
            deletedStoryId: storyId,
            reason: "locked story",
          });

          return {
            placementWarning: "Locked story cannot be deleted",
          };
        }

        liveResizeController.beginDelete({
          pageId: state.activePageId,
          pageBounds: PAGE_RECT,
          contentBounds: CONTENT_BOUNDS,
          columns: createLayoutColumns(),
          frames: createLayoutFrameSnapshots(state.stories, state.activePageId),
          sourceFrameId: storyId,
          baselineGridSize: story.compositionSettings.baselineGridSize,
          commitContext: {
            stories: state.stories,
            document: state.document,
            pageId: state.activePageId,
          },
        });
        const result = liveResizeController.updateDelete({ force: true });

        logSmartDelete("preview", {
          deletedStoryId: storyId,
          affectedClusterId: result?.preview.solution.warnings.find((warning) => warning.includes("Delete cluster")) ?? null,
          affectedStories: result?.preview.frames.filter((frame) => frame.changed).map((frame) => frame.frameId) ?? [],
          whitespaceRemoved: Math.max(0, -(result?.preview.solution.metrics.totalChangedArea ?? 0)),
          compositionIterations: result?.preview.sequence ?? 0,
          commitTime: 0,
          violations: result?.preview.constraintViolations ?? [],
        });

        return {
          liveResizePreviewDrawCommands: result?.drawCommands ?? [],
          placementWarning: result?.preview.status === "ready"
            ? "Smart delete preview ready. Confirm delete to commit."
            : result?.preview.constraintViolations[0] ?? "Smart delete could not repair the page",
        };
      }

      const nextStories = state.stories.filter((story) => story.id !== storyId);
      const nextSelectedStoryId =
        state.selectedStoryId === storyId
          ? nextStories[Math.min(storyIndex, nextStories.length - 1)]?.id ?? null
          : state.selectedStoryId;

      return {
        ...withSyncedDocument(state.document, nextStories),
        selectedStoryId: nextSelectedStoryId,
        placementWarning: null,
      };
    }),

  confirmSmartDelete: () => {
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    const result = liveResizeController.endDelete();
    const elapsedMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;

    logSmartDelete("commit", {
      deletedStoryId: result.preview?.sourceFrameId ?? null,
      affectedClusterId: result.preview?.solution.warnings.find((warning) => warning.includes("Delete cluster")) ?? null,
      affectedStories: result.commit?.updatedStoryIds ?? [],
      whitespaceRemoved: Math.max(0, -(result.preview?.solution.metrics.totalChangedArea ?? 0)),
      compositionIterations: result.session?.iterationCount ?? result.preview?.sequence ?? 0,
      commitTime: elapsedMs,
      committed: result.committed,
      errors: result.commit?.errors ?? [],
    });

    if (result.committed && result.commit) {
      set((state) => ({
        stories: result.commit!.stories,
        document: result.commit!.document,
        selectedStoryId: result.commit!.stories[0]?.id ?? null,
        liveResizePreviewDrawCommands: [],
        placementWarning: result.commit!.warnings[0] ?? null,
      }));
      return;
    }

    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: result.commit?.errors[0] ?? result.preview?.constraintViolations[0] ?? "Smart delete rolled back",
    });
  },

  cancelSmartDelete: () => {
    const result = liveResizeController.cancelDelete();

    logSmartDelete("cancel", {
      deletedStoryId: result.preview?.sourceFrameId ?? null,
      affectedStories: result.preview?.frames.filter((frame) => frame.changed).map((frame) => frame.frameId) ?? [],
      whitespaceRemoved: 0,
      compositionIterations: result.session?.iterationCount ?? 0,
      commitTime: 0,
    });
    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: null,
    });
  },

  reorderStory: (storyId, direction) =>
    set((state) => {
      const storyIndex = state.stories.findIndex((story) => story.id === storyId);

      if (storyIndex < 0) {
        return state;
      }

      const targetIndex = direction === "up" ? storyIndex - 1 : storyIndex + 1;

      if (targetIndex < 0 || targetIndex >= state.stories.length) {
        return state;
      }

      const nextStories = [...state.stories];
      const [story] = nextStories.splice(storyIndex, 1);
      nextStories.splice(targetIndex, 0, story);

      return {
        ...withSyncedDocument(state.document, nextStories),
        selectedStoryId: storyId,
      };
    }),

  setStoryLocked: (storyId, locked) =>
    set((state) => {
      const nextStories = updateStory(state.stories, storyId, (story) => ({
        ...markStoryDirty(story, {
          renderDirty: true,
        }),
        locked,
        status: locked ? "locked" : "edited",
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  setStoryHidden: (storyId, hidden) =>
    set((state) => {
      const nextStories = updateStory(state.stories, storyId, (story) => ({
        ...markStoryDirty(story, {
          renderDirty: true,
        }),
        hidden,
        status: hidden ? "edited" : story.status,
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  updateStoryPriority: (storyId, priority) =>
    set((state) => {
      const nextStories = updateStory(state.stories, storyId, (story) => ({
        ...markStoryDirty(story, {
          styleDirty: true,
          typographyDirty: true,
          compositionDirty: true,
          renderDirty: true,
        }),
        priority,
        role: getRoleFromPriority(priority),
        status: story.locked ? "locked" : "edited",
        ...getDefaultStoryTypographySettings(priority),
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
        selectedStoryId: storyId,
      };
    }),

  updateSelectedStoryColumnSpan: (columnSpan) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      if (!selectedStory) {
        return state;
      }

      const rebalanced = rebalanceStorySpans({
        selectedStoryId: selectedStory.id,
        stories: state.stories,
        requestedColumnSpan: columnSpan,
        bounds: STORY_SPAN_BOUNDS,
      });

      if (!rebalanced.success) {
        return {
          placementWarning: rebalanced.message,
        };
      }

      const nextStories = markRebalancedStoriesDirty(state.stories, rebalanced.stories);

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  updateSelectedStoryImageSettings: (key, value) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      if (!selectedStory || valuesEqual(selectedStory[key as keyof typeof selectedStory], value)) {
        return state;
      }

      const nextStories = updateStory(state.stories, state.selectedStoryId, (story) => ({
          ...markStoryDirty(story, {
            imageDirty: true,
            compositionDirty: true,
            renderDirty: true,
          }),
          articleData: recordReferenceEdit(story, "image", String(key), value),
          [key]: value,
        }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  updateStoryImageCrop: (storyId, crop) =>
    set((state) => {
      const story = state.stories.find((item) => item.id === storyId);
      if (!story) {
        return state;
      }
      const nextCrop = { ...(story.imageCrop ?? defaultImageCropSettings), ...crop };
      if (valuesEqual(story.imageCrop, nextCrop)) {
        return state;
      }
      // Paint-only change: the incremental composer re-skins the cached layout
      // for imageCrop instead of recomposing, so this is not compositionDirty.
      const nextStories = updateStory(state.stories, storyId, (item) => ({
        ...markStoryDirty(item, {
          imageDirty: true,
          renderDirty: true,
        }),
        articleData: recordReferenceEdit(item, "image", "imageCrop", nextCrop),
        imageCrop: nextCrop,
      }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  updateSelectedStoryTypographySettings: (key, value) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      const sizeKind = key === "headlineFontSize" ? "headline" : key === "subheadlineFontSize" ? "subheadline" : key === "bodyFontSize" ? "body" : null;
      if (sizeKind && (typeof value !== "number" || !Number.isFinite(value) || value < 1 || value > 200)) return state;
      if (!selectedStory || (valuesEqual(selectedStory[key], value) && (!sizeKind || selectedStory.fontSizeOverrides?.[sizeKind] === value))) {
        return state;
      }

      const nextStories = updateStory(state.stories, state.selectedStoryId, (story) => {
        const nextStory = {
          ...markStoryDirty(story, {
            typographyDirty: true,
            compositionDirty: true,
            renderDirty: true,
          }),
          articleData: recordReferenceEdit(story, "type", String(key), value),
          ...(sizeKind ? { fontSizeOverrides: { ...story.fontSizeOverrides, [sizeKind]: value as number } } : {}),
          [key]: value,
        };

        if (key in typographyFontSizeToLineHeightKey) {
          const lineHeightKey =
            typographyFontSizeToLineHeightKey[key as keyof typeof typographyFontSizeToLineHeightKey];
          const modeKey = typographyLineHeightToModeKey[lineHeightKey];
          const leadingValueKey =
            typographyFontSizeToLeadingValueKey[key as keyof typeof typographyFontSizeToLeadingValueKey];
          const fontSize = Number(value);
          const mode = story[modeKey] ?? "auto";
          const leadingValue =
            mode === "auto" ? fontSize : Number(story[leadingValueKey] ?? fontSize * story[lineHeightKey]);

          return {
            ...nextStory,
            [leadingValueKey]: mode === "auto" ? fontSize : leadingValue,
            [lineHeightKey]: resolveLeadingMultiplier({
              fontSize,
              mode,
              value: leadingValue,
            }),
          };
        }

        if (key in typographyLineHeightToModeKey) {
          const modeKey = typographyLineHeightToModeKey[key as keyof typeof typographyLineHeightToModeKey];
          const leadingValueKey = typographyModeToLeadingValueKey[modeKey];
          const fontSizeKey = typographyModeToFontSizeKey[modeKey];
          const nextMode = "exactly";
          const fontSize = Number(story[fontSizeKey]);
          const leadingValue = fontSize * Number(value);

          return {
            ...nextStory,
            [modeKey]: nextMode,
            [leadingValueKey]: leadingValue,
          };
        }

        if (key in typographyModeToLineHeightKey) {
          const lineHeightKey = typographyModeToLineHeightKey[key as keyof typeof typographyModeToLineHeightKey];
          const fontSizeKey = typographyModeToFontSizeKey[key as keyof typeof typographyModeToFontSizeKey];
          const leadingValueKey = typographyModeToLeadingValueKey[key as keyof typeof typographyModeToLeadingValueKey];
          const fontSize = Number(story[fontSizeKey]);
          const loadedMode = value as string;
          const nextMode =
            loadedMode === "manual"
              ? "exactly"
              : (value as StoryTypographySettings["headlineLineHeightMode"]);
          const fallbackValue =
            nextMode === "percentage"
              ? Math.round(Number(story[lineHeightKey]) * 100)
              : fontSize * Number(story[lineHeightKey]);
          const leadingValue = nextMode === "auto" ? fontSize : Number(story[leadingValueKey] ?? fallbackValue);

          return {
            ...nextStory,
            [key]: nextMode,
            [leadingValueKey]: nextMode === "auto" ? fontSize : leadingValue,
            [lineHeightKey]: resolveLeadingMultiplier({
              fontSize,
              mode: nextMode,
              value: leadingValue,
            }),
          };
        }

        if (key in typographyLeadingValueToLineHeightKey) {
          const lineHeightKey =
            typographyLeadingValueToLineHeightKey[key as keyof typeof typographyLeadingValueToLineHeightKey];
          const modeKey = typographyLeadingValueToModeKey[key as keyof typeof typographyLeadingValueToModeKey];
          const fontSizeKey =
            typographyLeadingValueToFontSizeKey[key as keyof typeof typographyLeadingValueToFontSizeKey];
          const mode = story[modeKey] ?? "exactly";

          return {
            ...nextStory,
            [modeKey]: mode === "auto" ? "exactly" : mode,
            [lineHeightKey]: resolveLeadingMultiplier({
              fontSize: Number(story[fontSizeKey]),
              mode: mode === "auto" ? "exactly" : mode,
              value: Number(value),
            }),
          };
        }

        return nextStory;
      });

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  resetSelectedStoryTypographyToPriorityDefaults: () =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      if (!selectedStory) {
        return state;
      }
      
      const defaultTypography = getDefaultStoryTypographySettings(selectedStory.priority);

      if (
        valuesEqual(
          {
            headlineFontFamily: selectedStory.headlineFontFamily,
            fontSizeOverrides: selectedStory.fontSizeOverrides,
            headlineFontSize: selectedStory.headlineFontSize,
            subheadlineFontSize: selectedStory.subheadlineFontSize,
            bodyFontSize: selectedStory.bodyFontSize,
            headlineLineHeight: selectedStory.headlineLineHeight,
            subheadlineLineHeight: selectedStory.subheadlineLineHeight,
            bodyLineHeight: selectedStory.bodyLineHeight,
            headlineLineHeightMode: selectedStory.headlineLineHeightMode,
            subheadlineLineHeightMode: selectedStory.subheadlineLineHeightMode,
            bodyLineHeightMode: selectedStory.bodyLineHeightMode,
            headlineLeadingValue: selectedStory.headlineLeadingValue,
            subheadlineLeadingValue: selectedStory.subheadlineLeadingValue,
            bodyLeadingValue: selectedStory.bodyLeadingValue,
            headlineWeight: selectedStory.headlineWeight,
            subheadlineWeight: selectedStory.subheadlineWeight,
            autoFitHeadline: selectedStory.autoFitHeadline,
            autoBalanceHeadline: selectedStory.autoBalanceHeadline,
            enableHyphenation: selectedStory.enableHyphenation,
            forceFullWidthHeadlines: selectedStory.forceFullWidthHeadlines,
            headlineLayoutMode: selectedStory.headlineLayoutMode,
          },
          defaultTypography,
        )
      ) {
        return state;
      }

      const nextStories = updateStory(state.stories, state.selectedStoryId, (story) => {
        const edits = story.articleData.referenceEdits;
        const fields = edits?.fields.filter(field => !field.startsWith("type.")) ?? [];
        const hasContentEdits = edits && (fields.length > 0 || Object.entries(edits).some(
          ([name, entry]) => !["version", "fields", "baseline"].includes(name) && entry !== undefined,
        ));
        return {
          ...markStoryDirty(story, {
            typographyDirty: true,
            compositionDirty: true,
            renderDirty: true,
          }),
          ...getDefaultStoryTypographySettings(story.priority),
          // Reference templates have their own measured defaults, captured
          // before the first edit. Restore those without touching content edits.
          ...(edits?.baseline?.type ?? (edits?.baseline ? {
            headlineFontSize: edits.baseline.headlineFontSize,
            subheadlineFontSize: edits.baseline.subheadlineFontSize,
            bodyFontSize: edits.baseline.bodyFontSize,
          } : {})),
          headlineFontFamily: undefined,
          fontSizeOverrides: undefined,
          articleData: edits ? { ...story.articleData,
            referenceEdits: hasContentEdits ? { ...edits, fields } : undefined,
          } : story.articleData,
        };
      });

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  setPageType: (pageType) =>
    set((state) => ({
      pageType,
      document: updatePageProperties(state.document, state.activePageId, { pageType }),
    })),

  applyHeaderSetDraft: (draft) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId || !headerSystem.headerSets[activeHeaderSetId]) {
        return state;
      }

      const nextDocument = {
          ...state.document,
          headerSystem: {
            ...headerSystem,
            publicationProfiles: {
              ...headerSystem.publicationProfiles,
              [draft.profileId]: draft.profile,
            },
            headerSets: {
              ...headerSystem.headerSets,
              [activeHeaderSetId]: {
                ...headerSystem.headerSets[activeHeaderSetId],
                front: frontHeaderLayouts[draft.frontLayout],
                inside: insideHeaderLayouts[draft.insideLayout],
                updatedAt: new Date().toISOString(),
              },
            },
          },
          metadata: {
            ...state.document.metadata,
            newspaperName: draft.profile.publicationName,
            edition: draft.profile.editionName,
            date: draft.profile.date,
            language: draft.profile.language,
          },
        };

      return commitHeaderDocumentChange("Header Set applied", state.document, nextDocument);
    }),

  updatePublicationProfile: (profileId, patch) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const profile = headerSystem.publicationProfiles[profileId];

      if (!profile) {
        return state;
      }

      const nextDocument = {
          ...state.document,
          headerSystem: {
            ...headerSystem,
            publicationProfiles: {
              ...headerSystem.publicationProfiles,
              [profileId]: {
                ...profile,
                ...patch,
              },
            },
          },
          metadata: {
            ...state.document.metadata,
            newspaperName: patch.publicationName ?? state.document.metadata.newspaperName,
            edition: patch.editionName ?? state.document.metadata.edition,
            date: patch.date ?? state.document.metadata.date,
            language: patch.language ?? state.document.metadata.language,
          },
        };

      return commitHeaderDocumentChange("Publication profile updated", state.document, nextDocument);
    }),

  setHeaderBannerImage: (kind, url, maskColors) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
          ...state.document,
          headerSystem: {
            ...headerSystem,
            headerSets: {
              ...headerSystem.headerSets,
              [activeHeaderSetId]: {
                ...headerSet,
                [kind]: {
                  ...headerSet[kind],
                  headerImageUrl: url,
                  maskColors: maskColors ?? headerSet[kind].maskColors,
                },
                updatedAt: new Date().toISOString(),
              },
            },
          },
        };

      return commitHeaderDocumentChange(
        kind === "front" ? "Front header image updated" : "Inside header image updated",
        state.document,
        nextDocument,
      );
    }),

  setInsideHeaderHeight: (height) =>
    set((state) => {
      if (!Number.isFinite(height) || height <= 0) {
        return state;
      }

      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];
      if (Math.abs(headerSet.inside.height - height) < 0.01) {
        return state;
      }

      const nextDocument = {
        ...state.document,
        headerSystem: {
          ...headerSystem,
          headerSets: {
            ...headerSystem.headerSets,
            [activeHeaderSetId]: {
              ...headerSet,
              inside: {
                ...headerSet.inside,
                height,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        },
      };

      return commitHeaderDocumentChange("Inside header height updated", state.document, nextDocument);
    }),

  // Seeds the inside header's accent colour from the publisher's one-time
  // theme_color setting (see PortalLaunchBootstrap.tsx) -- a starting point
  // only, same as setHeaderBannerImage above. Fully editable afterward
  // through HeaderManagerPanel's own accent colour picker.
  setHeaderAccentColor: (color) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
        ...state.document,
        headerSystem: {
          ...headerSystem,
          headerSets: {
            ...headerSystem.headerSets,
            [activeHeaderSetId]: {
              ...headerSet,
              inside: {
                ...headerSet.inside,
                accentColor: color,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        },
      };

      return commitHeaderDocumentChange("Header accent colour updated", state.document, nextDocument);
    }),

  // Publisher-picked replacement for the front masthead's own promo teaser
  // photo (Akhand Doot's live SVG template only) -- overrides the "first
  // front-page story with both an image and a headline" auto-pick in both
  // the live preview (EditorCanvas.tsx's frontHeaderTeaser) and PDF export
  // (HeaderPrintModel.ts's resolveFrontHeaderTeaser).
  setFrontTeaserImageOverride: (url) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
        ...state.document,
        headerSystem: {
          ...headerSystem,
          headerSets: {
            ...headerSystem.headerSets,
            [activeHeaderSetId]: {
              ...headerSet,
              front: {
                ...headerSet.front,
                teaserImageOverrideUrl: url,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        },
      };

      return commitHeaderDocumentChange("Front teaser image replaced", state.document, nextDocument);
    }),

  // Persists the live-fetched "fresh news" teaser (see the async fetch in
  // EditorCanvas.tsx around `frontTeaserFetchedArticle`) into the document
  // itself, so `resolveFrontHeaderTeaser`'s PDF-export pass can read the
  // exact same headline+image the live preview is already showing instead
  // of falling back to picking a different story from this page's own
  // frames. Silent no-op if there's no active header set yet, same as
  // setFrontTeaserImageOverride above.
  setFrontTeaserAutoPick: (headline, imageUrl) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
        ...state.document,
        headerSystem: {
          ...headerSystem,
          headerSets: {
            ...headerSystem.headerSets,
            [activeHeaderSetId]: {
              ...headerSet,
              front: {
                ...headerSet.front,
                autoTeaserHeadline: headline,
                autoTeaserImageUrl: imageUrl,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        },
      };

      return commitHeaderDocumentChange("Front teaser auto-pick saved", state.document, nextDocument);
    }),

  setAbsoluteFrontTeaserSlots: (slots) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
        ...state.document,
        headerSystem: {
          ...headerSystem,
          headerSets: {
            ...headerSystem.headerSets,
            [activeHeaderSetId]: {
              ...headerSet,
              front: {
                ...headerSet.front,
                absoluteTeaserSlots: slots,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        },
      };

      return commitHeaderDocumentChange("Absolute front teasers saved", state.document, nextDocument);
    }),

  setFrontHeaderLayout: (layout) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
          ...state.document,
          headerSystem: {
            ...headerSystem,
            headerSets: {
              ...headerSystem.headerSets,
              [activeHeaderSetId]: {
                ...headerSet,
                front: frontHeaderLayouts[layout],
                updatedAt: new Date().toISOString(),
              },
            },
          },
        };

      return commitHeaderDocumentChange("Front header layout changed", state.document, nextDocument);
    }),

  setInsideHeaderLayout: (layout) =>
    set((state) => {
      const headerSystem = normalizeHeaderSystemState(state.document.headerSystem, state.document.metadata, {
        enableDefaultHeader: true,
      });
      const activeHeaderSetId = headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const headerSet = headerSystem.headerSets[activeHeaderSetId];

      const nextDocument = {
          ...state.document,
          headerSystem: {
            ...headerSystem,
            headerSets: {
              ...headerSystem.headerSets,
              [activeHeaderSetId]: {
                ...headerSet,
                inside: insideHeaderLayouts[layout],
                updatedAt: new Date().toISOString(),
              },
            },
          },
        };

      return commitHeaderDocumentChange("Inside header layout changed", state.document, nextDocument);
    }),

  saveActiveHeaderSetAs: (name) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: saveHeaderSetAs(state.document.headerSystem, name),
      };

      return commitHeaderDocumentChange("Header Set saved as", state.document, nextDocument);
    }),

  duplicateActiveHeaderSet: () =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: duplicateActiveHeaderSet(state.document.headerSystem),
      };

      return commitHeaderDocumentChange("Header Set duplicated", state.document, nextDocument);
    }),

  renameActiveHeaderSet: (name) =>
    set((state) => {
      const activeHeaderSetId = state.document.headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const nextDocument = {
          ...state.document,
          headerSystem: renameHeaderSet(state.document.headerSystem, activeHeaderSetId, name),
        };

      return commitHeaderDocumentChange("Header Set renamed", state.document, nextDocument);
    }),

  deleteActiveHeaderSet: () =>
    set((state) => {
      const activeHeaderSetId = state.document.headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const nextDocument = {
          ...state.document,
          headerSystem: deleteHeaderSet(state.document.headerSystem, activeHeaderSetId),
        };

      return commitHeaderDocumentChange("Header Set deleted", state.document, nextDocument);
    }),

  activateHeaderSet: (headerSetId) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: activateHeaderSet(state.document.headerSystem, headerSetId),
      };

      return commitHeaderDocumentChange("Header Set activated", state.document, nextDocument);
    }),

  setActiveHeaderSetAsDefault: () =>
    set((state) => {
      const activeHeaderSetId = state.document.headerSystem.activeHeaderSetId;

      if (!activeHeaderSetId) {
        return state;
      }

      const nextDocument = {
          ...state.document,
          headerSystem: setDefaultHeaderSet(state.document.headerSystem, activeHeaderSetId),
        };

      return commitHeaderDocumentChange("Default Header Set changed", state.document, nextDocument);
    }),

  exportActiveHeaderSet: () => exportActiveHeaderSetJson(get().document.headerSystem),

  importHeaderSet: (payload) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: importHeaderSetJson(state.document.headerSystem, payload),
      };

      return commitHeaderDocumentChange("Header Set imported", state.document, nextDocument);
    }),

  importHeaderLogoAsset: (profileId, role, descriptor) =>
    set((state) => {
      const documentWithAsset = importDocumentAssets(state.document, [{
        ...descriptor,
        tags: [...new Set([...(descriptor.tags ?? []), "header", "logo"])],
      }]);
      const headerSystem = normalizeHeaderSystemState(documentWithAsset.headerSystem, documentWithAsset.metadata, {
        enableDefaultHeader: true,
      });
      const profile = headerSystem.publicationProfiles[profileId];

      if (!profile) {
        return commitHeaderDocumentChange("Header logo imported", state.document, documentWithAsset);
      }

      const nextDocument = {
          ...documentWithAsset,
          headerSystem: {
            ...headerSystem,
            publicationProfiles: {
              ...headerSystem.publicationProfiles,
              [profileId]: {
                ...profile,
                logoAssetId: role === "color" ? descriptor.id ?? profile.logoAssetId : profile.logoAssetId,
                monochromeLogoAssetId: role === "monochrome" ? descriptor.id ?? profile.monochromeLogoAssetId : profile.monochromeLogoAssetId,
              },
            },
          },
        };

      return commitHeaderDocumentChange("Header logo imported", state.document, nextDocument);
    }),

  setActiveHeaderLocked: (locked) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: setActiveHeaderLocked(state.document.headerSystem, locked),
      };

      return commitHeaderDocumentChange(locked ? "Header locked" : "Header unlocked", state.document, nextDocument);
    }),

  setActiveHeaderHidden: (hidden) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: setActiveHeaderHidden(state.document.headerSystem, hidden),
      };

      return commitHeaderDocumentChange(hidden ? "Header hidden" : "Header shown", state.document, nextDocument);
    }),

  resetActiveHeaderLayouts: () =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: resetActiveHeaderLayouts(state.document.headerSystem, "classic-centered", "classic-rule-folio"),
      };

      return commitHeaderDocumentChange("Header layouts reset", state.document, nextDocument);
    }),

  setActiveHeaderSectionOverride: (input) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: setSectionInsideHeaderOverride(
          state.document.headerSystem,
          input.sectionName,
          input,
        ),
      };

      return commitHeaderDocumentChange("Section header override applied", state.document, nextDocument);
    }),

  removeActiveHeaderSectionOverride: (sectionName) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: removeSectionHeaderOverride(state.document.headerSystem, sectionName),
      };

      return commitHeaderDocumentChange("Section header override removed", state.document, nextDocument);
    }),

  overrideActivePageHeader: (input) =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: setPageInsideHeaderOverride(state.document.headerSystem, state.activePageId, input),
      };

      return commitHeaderDocumentChange("Page header override applied", state.document, nextDocument);
    }),

  returnActivePageToMasterHeader: () =>
    set((state) => {
      const nextDocument = {
        ...state.document,
        headerSystem: removePageHeaderOverride(state.document.headerSystem, state.activePageId),
      };

      return commitHeaderDocumentChange("Page returned to master header", state.document, nextDocument);
    }),

  undoHeaderOperation: () =>
    set(() => {
      const transaction = undoHeaderDocumentTransaction();

      if (!transaction) {
        return {
          placementWarning: "No header operation to undo",
        };
      }

      return {
        document: transaction.before,
        placementWarning: `Undid ${transaction.label}`,
      };
    }),

  redoHeaderOperation: () =>
    set(() => {
      const transaction = redoHeaderDocumentTransaction();

      if (!transaction) {
        return {
          placementWarning: "No header operation to redo",
        };
      }

      return {
        document: transaction.after,
        placementWarning: `Redid ${transaction.label}`,
      };
    }),

  toggleProductionView: () =>
    set((state) => ({
      productionView: !state.productionView,
    })),

  togglePerformanceProfiler: () =>
    set((state) => ({
      performanceProfilerEnabled: !state.performanceProfilerEnabled,
    })),

  updateSelectedStoryCompositionSettings: (key, value) =>
    set((state) => {
      if (!state.selectedStoryId) {
        return state;
      }

      const selectedStory = state.stories.find((story) => story.id === state.selectedStoryId);

      if (!selectedStory || valuesEqual(selectedStory.compositionSettings[key], value)) {
        return state;
      }

      const nextStories = updateStory(state.stories, state.selectedStoryId, (story) => ({
          ...markStoryDirty(story, getCompositionDirtyFlags(key)),
          compositionSettings: {
            ...story.compositionSettings,
            [key]: value,
          },
        }));

      return {
        ...withSyncedDocument(state.document, nextStories),
      };
    }),

  moveStory: (storyId, position) =>
    set((state) => {
      const story = state.stories.find((candidate) => candidate.id === storyId);

      if (!story) {
        return state;
      }

      if (story.locked) {
        return {
          placementWarning: "Locked story cannot be moved",
        };
      }

      const native = isReferenceTemplate(story.compositionSettings.editorialTemplateId);
      if (native && position.x === story.x && position.y === story.y) return state;
      const activeContentBounds = preserveNativeStoryBounds(getActiveContentBounds(state.document, state.activePageId), story);
      const nextPosition = clampStoryPositionToBounds(
        native ? position : snapPoint(position),
        {
          width: story.width,
          height: story.height,
        },
        activeContentBounds,
      );
      const candidate = {
        ...story,
        x: native ? nextPosition.x : snapValue(nextPosition.x),
        y: native ? nextPosition.y : snapValue(nextPosition.y),
      };

      if (storyOverlapsAnother(state.stories, storyId, candidate)) {
        return {
          placementWarning: "Story move would overlap another story",
        };
      }

      const nextStories = updateStory(state.stories, storyId, (currentStory) => ({
          ...markStoryDirty(currentStory, {
            renderDirty: true,
          }),
          x: candidate.x,
          y: candidate.y,
        }));

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  resizeStory: (storyId, articleBox) =>
    set((state) => {
      const story = state.stories.find((candidate) => candidate.id === storyId);

      if (!story) {
        return state;
      }

      if (story.locked) {
        return {
          placementWarning: "Locked story cannot be resized",
        };
      }

      if (isReferenceTemplate(story.compositionSettings.editorialTemplateId) &&
          articleBox.x === story.x && articleBox.y === story.y && articleBox.width === story.width && articleBox.height === story.height) return state;
      const activeContentBounds = preserveNativeStoryBounds(getActiveContentBounds(state.document, state.activePageId), story);
      const nextGeometry = normalizeStoryGeometry({ ...articleBox, compositionSettings: story.compositionSettings }, activeContentBounds);
      const candidate = {
        ...story,
        ...nextGeometry,
      };

      if (state.smartLayout.enabled && !isReferenceTemplate(story.compositionSettings.editorialTemplateId)) {
        const layoutDiff = runLayoutKernelShadowResize({
          pageId: state.activePageId,
          pageBounds: PAGE_RECT,
          contentBounds: activeContentBounds,
          columns: createLayoutColumns(),
          frames: createLayoutFrameSnapshots(state.stories, state.activePageId),
          sourceFrameId: storyId,
          before: {
            x: story.x,
            y: story.y,
            width: story.width,
            height: story.height,
          },
          requested: nextGeometry,
          minSize: referenceMinimumSize(story),
          baselineGridSize: story.compositionSettings.baselineGridSize,
        });
        const commit = commitLayoutSolution({
          stories: state.stories,
          document: state.document,
          pageId: state.activePageId,
          solution: layoutDiff.solution,
        });

        if (commit.committed && commit.updatedStoryIds.length > 0) {
          return {
            stories: commit.stories,
            document: commit.document,
            placementWarning: commit.warnings[0] ?? null,
          };
        }

        if (!commit.committed) {
          return {
            placementWarning: commit.errors[0] ?? "Smart layout resize was rolled back",
          };
        }
      }

      if (storyOverlapsAnother(state.stories, storyId, candidate)) {
        return {
          placementWarning: "Story resize would overlap another story",
        };
      }

      const nextStories = updateStory(state.stories, storyId, (currentStory) => ({
          ...markStoryDirty(currentStory, {
            geometryDirty: true,
            compositionDirty: true,
            renderDirty: true,
          }),
          ...nextGeometry,
          articleData: recordReferenceResize(currentStory),
        }));

      return {
        ...withSyncedDocument(state.document, nextStories),
        placementWarning: null,
      };
    }),

  beginLiveResize: (storyId, articleBox, handle, pointer) => {
    const state = get();

    if (!state.smartLayout.enabled) {
      return;
    }

    const story = state.stories.find((item) => item.id === storyId);

    if (!story) {
      logSmartResize("begin-skipped", {
        storyId,
        reason: "missing story",
      });
      return;
    }

    liveResizeController.beginResize({
      pageId: state.activePageId,
      pageBounds: PAGE_RECT,
      contentBounds: CONTENT_BOUNDS,
      columns: createLayoutColumns(),
      frames: createLayoutFrameSnapshots(state.stories, state.activePageId),
      sourceFrameId: storyId,
      before: {
        x: articleBox.x,
        y: articleBox.y,
        width: articleBox.width,
        height: articleBox.height,
      },
      handle,
      startPointer: pointer,
      minSize: referenceMinimumSize(story),
      baselineGridSize: story.compositionSettings.baselineGridSize,
      commitContext: {
        stories: state.stories,
        document: state.document,
        pageId: state.activePageId,
      },
    });
    logSmartResize("begin", {
      storyId,
      handle,
      before: articleBox,
      pointer,
      frameCount: state.stories.length,
    });
    set({ liveResizePreviewDrawCommands: [] });
  },

  updateLiveResize: (pointer) => {
    const result = liveResizeController.updateResize({
      pointer,
    });

    if (!result) {
      return;
    }

    logSmartResize("preview", () => ({
      sourceFrameId: result.preview.sourceFrameId,
      sequence: result.preview.sequence,
      status: result.preview.status,
      changedFrames: result.preview.frames.filter((frame) => frame.changed).map((frame) => frame.frameId),
      warnings: result.preview.warnings,
      constraintViolations: result.preview.constraintViolations,
    }));
    set({
      liveResizePreviewDrawCommands: result.drawCommands,
      placementWarning: result.preview.constraintViolations[0] ?? null,
    });
  },

  endLiveResize: () => {
    const result = liveResizeController.endResize();

    logSmartResize("end", {
      committed: result.committed,
      discarded: result.discarded,
      updatedStoryIds: result.commit?.updatedStoryIds ?? [],
      errors: result.commit?.errors ?? [],
      warnings: result.commit?.warnings ?? result.preview?.warnings ?? [],
    });

    if (result.committed && result.commit) {
      set({
        stories: result.commit.stories,
        document: result.commit.document,
        liveResizePreviewDrawCommands: [],
        placementWarning: result.commit.warnings[0] ?? null,
      });
      return;
    }

    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: result.commit?.errors[0] ?? result.preview?.constraintViolations[0] ?? null,
    });
  },

  cancelLiveResize: () => {
    const result = liveResizeController.cancelResize();

    logSmartResize("cancel", {
      discarded: result.discarded,
      previewId: result.preview?.id ?? null,
    });
    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: null,
    });
  },

  beginLiveMove: (storyId, articleBox, pointer) => {
    const state = get();

    if (!state.smartLayout.enabled) {
      return;
    }

    const story = state.stories.find((item) => item.id === storyId);

    if (!story) {
      logSmartResize("move-begin-skipped", {
        storyId,
        reason: "missing story",
      });
      return;
    }

    if (story.locked) {
      set({ placementWarning: "Locked story cannot be moved" });
      return;
    }

    liveResizeController.beginMove({
      pageId: state.activePageId,
      pageBounds: PAGE_RECT,
      contentBounds: CONTENT_BOUNDS,
      columns: createLayoutColumns(),
      frames: createLayoutFrameSnapshots(state.stories, state.activePageId),
      sourceFrameId: storyId,
      before: {
        x: articleBox.x,
        y: articleBox.y,
        width: articleBox.width,
        height: articleBox.height,
      },
      startPointer: pointer,
      minSize: referenceMinimumSize(story),
      baselineGridSize: story.compositionSettings.baselineGridSize,
      commitContext: {
        stories: state.stories,
        document: state.document,
        pageId: state.activePageId,
      },
    });
    logSmartResize("move-begin", {
      storyId,
      before: articleBox,
      pointer,
      frameCount: state.stories.length,
    });
    set({ liveResizePreviewDrawCommands: [], placementWarning: null });
  },

  updateLiveMove: (pointer) => {
    const result = liveResizeController.updateMove({
      pointer,
    });

    if (!result) {
      return;
    }

    logSmartResize("move-preview", () => ({
      sourceFrameId: result.preview.sourceFrameId,
      sequence: result.preview.sequence,
      status: result.preview.status,
      changedFrames: result.preview.frames.filter((frame) => frame.changed).map((frame) => frame.frameId),
      warnings: result.preview.warnings,
      constraintViolations: result.preview.constraintViolations,
    }));
    set({
      liveResizePreviewDrawCommands: result.drawCommands,
      placementWarning: result.preview.constraintViolations[0] ?? null,
    });
  },

  endLiveMove: () => {
    const result = liveResizeController.endMove();

    logSmartResize("move-end", {
      committed: result.committed,
      discarded: result.discarded,
      updatedStoryIds: result.commit?.updatedStoryIds ?? [],
      errors: result.commit?.errors ?? [],
      warnings: result.commit?.warnings ?? result.preview?.warnings ?? [],
    });

    if (result.committed && result.commit) {
      set({
        stories: result.commit.stories,
        document: result.commit.document,
        liveResizePreviewDrawCommands: [],
        placementWarning: result.commit.warnings[0] ?? null,
      });
      return;
    }

    if (!result.preview && !result.commit && !result.session) {
      return;
    }

    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: result.commit?.errors[0] ?? result.preview?.constraintViolations[0] ?? null,
    });
  },

  cancelLiveMove: () => {
    const result = liveResizeController.cancelMove();

    logSmartResize("move-cancel", {
      discarded: result.discarded,
      previewId: result.preview?.id ?? null,
    });
    set({
      liveResizePreviewDrawCommands: [],
      placementWarning: null,
    });
  },

  setSmartLayoutEnabled: (enabled) =>
    set(() => ({
      smartLayout: {
        enabled,
      },
    })),

  // Bounds come from state, which is ZOOM_LIMITS (the original desktop range)
  // unless a phone-sized viewport has widened them -- see setZoomLimits.
  setZoom: (zoom) =>
    set((state) => ({
      zoom: clamp(Math.round(zoom * 100) / 100, state.zoomLimits.min, state.zoomLimits.max),
    })),

  setZoomLimits: (limits) =>
    set((state) => ({
      zoomLimits: limits,
      zoom: clamp(state.zoom, limits.min, limits.max),
    })),

  zoomIn: () =>
    set((state) => ({
      zoom: clamp(
        Math.round((state.zoom + 0.1) * 100) / 100,
        state.zoomLimits.min,
        state.zoomLimits.max,
      ),
    })),

  zoomOut: () =>
    set((state) => ({
      zoom: clamp(
        Math.round((state.zoom - 0.1) * 100) / 100,
        state.zoomLimits.min,
        state.zoomLimits.max,
      ),
    })),
}));
