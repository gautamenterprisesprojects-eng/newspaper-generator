import type { NewswireStory } from "./newswire";
import {
  normalizeIssueArticleHeadline,
  normalizeIssueArticleSourceUrl,
  type IssueArticleRecord,
} from "./portalIssueArticleUsage";

/**
 * The skybox front page's top row is four teasers that each promise "full
 * story on page N". Keeping that promise is not a display concern: the teased
 * story has to actually be placed on that page, and the cross-page dedup that
 * stops repeats would otherwise guarantee the opposite -- an article spent on
 * the front is exactly the one story its target page can never carry.
 *
 * Two orderings have to work, because a publisher may generate the whole
 * edition at once or one page at a time:
 *
 *   target page NOT generated yet -> the front reserves a story for it (a
 *     ledger row written under the target page, tagged with
 *     SKYBOX_RESERVED_PAGE_LABEL), and that page places it when it runs.
 *   target page ALREADY generated -> reserving would be a lie, so the teaser
 *     instead trails a story that page actually used, read back from the
 *     ledger. Correct by construction.
 *
 * Everything here is pure -- fetching, ledger reads and ledger writes belong
 * to the caller -- so each of those orderings is directly testable.
 */
export const SKYBOX_TEMPLATE_ID = "CliffFrontSkybox10A";
export const SKYBOX_TEASER_SLOT_COUNT = 4;

/**
 * Written into the ledger row's page_label. The portal stores a reservation in
 * the same table as real usage (which is what keeps it excluded from every
 * OTHER page), so the label is what tells the two apart on read-back.
 */
export const SKYBOX_RESERVED_PAGE_LABEL = "__skybox_teaser_reserved__";

export type SkyboxTeaserTarget = {
  pageNumber: number;
  category: string;
};

export type SkyboxTeaserPlanEntry = {
  pageNumber: number;
  category: string;
  /** "reserved" rows still need writing to the ledger; "existing" ones are already true. */
  source: "reserved" | "existing";
  article: NewswireStory;
};

export const isReservationRecord = (record: IssueArticleRecord): boolean =>
  record.pageLabel === SKYBOX_RESERVED_PAGE_LABEL;

/**
 * Article ids are the strong key, but a feed that renumbers between fetches
 * would silently break the link, so headline and source URL both stand in as
 * fallbacks -- the same triple the dedup ledger itself matches on.
 */
export const matchesLedgerRecord = (record: IssueArticleRecord, article: NewswireStory): boolean => {
  if (record.articleId && article.id && record.articleId === article.id) return true;
  const headline = normalizeIssueArticleHeadline(article.headline);
  if (record.normalizedHeadline && headline && record.normalizedHeadline === headline) return true;
  const sourceUrl = normalizeIssueArticleSourceUrl(article.sourceUrl);
  return Boolean(record.normalizedSourceUrl && sourceUrl && record.normalizedSourceUrl === sourceUrl);
};

/** The stories a page was told to carry, in the order the front page teased them. */
export const getReservedRecordsForPage = (
  ledger: IssueArticleRecord[],
  pageNumber: number,
): IssueArticleRecord[] =>
  ledger.filter((record) => record.pageNumber === pageNumber && isReservationRecord(record));

/** True once a page has generated for real -- reservation rows do not count. */
export const hasGeneratedRecordsForPage = (
  ledger: IssueArticleRecord[],
  pageNumber: number,
): boolean =>
  ledger.some((record) => record.pageNumber === pageNumber && !isReservationRecord(record));

/**
 * Pulls the reserved stories out of a page's own live fetch so they can be
 * placed first. Returns them in reservation order, and reports the ones that
 * could not be found so the caller can stop pretending they were placed.
 */
export const resolveReservedArticles = (
  reserved: IssueArticleRecord[],
  candidates: NewswireStory[],
): { found: NewswireStory[]; missing: IssueArticleRecord[] } => {
  const found: NewswireStory[] = [];
  const missing: IssueArticleRecord[] = [];

  for (const record of reserved) {
    const hit = candidates.find(
      (article) => matchesLedgerRecord(record, article) && !found.some((picked) => picked.id === article.id),
    );
    if (hit) found.push(hit);
    else missing.push(record);
  }

  return { found, missing };
};

export const planSkyboxTeasers = (input: {
  targets: SkyboxTeaserTarget[];
  ledger: IssueArticleRecord[];
  /** Live stories per category, already filtered to what this run may use. */
  candidatesByCategory: Record<string, NewswireStory[]>;
  /** Exclusions apply to new reservations, not a story already on its target page. */
  canReserveArticle?: (article: NewswireStory) => boolean;
}): SkyboxTeaserPlanEntry[] => {
  const entries: SkyboxTeaserPlanEntry[] = [];
  const taken = new Set<string>();

  for (const target of input.targets) {
    if (entries.length >= SKYBOX_TEASER_SLOT_COUNT) break;

    const candidates = (input.candidatesByCategory[target.category] ?? []).filter(
      (article) => article.headline.trim() && !taken.has(article.id),
    );

    if (hasGeneratedRecordsForPage(input.ledger, target.pageNumber)) {
      const pageRecords = input.ledger.filter(
        (record) => record.pageNumber === target.pageNumber && !isReservationRecord(record),
      );
      const live = candidates.find((article) =>
        pageRecords.some((record) => matchesLedgerRecord(record, article)),
      );
      // Ledger rows have no body, photo or localized content. They cannot
      // count toward the importer's required article total.
      const article = live;
      if (!article) continue;
      taken.add(article.id);
      entries.push({ pageNumber: target.pageNumber, category: target.category, source: "existing", article });
      continue;
    }

    const reserved = getReservedRecordsForPage(input.ledger, target.pageNumber);
    const picked = candidates.find((article) => reserved.some((record) => matchesLedgerRecord(record, article)))
      ?? candidates.find((article) => input.canReserveArticle?.(article) ?? true);
    if (!picked) continue;
    taken.add(picked.id);
    entries.push({ pageNumber: target.pageNumber, category: target.category, source: "reserved", article: picked });
  }

  return entries;
};

/** Badge lookup handed to the importer, so the page number shown is the one actually planned. */
export const buildTeaserPageByArticleId = (entries: SkyboxTeaserPlanEntry[]): Record<string, number> =>
  Object.fromEntries(entries.map((entry) => [entry.article.id, entry.pageNumber]));

/**
 * Reservations are written one POST per target page, never one per article:
 * the portal's save endpoint REPLACES a page's whole row set, so two teasers
 * pointing at the same page would otherwise see the second silently erase the
 * first.
 */
export const groupReservationsByPage = (
  entries: SkyboxTeaserPlanEntry[],
): Array<{ pageNumber: number; articles: NewswireStory[] }> => {
  const byPage = new Map<number, NewswireStory[]>();
  for (const entry of entries) {
    if (entry.source !== "reserved") continue;
    byPage.set(entry.pageNumber, [...(byPage.get(entry.pageNumber) ?? []), entry.article]);
  }
  return [...byPage.entries()].map(([pageNumber, articles]) => ({ pageNumber, articles }));
};
