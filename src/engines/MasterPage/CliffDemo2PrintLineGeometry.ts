import {
  getPressColourBar,
  PRESS_BAR_DOT_DIAMETER,
  PRESS_BAR_GAP_ABOVE,
} from "./PressColourBarGeometry";

export const CLIFFDEMO2_PUBLISHER_ID = "9f689666-33b9-40b1-a316-3c5a4b54e707";
export const CLIFFDEMO2_PRINT_LINE_PAGE = 12;
export const PRINT_LINE_IMAGE_WIDTH = 3846;
export const PRINT_LINE_IMAGE_HEIGHT = 117;

export const isCliffDemo2PrintLinePage = (publisherId: string | null | undefined, pageNumber: number) =>
  pageNumber === CLIFFDEMO2_PRINT_LINE_PAGE &&
  [CLIFFDEMO2_PUBLISHER_ID, "cliffdemo2"].includes((publisherId ?? "").trim().toLowerCase());

export const isCliffDemo2PrintLineSessionPage = (pageNumber: number) =>
  typeof window !== "undefined" &&
  isCliffDemo2PrintLinePage(new URLSearchParams(window.location.search).get("publisherId"), pageNumber);

/** Page furniture only: the existing article area and its last row stay fixed. */
export const getCliffDemo2PrintLineGeometry = (input: {
  pageWidth: number;
  pageHeight: number;
  contentX: number;
  contentWidth: number;
  contentBottom: number;
}) => {
  const gap = 3;
  const trimGap = 3;
  const availableHeight = input.pageHeight - input.contentBottom - gap * 2 - trimGap - PRESS_BAR_DOT_DIAMETER;
  if (availableHeight <= 0 || input.contentWidth <= 0) return null;
  const width = Math.min(input.contentWidth, availableHeight * PRINT_LINE_IMAGE_WIDTH / PRINT_LINE_IMAGE_HEIGHT);
  const image = {
    x: input.contentX + (input.contentWidth - width) / 2,
    y: input.contentBottom + gap,
    width,
    height: width * PRINT_LINE_IMAGE_HEIGHT / PRINT_LINE_IMAGE_WIDTH,
  };
  // The reference's rule sits just above the artwork. Its built-in white
  // top padding supplies the visible gap from the rule to the first text row.
  const rule = {
    x: image.x,
    y: input.contentBottom + 0.75,
    width: image.width,
    height: 1.5,
    fill: "#111111",
  };
  const pressBar = getPressColourBar({
    pageWidth: input.pageWidth,
    pageHeight: input.pageHeight,
    contentBottom: image.y + image.height + gap - PRESS_BAR_GAP_ABOVE,
  });
  return { rule, image, pressBar };
};
