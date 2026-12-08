import type { NewswireStory } from "./newswire";
import type { IssueArticleRecord } from "./portalIssueArticleUsage";
import {
  SKYBOX_RESERVED_PAGE_LABEL,
  SKYBOX_TEASER_SLOT_COUNT,
  buildTeaserPageByArticleId,
  getReservedRecordsForPage,
  groupReservationsByPage,
  hasGeneratedRecordsForPage,
  matchesLedgerRecord,
  planSkyboxTeasers,
  resolveReservedArticles,
} from "./skyboxTeaserPlan";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

const story = (id: string, category: string, headline: string, sourceUrl = `https://x/${id}`): NewswireStory => ({
  id,
  category,
  headline,
  subheadline: "",
  body: "",
  summary: [],
  caption: "",
  imageUrl: `https://img/${id}.jpg`,
  imageCaption: "",
  sourceTitle: "",
  sourceUrl,
  publishedAt: null,
});

const record = (
  pageNumber: number,
  articleId: string,
  headline: string,
  pageLabel: string,
  sourceUrl = `https://x/${articleId}`,
): IssueArticleRecord => ({
  pageNumber,
  pageLabel,
  articleId,
  category: "National",
  headline,
  normalizedHeadline: headline.trim().toLowerCase().replace(/\s+/g, " "),
  sourceUrl,
  normalizedSourceUrl: sourceUrl.trim().toLowerCase().replace(/\/+$/g, ""),
});

const used = (pageNumber: number, articleId: string, headline: string) =>
  record(pageNumber, articleId, headline, `Page ${pageNumber}`);
const reserved = (pageNumber: number, articleId: string, headline: string) =>
  record(pageNumber, articleId, headline, SKYBOX_RESERVED_PAGE_LABEL);

// The publisher's real plan: National lives on 3, International on 8.
const targets = [
  { pageNumber: 3, category: "National" },
  { pageNumber: 8, category: "International" },
];

// ---------------------------------------------------------------- condition 1
// Nothing generated yet (batch, or page-by-page starting at the front): every
// teaser reserves a story for its target page.
{
  const entries = planSkyboxTeasers({
    targets,
    ledger: [],
    candidatesByCategory: {
      National: [story("n1", "National", "गुरुग्राम स्टंट")],
      International: [story("i1", "International", "ईरान हमला")],
    },
  });
  assert(entries.length === 2, "both targets should produce a teaser");
  assert(entries.every((e) => e.source === "reserved"), "an ungenerated page gets a reservation");
  assert(entries[0].pageNumber === 3 && entries[0].article.id === "n1", "National teaser targets page 3");
  assert(entries[1].pageNumber === 8 && entries[1].article.id === "i1", "International teaser targets page 8");
  const badges = buildTeaserPageByArticleId(entries);
  assert(badges.n1 === 3 && badges.i1 === 8, "badge comes from the planned page, not the category map");
}

// ---------------------------------------------------------------- condition 2
// Out of order: page 3 was generated BEFORE the front page. Reserving would
// be a lie, so the teaser must trail a story page 3 actually carries.
{
  const onPage3 = story("already3", "National", "पहले से पेज 3 पर");
  const entries = planSkyboxTeasers({
    targets,
    ledger: [used(3, "already3", "पहले से पेज 3 पर")],
    candidatesByCategory: {
      National: [story("n1", "National", "गुरुग्राम स्टंट"), onPage3],
      International: [story("i1", "International", "ईरान हमला")],
    },
  });
  const page3 = entries.find((e) => e.pageNumber === 3);
  assert(page3?.source === "existing", "an already-generated page is teased, never reserved");
  assert(page3?.article.id === "already3", "it teases a story that page genuinely carries");
  const page8 = entries.find((e) => e.pageNumber === 8);
  assert(page8?.source === "reserved", "a page still to come is unaffected by its neighbour");
}

// ---------------------------------------------------------------- condition 3
// Already generated AND the story has since dropped out of the live feed.
// A saved headline alone must not count as an importable live story.
{
  const entries = planSkyboxTeasers({
    targets,
    ledger: [used(3, "gone", "फ़ीड से हट चुकी खबर")],
    candidatesByCategory: { National: [story("n1", "National", "कोई और खबर")], International: [] },
  });
  const page3 = entries.find((e) => e.pageNumber === 3);
  assert(!page3, "a missing live story must not become a bodyless ledger placeholder");
  assert(!entries.some((e) => e.pageNumber === 8), "a category with no candidates yields no teaser");
}

// ---------------------------------------------------------------- condition 4
// A reservation already exists for page 3 (front ran, page 3 has not). That
// row must NOT be mistaken for the page having generated.
{
  assert(!hasGeneratedRecordsForPage([reserved(3, "r1", "आरक्षित")], 3), "a reservation is not generated content");
  assert(hasGeneratedRecordsForPage([used(3, "u1", "असली")], 3), "a real used row means the page has run");
  const held = getReservedRecordsForPage([reserved(3, "r1", "आरक्षित"), used(3, "u1", "असली")], 3);
  assert(held.length === 1 && held[0].articleId === "r1", "only the reservation is read back");
}

// ---------------------------------------------------------------- condition 5
// Page 3 now generates and must place its reserved story first.
{
  const held = [reserved(3, "r1", "आरक्षित खबर")];
  const live = [story("other", "National", "कुछ और"), story("r1", "National", "आरक्षित खबर")];
  const { found, missing } = resolveReservedArticles(held, live);
  assert(found.length === 1 && found[0].id === "r1", "the reserved story is pulled out of the live fetch");
  assert(missing.length === 0, "nothing reported missing when it was found");
}

// ---------------------------------------------------------------- condition 6
// The reserved story aged out before its page ran. It must be reported
// missing rather than quietly substituted.
{
  const held = [reserved(3, "vanished", "गायब खबर")];
  const { found, missing } = resolveReservedArticles(held, [story("x", "National", "बिलकुल अलग")]);
  assert(found.length === 0, "no substitute is invented");
  assert(missing.length === 1 && missing[0].articleId === "vanished", "the caller is told the promise broke");
}

// ---------------------------------------------------------------- condition 7
// The feed renumbered the article between fetches — headline and source URL
// keep the link alive.
{
  const byHeadline = resolveReservedArticles(
    [reserved(3, "old-id", "वही खबर")],
    [story("new-id", "National", "वही खबर", "https://other/url")],
  );
  assert(byHeadline.found.length === 1, "a renumbered article is still matched by headline");

  const byUrl = resolveReservedArticles(
    [reserved(3, "old-id", "बदला हुआ शीर्षक")],
    [story("new-id", "National", "कुछ और शीर्षक", "https://x/old-id")],
  );
  assert(byUrl.found.length === 1, "a rewritten headline is still matched by source URL");
  assert(matchesLedgerRecord(reserved(3, "same", "h"), story("same", "National", "different")), "id alone is enough");
}

// ---------------------------------------------------------------- condition 8
// Two targets sharing one category must not tease the same story twice.
{
  const entries = planSkyboxTeasers({
    targets: [
      { pageNumber: 3, category: "National" },
      { pageNumber: 5, category: "National" },
    ],
    ledger: [],
    candidatesByCategory: {
      National: [story("n1", "National", "पहली"), story("n2", "National", "दूसरी")],
    },
  });
  assert(entries.length === 2, "both National targets get a teaser");
  assert(entries[0].article.id !== entries[1].article.id, "the same story must never fill two teasers");
}

// ---------------------------------------------------------------- condition 9
// Never more teasers than the skybox has slots.
{
  const many = [3, 5, 6, 7, 8].map((pageNumber) => ({ pageNumber, category: `C${pageNumber}` }));
  const entries = planSkyboxTeasers({
    targets: many,
    ledger: [],
    candidatesByCategory: Object.fromEntries(
      many.map((t) => [t.category, [story(`a${t.pageNumber}`, t.category, `खबर ${t.pageNumber}`)]]),
    ),
  });
  assert(entries.length === SKYBOX_TEASER_SLOT_COUNT, "capped at the template's four teaser slots");
}

// --------------------------------------------------------------- condition 10
// A page with no live news at all simply gets no teaser, rather than a badge
// pointing nowhere.
{
  const entries = planSkyboxTeasers({
    targets,
    ledger: [],
    candidatesByCategory: { National: [], International: [] },
  });
  assert(entries.length === 0, "no candidates means no teasers, not empty boxes with page numbers");
}

// --------------------------------------------------------------- condition 11
// Blank headlines are not teasable.
{
  const entries = planSkyboxTeasers({
    targets: [{ pageNumber: 3, category: "National" }],
    ledger: [],
    candidatesByCategory: { National: [story("blank", "National", "   ")] },
  });
  assert(entries.length === 0, "a story with no headline cannot fill a teaser");
}

// --------------------------------------------------------------- condition 12
// Two teasers pointing at the same page must be written as ONE ledger post --
// the portal's save replaces a page's whole row set, so a second post would
// erase the first reservation.
{
  const entries = planSkyboxTeasers({
    targets: [
      { pageNumber: 3, category: "National" },
      { pageNumber: 3, category: "Sports" },
    ],
    ledger: [],
    candidatesByCategory: {
      National: [story("n1", "National", "पहली")],
      Sports: [story("s1", "Sports", "दूसरी")],
    },
  });
  const grouped = groupReservationsByPage(entries);
  assert(grouped.length === 1, "one post per page, not per article");
  assert(grouped[0].pageNumber === 3 && grouped[0].articles.length === 2, "both stories ride the same post");
}

// --------------------------------------------------------------- condition 13
// Already-teased ("existing") entries are never written back as reservations.
{
  const entries = planSkyboxTeasers({
    targets: [{ pageNumber: 3, category: "National" }],
    ledger: [used(3, "already", "पेज 3 की खबर")],
    candidatesByCategory: { National: [story("already", "National", "पेज 3 की खबर")] },
  });
  assert(entries[0].source === "existing", "precondition: this is an existing-page teaser");
  assert(groupReservationsByPage(entries).length === 0, "an existing teaser writes no reservation row");
}

// Existing and reserved stories may be excluded from ordinary front-page
// usage, but remain eligible for the teaser that links to their own page.
{
  const existing = story("existing", "National", "Existing story");
  const held = story("held", "Sports", "Reserved story");
  const entries = planSkyboxTeasers({
    targets: [
      { pageNumber: 3, category: "National" },
      { pageNumber: 4, category: "Sports" },
      { pageNumber: 5, category: "Business" },
    ],
    ledger: [used(3, existing.id, existing.headline), reserved(4, held.id, held.headline)],
    candidatesByCategory: {
      National: [existing],
      Sports: [story("fresh", "Sports", "Fresh story"), held],
      Business: [story("excluded", "Business", "Used elsewhere")],
    },
    canReserveArticle: () => false,
  });
  assert(entries.length === 2, "unrelated excluded stories cannot create new reservations");
  assert(entries[0].article === existing, "existing teaser retains the full live article");
  assert(entries[1].article === held, "regeneration reuses its existing reservation");
}

console.log("skybox teaser plan tests passed");
