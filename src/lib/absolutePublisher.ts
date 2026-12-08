import { getFrontTeaserCandidatePages } from "./frontTeaserTargets";
import type { NewswireCategory, NewswireStory } from "./newswire";

/** The live account. The original `absolute` publisher (771fc47b-…) was suspended on 2026-09-27 and replaced by this one, which carries corrected header artwork. */
export const ABSOLUTE_PUBLISHER_ID = "d26c9c1a-177c-41f4-bb31-2abcf725f8fe";
export const ABSOLUTE_PUBLISHER_USERNAME = "teamabsolute";
export const ABSOLUTE_FRONT_TEASER_LIMIT = 4;

export type AbsoluteFrontTeaserSlot = {
  category: string;
  headline: string;
  imageUrl: string;
  pageNumber: number;
  articleId?: string;
};

export type AbsoluteTeaserPlannedPage = {
  page_number: number;
  category?: string;
  categories?: string[];
  section?: string;
  header_type?: string;
};

export const isAbsolutePublisherSession = (input: {
  publisherId?: string | null;
  username?: string | null;
  newspaperName?: string | null;
}) => {
  const publisherId = String(input.publisherId ?? "").trim().toLowerCase();
  const username = String(input.username ?? "").trim().toLowerCase();
  const newspaperName = String(input.newspaperName ?? "").trim().toLowerCase();

  return (
    publisherId === ABSOLUTE_PUBLISHER_ID ||
    username === ABSOLUTE_PUBLISHER_USERNAME ||
    newspaperName === "team absolute" ||
    newspaperName === "absolute india"
  );
};

/**
 * Identified by the dateline trio every version of this masthead carries: the
 * issue placeholder "253", a Latin-month date ending in a pipe ("29 July
 * 2025 |") and a weekday with a trailing comma ("Tuesday,"). Deliberately NOT
 * keyed on the teaser row -- the publisher ships two cuts of this masthead,
 * one with the teaser strip and one without, and both need the same dateline
 * handling (see applyAbsoluteFrontHeaderDynamicValues, whose teaser patching
 * is a natural no-op when the placeholders are absent).
 *
 * The "absolute india" wordmark is raster art embedded in the SVG, never a
 * text layer, so it can never be matched on -- an earlier version required it
 * and therefore matched nothing at all.
 */
export const isAbsoluteFrontHeaderSvg = (svgText: string) =>
  />\s*253\s*</.test(svgText) &&
  />\s*\d{1,2}\s+[A-Za-z]+\s+\d{4}\s*\|\s*</.test(svgText) &&
  />\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s*,\s*</.test(svgText);

export const getAbsoluteTeaserCandidatePages = (
  plannedPages: AbsoluteTeaserPlannedPage[],
  isNewswireCategory: (value: string) => value is NewswireCategory,
  inferCategoryFromSection: (section: string) => NewswireCategory | null,
) =>
  getFrontTeaserCandidatePages(
    plannedPages,
    isNewswireCategory,
    inferCategoryFromSection,
    ABSOLUTE_FRONT_TEASER_LIMIT,
  );

export const toAbsoluteFrontTeaserSlot = (
  article: NewswireStory,
  pageNumber: number,
  category: string,
): AbsoluteFrontTeaserSlot => ({
  category: String(article.category || category || "").trim() || category,
  headline: String(article.headline || "").replace(/\s+/g, " ").trim(),
  imageUrl: String(article.imageUrl || "").trim(),
  pageNumber,
  articleId: article.id,
});
