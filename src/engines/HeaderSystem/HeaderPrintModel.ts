import type { NewspaperDocument } from "@/types/document";
import { SWADESH_PLAIN_NINE_MASTER, fitSwadeshPlainNineHeaderSource } from "@/engines/TemplateLayout/SwadeshPlainNine";
import type { ResolvedHeaderSlot } from "@/types/header";
import { richTextToPlainText } from "@/engines/RichText/RichTextUtils";
import { getHeaderBannerSource } from "./HeaderGeometry";
import { resolvePageHeader } from "./HeaderResolver";
import { cropCliffDualHeaderSource, getCliffDualHeaderBottomRatio, isCliffDualHeaderMaster } from "./CliffDualHeader";
import { getFrontHeaderOverlayGeometry, getInsideHeaderOverlayGeometry } from "./HeaderSlotGeometry";
import { isLiveHeaderSvgUrl, resolveFrontHeaderSvgSource, resolveInsideHeaderSvgSource } from "./HeaderSvgTemplate";

export type HeaderPrintTextOperation = {
  kind: "text";
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  fontFamily: "serif" | "sans" | "condensed";
  fontSize: number;
  fontWeight: "normal" | "bold";
  color: string;
  align: "left" | "center" | "right";
};

export type HeaderPrintRuleOperation = {
  kind: "rule";
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
};

export type HeaderPrintImageOperation = {
  kind: "image";
  id: string;
  source: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fit: "contain";
};

export type HeaderPrintRectOperation = {
  kind: "rect";
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
};

export type HeaderPrintOperation =
  | HeaderPrintTextOperation
  | HeaderPrintRuleOperation
  | HeaderPrintImageOperation
  | HeaderPrintRectOperation;

export type HeaderPrintModel = {
  pageId: string;
  pageNumber: number;
  headerKind: "front" | "inside";
  reservedHeight: number;
  operations: HeaderPrintOperation[];
};

const textOp = (
  id: string,
  slot: ResolvedHeaderSlot,
  x: number,
  y: number,
  width: number,
): HeaderPrintTextOperation | null =>
  slot.text
    ? {
        kind: "text",
        id,
        text: slot.text,
        x,
        y,
        width,
        fontFamily: slot.fontFamily,
        fontSize: slot.fontSize,
        fontWeight: slot.fontWeight,
        color: slot.color,
        align: slot.align,
      }
    : null;

const ruleOp = (
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
): HeaderPrintRuleOperation => ({
  kind: "rule",
  id,
  x1,
  y1,
  x2,
  y2,
  color,
  width,
});

const rectOp = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): HeaderPrintRectOperation => ({
  kind: "rect",
  id,
  x,
  y,
  width,
  height,
  color,
});

const imageOp = (
  id: string,
  source: string | undefined,
  x: number,
  y: number,
  width: number,
  height: number,
): HeaderPrintImageOperation | null =>
  source
    ? {
        kind: "image",
        id,
        source,
        x,
        y,
        width,
        height,
        fit: "contain",
      }
    : null;

/** Builds deterministic header drawing operations for print/PDF export. */
export const buildHeaderPrintModel = async (
  document: NewspaperDocument,
  pageId: string,
): Promise<HeaderPrintModel | null> => {
  const header = resolvePageHeader(document, pageId);
  const page = document.pages.find((candidate) => candidate.id === pageId);

  if (!header || !page) {
    return null;
  }

  const pageWidth = page.masterPage.width * 72;
  const headerHeight = header.reservedHeight;
  // Matches PageHeader.tsx's own fix: the banner used to bleed edge-to-edge
  // while the body below sits inset by the page's own content margins,
  // producing a visible left/right gap between the header's own edge text
  // and the columns below it in the exported PDF too. Stretched 1% of the
  // content width past that aligned edge on each side (per explicit
  // publisher request, after alignment itself was confirmed correct) --
  // same HEADER_STRETCH_FRACTION as the Konva preview.
  const HEADER_STRETCH_FRACTION = page.masterPage.id === SWADESH_PLAIN_NINE_MASTER.id ? 0 : 0.005;
  const contentX = page.masterPage.contentX * 72;
  const contentWidth = page.masterPage.contentWidth * 72;
  const headerStretch = contentWidth * HEADER_STRETCH_FRACTION;
  const headerX = contentX - headerStretch;
  const headerWidth = contentWidth + headerStretch * 2;
  // Same gap above the front masthead as the left/right alignment gap
  // (contentX, not the extra stretch) -- per explicit publisher request,
  // scoped to front only. The banner's own height shrinks by the same
  // amount so its bottom edge (and the body's start position) don't move.
  const frontTopGap = header.header.kind === "front" ? contentX : 0;
  // A separate, smaller gap below the masthead before body content starts
  // -- also front-only, also per explicit request. Reserved height stays
  // the same; only the banner artwork's own bottom edge pulls up.
  const frontBottomGap = header.header.kind === "front" ? 0.05 * 72 : 0;
  const bannerHeight = headerHeight - frontTopGap - frontBottomGap;
  const headerBannerSource =
    header.header.headerImageUrl ?? getHeaderBannerSource(header.header.kind);
  // A live SVG template's own <text> elements already carry the correct
  // values once substituted — the banner image itself is the update, so no
  // mask/overlay text operations are emitted below for this case (see
  // HeaderSvgTemplate.ts).
  const isLiveFrontSvg = header.header.kind === "front" && isLiveHeaderSvgUrl(headerBannerSource);
  const isLiveInsideSvg = header.header.kind === "inside" && isLiveHeaderSvgUrl(headerBannerSource);
  const frontHeaderTeaser =
    isLiveFrontSvg && header.header.kind === "front"
      ? resolveFrontHeaderTeaser(document, pageId, header.header.teaserImageOverrideUrl, {
          headline: header.header.autoTeaserHeadline,
          imageUrl: header.header.autoTeaserImageUrl,
        })
      : null;
  let resolvedBannerSource = isLiveFrontSvg && header.header.kind === "front"
    ? await resolveFrontHeaderSvgSource(headerBannerSource, {
        place: header.header.eyebrowLeft.text,
        day: header.header.eyebrowRight.text,
        dateNumber: header.header.skyline.text,
        monthYear: header.header.footerLine.text,
        year: header.header.leftEar.text,
        volume: header.header.rightEar.text,
        issue: header.issueLabel,
        teaserHeadline: frontHeaderTeaser?.headline,
        teaserImageUrl: frontHeaderTeaser?.imageUrl,
        dailyThought: header.dailyThought,
        absoluteTeaserSlots: header.header.absoluteTeaserSlots,
      }).catch(() => headerBannerSource)
    : isLiveInsideSvg && header.header.kind === "inside"
      ? await resolveInsideHeaderSvgSource(headerBannerSource, {
          category: header.header.left.text,
          placeAndDate: header.header.right.text,
          pageNumber: String(header.pageNumber),
          publicationName: header.header.center.text,
        }).catch(() => headerBannerSource)
      : headerBannerSource;

  if (page.masterPage.id === SWADESH_PLAIN_NINE_MASTER.id && isLiveInsideSvg && resolvedBannerSource) {
    resolvedBannerSource = await fitSwadeshPlainNineHeaderSource(resolvedBannerSource);
  }
  if (isCliffDualHeaderMaster(page.masterPage) && header.header.kind === "inside" && resolvedBannerSource) {
    resolvedBannerSource = await cropCliffDualHeaderSource(resolvedBannerSource, getCliffDualHeaderBottomRatio(page.masterPage));
  }
  const operations: HeaderPrintOperation[] = [];
  const headerBannerOp = imageOp("header-banner", resolvedBannerSource, headerX, frontTopGap, headerWidth, bannerHeight);
  if (headerBannerOp) {
    operations.push(headerBannerOp);
  }

  // Day/date (and on the front page, issue/price) painted over the banner
  // artwork so they stay current every issue without the publisher ever
  // re-uploading their header image. The masthead nameplate itself is never
  // drawn here — it's part of whichever banner image is showing.
  if (header.header.kind === "front" && !isLiveFrontSvg) {
    const geometry = getFrontHeaderOverlayGeometry(headerWidth, bannerHeight, header.header.maskColors);

    geometry.maskBands.forEach((band, index) => {
      operations.push(rectOp(`header-mask-${index}`, headerX + band.x, frontTopGap + band.y, band.width, band.height, band.fill));
    });

    const eyebrowLeftOp = textOp(
      "header-eyebrow-left",
      header.header.eyebrowLeft,
      headerX + geometry.eyebrowLeft.x,
      frontTopGap + geometry.eyebrowLeft.y,
      geometry.eyebrowLeft.width,
    );
    if (eyebrowLeftOp) operations.push(eyebrowLeftOp);

    const eyebrowRightOp = textOp(
      "header-eyebrow-right",
      header.header.eyebrowRight,
      headerX + geometry.eyebrowRight.x,
      frontTopGap + geometry.eyebrowRight.y,
      geometry.eyebrowRight.width,
    );
    if (eyebrowRightOp) operations.push(eyebrowRightOp);

    const dateNumberOp = textOp(
      "header-date-number",
      header.header.skyline,
      headerX + geometry.dateNumber.x,
      frontTopGap + geometry.dateNumber.y,
      geometry.dateNumber.width,
    );
    if (dateNumberOp) operations.push(dateNumberOp);

    const monthYearOp = textOp(
      "header-month-year",
      header.header.footerLine,
      headerX + geometry.monthYear.x,
      frontTopGap + geometry.monthYear.y,
      geometry.monthYear.width,
    );
    if (monthYearOp) operations.push(monthYearOp);

    const yearOp = textOp(
      "header-year-block",
      header.header.leftEar,
      headerX + geometry.yearBlock.x,
      frontTopGap + geometry.yearBlock.y,
      geometry.yearBlock.width,
    );
    if (yearOp) operations.push(yearOp);

    const volumeOp = textOp(
      "header-volume-block",
      header.header.rightEar,
      headerX + geometry.volumeBlock.x,
      frontTopGap + geometry.volumeBlock.y,
      geometry.volumeBlock.width,
    );
    if (volumeOp) operations.push(volumeOp);
  } else if (header.header.kind === "inside" && !isLiveInsideSvg) {
    const geometry = getInsideHeaderOverlayGeometry(headerWidth, bannerHeight, header.header.maskColors);

    geometry.maskBands.forEach((band, index) => {
      operations.push(rectOp(`header-mask-${index}`, headerX + band.x, band.y, band.width, band.height, band.fill));
    });

    const datelineOp = textOp(
      "header-dateline",
      header.header.right,
      headerX + geometry.dateline.x,
      geometry.dateline.y,
      geometry.dateline.width,
    );
    if (datelineOp) operations.push(datelineOp);
  }

  return {
    pageId,
    pageNumber: header.pageNumber,
    headerKind: header.header.kind,
    reservedHeight: header.reservedHeight,
    operations,
  };
};

const resolveFrontHeaderTeaser = (
  document: NewspaperDocument,
  pageId: string,
  imageOverrideUrl?: string,
  autoTeaser?: { headline?: string; imageUrl?: string },
) => {
  const page = document.pages.find((candidate) => candidate.id === pageId);
  if (!page) {
    return null;
  }

  // The live preview's primary pick isn't one of this page's own stories at
  // all -- it's a separately live-fetched "fresh news" item (see the async
  // fetch in EditorCanvas.tsx, persisted here via setFrontTeaserAutoPick so
  // this export pass can see it too). Only fall through to a page story
  // when that fetch hasn't produced anything yet (e.g. this page was never
  // opened in the live editor before export), matching what the preview
  // itself falls back to while its own fetch is in flight.
  if (autoTeaser?.headline && autoTeaser?.imageUrl) {
    return {
      headline: autoTeaser.headline,
      imageUrl: imageOverrideUrl || autoTeaser.imageUrl,
    };
  }

  const candidates: Array<{ headline: string; imageUrl: string }> = [];
  for (const frameId of page.frameIds) {
    const frame = document.frames[frameId];
    const storyId = frame?.storyId;
    const story = storyId ? document.stories[storyId] : null;
    const assetId = story?.photo ?? null;
    const asset = assetId ? document.assets[assetId] : null;
    const imageUrl = asset?.previewUrl || asset?.thumbnailUrl || asset?.source || "";
    const headline = story ? richTextToPlainText(story.headline).replace(/\s+/g, " ").trim() : "";
    if (headline && imageUrl) {
      candidates.push({ headline, imageUrl });
    }
  }

  // Same rule as EditorCanvas.tsx's frontHeaderTeaser: the first candidate
  // is the page's own lead story, already printed as the big splash
  // elsewhere on this same front page -- reusing it here duplicated the
  // headline. The second candidate reads as a genuinely separate item;
  // only fall back to the first/only one when there's nothing else.
  const picked = candidates[1] ?? candidates[0];
  if (!picked) {
    return null;
  }

  // A publisher-picked replacement (see setFrontTeaserImageOverride) wins
  // over the auto-picked photo, but the headline is still the picked
  // story's own -- only the image is ever manually swapped.
  //
  // The raw (un-proxied) URL is passed straight through here -- resolving
  // this SVG's teaserImageUrl (see resolveFrontHeaderSvgSource) already
  // routes it through /api/print-image and inlines the bytes as a data:
  // URI, but only when it sees a real "http..." URL to fetch. Pre-wrapping
  // it here first turned it into a relative /api/print-image?... path,
  // which fails that check silently -- inlining never ran, so the SVG kept
  // an un-loadable external reference (a browser will not let an SVG used
  // as an Image() source fetch its own external sub-resources) and fell
  // back to the template's blurry placeholder art in the exported PDF,
  // even though the live preview -- which never pre-wraps the URL --
  // showed the real photo correctly.
  return {
    headline: picked.headline,
    imageUrl: imageOverrideUrl || picked.imageUrl,
  };
};
