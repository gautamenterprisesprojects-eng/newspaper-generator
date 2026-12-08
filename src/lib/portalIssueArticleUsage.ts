import type { NewswireStory } from "@/lib/newswire";

export type PortalIssueArticleSession = {
  apiBase: string;
  authToken: string;
  publisherId: string;
  issueNumber: string;
  publicationDate: string;
  pageNumber: number;
  pageLabel: string;
};

export type IssueArticleExclusions = {
  articleIds: Set<string>;
  normalizedHeadlines: Set<string>;
  sourceUrls: Set<string>;
};

/**
 * One ledger row as the portal stores it. The flat id/headline/url sets above
 * are enough to exclude an article; this keeps the page it belongs to, which
 * is what lets the skybox teasers tell "page 3 already ran" from "page 3 is
 * still to come" (see skyboxTeaserPlan.ts).
 */
export type IssueArticleRecord = {
  pageNumber: number;
  pageLabel: string;
  articleId: string;
  category: string;
  headline: string;
  normalizedHeadline: string;
  sourceUrl: string;
  normalizedSourceUrl: string;
};

const emptyExclusions = (): IssueArticleExclusions => ({
  articleIds: new Set(),
  normalizedHeadlines: new Set(),
  sourceUrls: new Set(),
});

export const normalizeIssueArticleHeadline = (value: string): string =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export const normalizeIssueArticleSourceUrl = (value: string): string =>
  value.trim().toLowerCase().replace(/\/+$/g, "");

export const getPortalLaunchParamFromWindow = (name: string): string => {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(name)?.trim() ?? "";
};

/**
 * The apiBase/authToken/publisherId/issueNumber/publicationDate quintet is
 * shared by every page of one launch (single-page or batch) — only the page
 * number/label differ per page. Split out so batch mode (EditorCanvas.tsx's
 * "generate all pages" loop, which has no single selectedPageNumber URL
 * param to read since it produces every page in one run) can build one
 * session per page it's currently generating, instead of only the one
 * single-page mode's own launch URL names.
 */
export const buildPortalIssueArticleSession = (
  pageNumber: number,
  pageLabel: string,
): PortalIssueArticleSession | null => {
  const apiBase = getPortalLaunchParamFromWindow("apiBase") || "http://localhost:8080/api/v1";
  const authToken = getPortalLaunchParamFromWindow("authToken");
  const publisherId = getPortalLaunchParamFromWindow("publisherId");
  const issueNumber = getPortalLaunchParamFromWindow("issueNumber");
  const publicationDate = getPortalLaunchParamFromWindow("publicationDate");

  if (!apiBase || !authToken || !publisherId || !issueNumber || !publicationDate || pageNumber <= 0) {
    return null;
  }

  return {
    apiBase,
    authToken,
    publisherId,
    issueNumber,
    publicationDate,
    pageNumber,
    pageLabel,
  };
};

export const readPortalIssueArticleSession = (): PortalIssueArticleSession | null => {
  const pageNumber = Number(getPortalLaunchParamFromWindow("selectedPageNumber")) || 0;
  const pageLabel = getPortalLaunchParamFromWindow("selectedPageName") || `Page ${pageNumber}`;
  return buildPortalIssueArticleSession(pageNumber, pageLabel);
};

/**
 * The full issue-wide ledger, unscoped to any one page -- used to seed batch
 * mode's in-memory dedup at the start of a run (page_number=0 matches no
 * real page, so nothing gets excluded from the "already used" set itself).
 * Single-page mode doesn't need this: it only ever excludes OTHER pages'
 * articles from its own one fetch, via loadIssueArticleExclusions below.
 */
export const loadFullIssueUsedArticles = async (
  session: Pick<PortalIssueArticleSession, "apiBase" | "authToken" | "publisherId" | "issueNumber" | "publicationDate"> | null,
): Promise<IssueArticleExclusions> => {
  if (!session) return emptyExclusions();
  return loadIssueArticleExclusionsInternal(session, 0);
};

const loadIssueArticleExclusionsInternal = async (
  session: Pick<PortalIssueArticleSession, "apiBase" | "authToken" | "publisherId" | "issueNumber" | "publicationDate">,
  excludePageNumber: number,
): Promise<IssueArticleExclusions> => {
  try {
    const params = new URLSearchParams({
      issue_number_ank: session.issueNumber,
      publication_date: session.publicationDate,
      exclude_page_number: String(excludePageNumber),
    });
    const response = await fetch(
      `${session.apiBase}/publisher/issue-used-articles/${session.publisherId}?${params.toString()}`,
      { headers: { Authorization: `Bearer ${session.authToken}` }, cache: "no-store" },
    );
    const payload = (await response.json().catch(() => null)) as {
      article_ids?: string[];
      normalized_headlines?: string[];
      source_urls?: string[];
    } | null;

    if (!response.ok || !payload) return emptyExclusions();

    return {
      articleIds: new Set((payload.article_ids ?? []).filter(Boolean)),
      normalizedHeadlines: new Set((payload.normalized_headlines ?? []).filter(Boolean)),
      sourceUrls: new Set((payload.source_urls ?? []).filter(Boolean)),
    };
  } catch {
    return emptyExclusions();
  }
};

export const loadIssueArticleExclusions = async (
  session: PortalIssueArticleSession | null,
): Promise<IssueArticleExclusions> => {
  if (!session) return emptyExclusions();
  return loadIssueArticleExclusionsInternal(session, session.pageNumber);
};

/**
 * The same ledger read, kept as rows instead of flattened into exclusion sets.
 * Always asks for the whole issue (exclude_page_number=0) because the caller
 * needs to see the target page's own rows, which every page-scoped read
 * deliberately hides.
 */
export const loadIssueArticleRecords = async (
  session: Pick<PortalIssueArticleSession, "apiBase" | "authToken" | "publisherId" | "issueNumber" | "publicationDate"> | null,
): Promise<IssueArticleRecord[]> => {
  if (!session) return [];
  try {
    const params = new URLSearchParams({
      issue_number_ank: session.issueNumber,
      publication_date: session.publicationDate,
      exclude_page_number: "0",
    });
    const response = await fetch(
      `${session.apiBase}/publisher/issue-used-articles/${session.publisherId}?${params.toString()}`,
      { headers: { Authorization: `Bearer ${session.authToken}` }, cache: "no-store" },
    );
    const payload = (await response.json().catch(() => null)) as {
      articles?: Array<Record<string, unknown>>;
    } | null;
    if (!response.ok || !Array.isArray(payload?.articles)) return [];

    return payload.articles.map((row) => {
      const headline = String(row.headline ?? "");
      const sourceUrl = String(row.source_url ?? "");
      return {
        pageNumber: Number(row.page_number ?? 0),
        pageLabel: String(row.page_label ?? ""),
        articleId: String(row.article_id ?? ""),
        category: String(row.category ?? ""),
        headline,
        normalizedHeadline: String(row.normalized_headline ?? "") || normalizeIssueArticleHeadline(headline),
        sourceUrl,
        normalizedSourceUrl: String(row.normalized_source_url ?? "") || normalizeIssueArticleSourceUrl(sourceUrl),
      };
    });
  } catch {
    return [];
  }
};

export const isIssueArticleExcluded = (
  article: NewswireStory,
  exclusions: IssueArticleExclusions,
): boolean => {
  const headlineKey = normalizeIssueArticleHeadline(article.headline);
  const sourceKey = normalizeIssueArticleSourceUrl(article.sourceUrl);
  return (
    (article.id !== "" && exclusions.articleIds.has(article.id)) ||
    (headlineKey !== "" && exclusions.normalizedHeadlines.has(headlineKey)) ||
    (sourceKey !== "" && exclusions.sourceUrls.has(sourceKey))
  );
};

export const addIssueArticleToExclusions = (
  article: NewswireStory,
  exclusions: IssueArticleExclusions,
) => {
  if (article.id) exclusions.articleIds.add(article.id);
  const headlineKey = normalizeIssueArticleHeadline(article.headline);
  if (headlineKey) exclusions.normalizedHeadlines.add(headlineKey);
  const sourceKey = normalizeIssueArticleSourceUrl(article.sourceUrl);
  if (sourceKey) exclusions.sourceUrls.add(sourceKey);
};

export const filterUnusedIssueArticles = (
  articles: NewswireStory[],
  exclusions: IssueArticleExclusions,
): NewswireStory[] => {
  const fresh: NewswireStory[] = [];
  for (const article of articles) {
    if (isIssueArticleExcluded(article, exclusions)) continue;
    fresh.push(article);
    addIssueArticleToExclusions(article, exclusions);
  }
  return fresh;
};

export const saveIssueUsedArticles = async (
  session: PortalIssueArticleSession | null,
  articles: NewswireStory[],
): Promise<void> => {
  if (!session) return;

  const trackable = articles.filter(
    (article) =>
      !article.manualPinned &&
      !article.id.startsWith("manual-") &&
      (article.id || article.headline || article.sourceUrl),
  );

  try {
    await fetch(`${session.apiBase}/publisher/issue-used-articles`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        publisher_id: session.publisherId,
        issue_number_ank: session.issueNumber,
        publication_date: session.publicationDate,
        page_number: session.pageNumber,
        page_label: session.pageLabel,
        articles: trackable.map((article) => ({
          article_id: article.id,
          category: String(article.category ?? ""),
          headline: article.headline,
          source_url: article.sourceUrl,
        })),
      }),
    });
  } catch {
    // Usage tracking must never block page generation. If the portal is down,
    // the page still renders; the next fetch simply has no cross-session memory.
  }
};

