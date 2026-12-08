/** Only the original Indian templates on English inside pages use this policy. */
export const isCompactEnglishIndianInsidePage = (
  templateId: string | undefined,
  pageKind: string | undefined,
  language: string | undefined,
) => Boolean(templateId?.startsWith("Indian") && pageKind === "inside" && language === "english");

// Outlines are centered on each box edge. A 3 pt box-edge gap leaves
// at least 2 pt of clear space between two outlines capped at 1 pt each.
export const ENGLISH_INDIAN_INSIDE_ROW_GAP_PT = 3;

/** Keep these English inside-page photo slots available for Replace Image. */
export const keepsIndianFront8BImageFrame = (
  templateId: string | undefined,
  pageKind: string | undefined,
  language: string | undefined,
  storyNumber: number | undefined,
  columnSpan: number | undefined,
) => templateId === "IndianFront8B" &&
  isCompactEnglishIndianInsidePage(templateId, pageKind, language) &&
  columnSpan === 2 && [2, 3, 7].includes(storyNumber ?? -1);

