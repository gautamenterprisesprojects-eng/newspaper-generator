import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { cleanNewswireText, type NewswireStory } from "@/lib/newswire";
import { isCliffDemo1PublisherSession } from "@/lib/nms/cliffDemo1UrduPublisher";
import {
  urduExtractPhotoCaption,
  urduStripPhotoCaption,
  urduTrimToNearestFullStop,
} from "@/engines/Urdu/UrduText";

/**
 * Urdu newswire — cliffdemo1 only.
 *
 * A separate route rather than a language branch inside /api/newswire, for a
 * reason that is not stylistic: that route's ArticleLanguage is
 * "hindi" | "english", toRequestedArticleLanguage returns null for anything
 * else, and getLanguageRecord then reads record.ui_hindi / record.article.hindi.
 * Urdu records carry neither — they carry ui_urdu — so pointing the existing
 * route at language=urdu returns empty stories with success:true rather than
 * an error. Silent blank pages, which is the worst failure mode available here.
 *
 * What is deliberately COPIED from that route rather than imported: the retry
 * budget, the per-attempt deadline and the over-fetch. Those numbers were
 * measured against this same upstream and the reasoning is written up at
 * length there. Copying means this file can never change that one.
 */

export const runtime = "nodejs";

const DEFAULT_API_BASE_URL = "https://api.gautamenterprises.org";

/** Categories the Urdu feed actually serves. Verified live 2026-09-22. */
export const URDU_CATEGORIES = [
  "Madhya Pradesh",
  "National",
  "International",
  "Business",
  "Sports",
  "Entertainment",
  "Health",
] as const;

export type UrduCategory = (typeof URDU_CATEGORIES)[number];

export const isUrduCategory = (value: string): value is UrduCategory =>
  (URDU_CATEGORIES as readonly string[]).includes(value);

/**
 * A NewswireStory carrying Urdu copy.
 *
 * `language` is left unset on purpose. The shared ArticleLanguage union is
 * "hindi" | "english", and widening it would make every existing switch on it
 * silently accept Urdu and fall through to its English branch. Urdu-ness
 * travels on this marker and on the page's language mode instead, so
 * src/lib/newswire.ts needs no edit at all.
 */
export type UrduNewswireStory = NewswireStory & { urduSource: true };

type UrduUi = {
  title?: string;
  secondary_headline?: string;
  subheadings?: unknown;
  image_caption?: string;
  place_name?: string;
  state?: string;
  district?: string;
  short_100?: string;
  medium_300?: string;
  long_500?: string;
  provider?: string;
  source?: string;
  category?: string;
  image_url?: string | null;
};

type UrduDeliveryRecord = {
  id?: string | number;
  news_id?: string | number;
  slug?: string;
  category?: string;
  published_at?: string;
  updated_at?: string;
  uploaded?: string;
  image_link?: string | null;
  image_url?: string | null;
  media?: { image_link?: string | null; image_source?: string | null };
  source?: { title?: string; url?: string; fetched_at?: string };
  feed_source?: string;
  ui_urdu?: UrduUi;
  title?: string;
  secondary_headline?: string;
  subheadings?: unknown;
  image_caption?: string;
  place_name?: string;
  short_100?: string;
  medium_300?: string;
  long_500?: string;
  language?: string;
};

const getString = (...values: unknown[]) => {
  for (const value of values) {
    const cleaned = cleanNewswireText(value);
    if (cleaned) return cleaned;
  }
  return "";
};

const getList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => cleanNewswireText(entry)).filter(Boolean).slice(0, 6);
};

const getApiKey = () =>
  process.env.NEWSWIRE_API_KEY || process.env.NEWS_AUTOMATION_API_KEY || "";

export const normalizeUrduRecord = (
  record: UrduDeliveryRecord,
  fallbackCategory: string,
): UrduNewswireStory | null => {
  const ui = record.ui_urdu ?? {};

  // ui_urdu first, then the mirrored top-level fields. Unlike the Hindi route
  // there is no `article` or `raw_articles_by_language` block on these records.
  const headline = getString(ui.title, record.title);
  const rawShort = getString(ui.short_100, record.short_100);
  const rawMedium = getString(ui.medium_300, record.medium_300);
  const rawLong = getString(ui.long_500, record.long_500);

  if (!headline || !(rawShort || rawMedium || rawLong)) return null;

  const summary = getList(ui.subheadings ?? record.subheadings);
  const shortBody = urduTrimToNearestFullStop(urduStripPhotoCaption(rawShort || rawMedium || rawLong), 250);
  const mediumBody = urduTrimToNearestFullStop(urduStripPhotoCaption(rawMedium || rawLong || rawShort), 500);
  const longBody = urduTrimToNearestFullStop(urduStripPhotoCaption(rawLong || rawMedium || rawShort), 1000);

  const caption = getString(
    ui.image_caption,
    record.image_caption,
    urduExtractPhotoCaption(rawLong || rawShort),
  );
  const imageUrl = getString(record.image_url, record.image_link, record.media?.image_link, ui.image_url);
  // `record.source.title` is the ORIGINAL ARTICLE'S OWN TITLE, not an agency
  // name — measured across the live feed, it was byte-identical to the Urdu
  // headline in 20 of 20 stories. Preferring it put the headline back on the
  // page a second time as the byline, one small row above the photograph.
  // The agency actually lives in ui_urdu.source ("GE News Hub report");
  // feed_source is empty on every Urdu record checked.
  const sourceTitle = getString(ui.source, record.feed_source);

  return {
    id: String(record.id ?? record.news_id ?? record.slug ?? randomUUID()),
    urduSource: true,
    category: getString(ui.category, record.category, fallbackCategory),
    headline,
    kicker: getString(ui.secondary_headline, record.secondary_headline) || undefined,
    subheadline: summary[0] ?? "",
    summary,
    body: longBody || mediumBody || shortBody,
    shortBody,
    mediumBody,
    longBody,
    caption,
    imageCaption: caption,
    imageUrl,
    place: getString(ui.place_name, record.place_name),
    sourceTitle,
    sourceUrl: getString(record.source?.url),
    publishedAt: record.uploaded ?? record.published_at ?? record.updated_at ?? null,
  };
};

const FRESHNESS_WINDOW_MS = 24 * 60 * 60 * 1000;

const servedIds = new Map<string, number>();

/**
 * Pick `limit` fresh stories, preferring ones this process has not served.
 *
 * Shaped like the Hindi route's selectFreshUnusedRandom, but without the hard
 * filtering it can afford. The Urdu pool is genuinely tiny: measured live on
 * 2026-09-22, all seven categories together held 35 unique stories — Business
 * and Sports 2 each — against 50 for Hindi National alone. Filtering that hard
 * would routinely return nothing, so freshness is a preference here and the
 * result is topped up from already-served stories rather than coming back
 * short. A page with a repeated story beats a page with a hole in it.
 */
export const selectUrduStories = (records: UrduNewswireStory[], limit: number) => {
  const cutoff = Date.now() - FRESHNESS_WINDOW_MS;
  const isFresh = (story: UrduNewswireStory) => {
    if (!story.publishedAt) return false;
    const at = new Date(story.publishedAt).getTime();
    return Number.isFinite(at) && at >= cutoff;
  };

  const fresh = records.filter(isFresh);
  const pool = fresh.length > 0 ? fresh : records;

  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const unused = shuffled.filter((story) => !servedIds.has(story.id));
  const used = shuffled
    .filter((story) => servedIds.has(story.id))
    .sort((a, b) => (servedIds.get(a.id) ?? 0) - (servedIds.get(b.id) ?? 0));

  const picked = [...unused, ...used].slice(0, limit);
  picked.forEach((story) => servedIds.set(story.id, Date.now()));
  return { picked, freshCount: fresh.length, poolCount: records.length };
};

/**
 * 40s, not the Hindi route's 25s.
 *
 * Measured against this upstream while the Urdu pool was filling: a single
 * category took 19.9s for 241KB, and the front page asks for five at once. At
 * 25s each attempt aborted mid-body — HTTP 200, no payload — and every
 * category 502'd with nothing actually wrong upstream.
 *
 * 60s rather than 40s because the pool keeps growing and the biggest category
 * is the slowest; combined with the reduced upstream limit below, a cold
 * category lands around 40s, so this leaves real headroom without letting a
 * genuinely dead request hang forever.
 */
const UPSTREAM_TIMEOUT_MS = 60000;
const UPSTREAM_MAX_ATTEMPTS = 2;

/**
 * Short-lived cache of each category's upstream pool.
 *
 * The front page asks for five categories at once. Each ask pulls the
 * upstream's whole pool (limit=50, ~500KB), and five of those in flight
 * together pushed every one past the 25s deadline: the abort landed
 * mid-body, `response.json()` rejected, and the route reported
 * "attempt 1: 200; attempt 2: 200" — a 200 that still failed, because the
 * status was fine and the body never arrived. Generation then fell back to
 * "live newswire unavailable" with nothing wrong upstream.
 *
 * A short TTL fixes the cause rather than the symptom. The Urdu pool is ~35
 * stories across all seven categories and refreshes on the hour, so re-asking
 * the upstream for the same category seconds later buys nothing.
 */
const POOL_TTL_MS = 10 * 60_000;
const poolCache = new Map<string, { at: number; records: UrduDeliveryRecord[] }>();
/** In-flight requests, so five concurrent asks for one category make one call. */
const inFlight = new Map<string, Promise<UrduDeliveryRecord[] | null>>();

/**
 * Upstream calls run ONE AT A TIME.
 *
 * The front page asks for five categories at once, and this upstream throttles
 * concurrent callers hard: measured, one category alone answered in 19.9s,
 * while five together could not finish a body inside 40s each — every one
 * aborted and 502'd with nothing wrong at the far end. Raising the deadline
 * only moved the wall (80s, same failure).
 *
 * A queue trades wall-clock for reliability: five categories take about 100s
 * cold instead of failing outright, and the pool cache above makes every
 * generation after the first immediate. The Hindi route is left alone — it has
 * its own budget, tuned against its own much larger pool.
 */
let upstreamQueue: Promise<unknown> = Promise.resolve();
const queueUpstream = <T,>(task: () => Promise<T>): Promise<T> => {
  const run = upstreamQueue.then(task, task);
  upstreamQueue = run.then(() => undefined, () => undefined);
  return run;
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const category = params.get("category") ?? "National";
  const limit = Math.max(1, Math.min(50, Number(params.get("limit")) || 6));

  // Publisher gate. Urdu belongs to cliffdemo1 alone, and anyone else gets a
  // flat refusal rather than a quietly empty list, so a mis-wired caller is
  // immediately obvious instead of rendering blank boxes.
  const identity = {
    publisherId: params.get("publisherId") ?? "",
    username: params.get("username") ?? params.get("publisherUsername") ?? "",
  };
  if (!isCliffDemo1PublisherSession(identity)) {
    return NextResponse.json(
      { success: false, error: "Urdu newswire is available to cliffdemo1 only." },
      { status: 403 },
    );
  }

  if (!isUrduCategory(category)) {
    return NextResponse.json(
      {
        success: false,
        error: `The Urdu feed does not carry '${category}'. Available: ${URDU_CATEGORIES.join(", ")}`,
      },
      { status: 400 },
    );
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return NextResponse.json(
      { success: false, data: [], error: "NEWSWIRE_API_KEY is not configured." },
      { status: 503 },
    );
  }

  const baseUrl = process.env.NEWSWIRE_API_BASE_URL || DEFAULT_API_BASE_URL;
  const upstreamUrl = new URL("/api/v1/delivery/news", baseUrl);
  upstreamUrl.searchParams.set("language", "urdu");
  upstreamUrl.searchParams.set("category", category);
  /**
   * Ask for a little more than the caller needs — NOT the whole pool.
   *
   * This asked for 50 while the Urdu pool was ~35 stories in total, which cost
   * nothing. The pool has since grown and the cost is now severe: measured on
   * Madhya Pradesh, the response scales at roughly 35KB and 3.5s per record —
   *
   *     limit=10 -> 356KB,  37s
   *     limit=20 -> 699KB,  65s
   *     limit=30 -> 1057KB, 105s
   *     limit=50 -> 1294KB, over 120s
   *
   * At 50 the biggest category could not answer inside any sane deadline. A
   * handful over what the page asks for keeps the payload near 400KB and still
   * leaves selectUrduStories a real choice to make.
   */
  const upstreamLimit = Math.min(18, Math.max(10, limit + 4));
  upstreamUrl.searchParams.set("limit", String(upstreamLimit));

  const errors: string[] = [];

  const cached = poolCache.get(category);
  const fresh = cached && Date.now() - cached.at < POOL_TTL_MS ? cached.records : null;

  const fetchPool = async (): Promise<UrduDeliveryRecord[] | null> => {
    for (let attempt = 1; attempt <= UPSTREAM_MAX_ATTEMPTS; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
      try {
        const response = await fetch(upstreamUrl, {
          headers: { "x-api-key": apiKey },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          errors.push(`attempt ${attempt}: HTTP ${response.status}`);
          continue;
        }
        // Read the body inside the same deadline, and say so plainly when it
        // is the BODY that failed rather than the status — reporting
        // response.status here is what produced the useless "attempt 1: 200".
        let payload: { success?: boolean; data?: UrduDeliveryRecord[]; error?: unknown } | null = null;
        try {
          payload = await response.json();
        } catch (bodyError) {
          errors.push(
            `attempt ${attempt}: HTTP 200 but the body did not arrive within ${UPSTREAM_TIMEOUT_MS}ms (${
              bodyError instanceof Error ? bodyError.name : "parse failed"
            })`,
          );
          continue;
        }
        if (payload?.success === false || !Array.isArray(payload?.data)) {
          errors.push(`attempt ${attempt}: ${getString(payload?.error) || "no data array"}`);
          continue;
        }
        return payload.data;
      } catch (error) {
        errors.push(`attempt ${attempt}: ${error instanceof Error ? error.message : "request failed"}`);
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  };

  let records = fresh;
  if (!records) {
    let pending = inFlight.get(category);
    if (!pending) {
      pending = queueUpstream(fetchPool).finally(() => inFlight.delete(category));
      inFlight.set(category, pending);
    }
    records = await pending;
    if (records) poolCache.set(category, { at: Date.now(), records });
  }

  if (records) {
    {
      const payload = { data: records };
      const normalized = payload.data
        .map((record) => normalizeUrduRecord(record, category))
        .filter((story): story is UrduNewswireStory => story !== null);

      const { picked, freshCount, poolCount } = selectUrduStories(normalized, limit);

      return NextResponse.json({
        success: true,
        data: picked,
        meta: {
          category,
          language: "urdu",
          count: picked.length,
          requested: limit,
          // The caller needs to know it was under-served. The Urdu pool is
          // small enough that a page can legitimately ask for more stories
          // than exist, and a page that silently renders half-empty is the
          // failure this field exists to prevent.
          short: picked.length < limit,
          poolCount,
          freshCount,
          withImage: picked.filter((story) => story.imageUrl).length,
          baseUrl,
        },
      });
    }
  }

  return NextResponse.json(
    { success: false, data: [], error: errors.join("; ") || "Urdu news API request failed." },
    { status: 502 },
  );
}
