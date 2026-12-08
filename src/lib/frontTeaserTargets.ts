/**
 * Which inside pages a front-page teaser strip may trail, and under which
 * category each should be filled. Shared by the Absolute masthead teasers and
 * the skybox front template -- both ask the same question of the publisher's
 * own page plan, and answering it twice invites the two to drift apart.
 *
 * Page one is excluded (a front page cannot trail itself), as are editorial
 * and advertisement pages, which carry no wire stories to point at.
 */
/**
 * Maps a publisher's page-section label (e.g. "Sports", "Business",
 * "मनोरंजन") to the matching NEWSWIRE_CATEGORY, so a page the publisher named
 * "Sports" actually gets Sports news instead of falling through to whatever
 * the blanket default happens to be. Every real publisher profile checked has
 * `page_section_config[].category` set to an empty string -- the section label
 * is the only signal actually available in practice -- so this is a
 * best-effort keyword match, not an authoritative mapping. Sections with no
 * match (City, Classifieds, ...) return null and the caller falls through to
 * its own default.
 */
export const inferCategoryFromSectionLabel = <Category extends string>(
  section: string,
  keywordMap: Array<[RegExp, Category]>,
): Category | null => {
  const normalized = section.trim().toLowerCase();
  if (!normalized) return null;
  for (const [pattern, category] of keywordMap) {
    if (pattern.test(normalized)) return category;
  }
  return null;
};

export const SECTION_CATEGORY_KEYWORDS: Array<[RegExp, string]> = [
  [/sport|खेल/, "Sports"],
  [/business|commerce|market|trade|finance|व्यापार|वाणिज्य/, "Business"],
  [/entertainment|culture|cinema|film|bollywood|मनोरंजन/, "Entertainment"],
  [/international|world|foreign|विश्व|अंतरराष्ट्रीय/, "International"],
  [/health|medical|wellness|स्वास्थ्य/, "Health"],
  [/nation|national|राष्ट्रीय/, "National"],
];

export type TeaserPlannedPage = {
  page_number: number;
  category?: string;
  categories?: string[];
  section?: string;
  header_type?: string;
};

export type FrontTeaserTarget = {
  pageNumber: number;
  category: string;
};

export const getFrontTeaserCandidatePages = <Category extends string>(
  plannedPages: TeaserPlannedPage[],
  isNewswireCategory: (value: string) => value is Category,
  inferCategoryFromSection: (section: string) => Category | null,
  limit: number,
): FrontTeaserTarget[] =>
  plannedPages
    .filter(
      (page) =>
        page.page_number > 1 && page.header_type !== "editorial" && page.header_type !== "advertisement",
    )
    .flatMap((page) => {
      // An explicit categories[] wins over the single category field, and a
      // page that names neither is read from its section label -- the same
      // precedence the generator itself uses when filling that page.
      const explicit = (page.categories ?? []).filter(isNewswireCategory);
      const inferred = inferCategoryFromSection(page.section ?? "");
      const categories =
        explicit.length > 0
          ? explicit
          : page.category && isNewswireCategory(page.category)
            ? [page.category]
            : inferred
              ? [inferred]
              : [];

      return categories.map((category) => ({ pageNumber: page.page_number, category }));
    })
    .filter(
      (entry, index, list) =>
        list.findIndex(
          (candidate) => candidate.pageNumber === entry.pageNumber && candidate.category === entry.category,
        ) === index,
    )
    .slice(0, limit);
