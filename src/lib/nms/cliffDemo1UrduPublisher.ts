/**
 * cliffdemo1 — the Urdu edition gate.
 *
 * Every Urdu code path in this repo is reached only through the predicates in
 * this file. For any other publisher they return false, the Urdu branch is
 * dead, and the Hindi/English engines run exactly the instructions they ran
 * before Urdu existed. That is the whole isolation contract; nothing else
 * enforces it.
 *
 * Deliberately NOT mirrored from cliffDemo3Publisher: newspaper-name matching.
 * All three Cliff demo tenants (cliffdemo1/2/3) carry the same
 * newspaper_name "द क्लिफ न्यूज़", so a name match cannot tell them apart and
 * would hand Urdu to cliffdemo2 and cliffdemo3 as well. Identity here is the
 * publisher id or the username, never the masthead.
 */

/** PageMint username for the Cliff News Urdu demo tenant. */
export const CLIFFDEMO1_PAGEMINT_ID = "cliffdemo1";

/** Production publisher_id for cliffdemo1 (pagemint1.gautamenterprises.org). */
export const CLIFFDEMO1_PUBLISHER_ID = "a665f3ad-ea4d-45cd-8fdf-63c3bfa93db1";

/** The wizard's language value that selects the Urdu pipeline. */
export const URDU_LANGUAGE_MODE = "urdu";

const normalizeIdentity = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/़/g, "")
    .replace(/[\s_-]+/g, "");

export const isCliffDemo1PublisherIdentity = (value: string) => {
  const normalized = normalizeIdentity(value);
  if (!normalized) return false;
  return (
    normalized === CLIFFDEMO1_PAGEMINT_ID ||
    normalized === normalizeIdentity(CLIFFDEMO1_PUBLISHER_ID)
  );
};

export const isCliffDemo1PublisherSession = (input: {
  publisherId?: string;
  username?: string;
}) =>
  isCliffDemo1PublisherIdentity(input.publisherId ?? "") ||
  isCliffDemo1PublisherIdentity(input.username ?? "");

/** True when the current browser session belongs to cliffdemo1. */
export const isCliffDemo1PortalSession = () => {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return isCliffDemo1PublisherSession({
    publisherId: params.get("publisherId") ?? "",
    username: params.get("username") ?? params.get("publisherUsername") ?? "",
  });
};

/**
 * Whether the Urdu option may be OFFERED at all. Publisher gate only — this
 * decides whether "اردو" appears in the wizard's language list, not whether a
 * given page renders in Urdu.
 */
export const isUrduPipelineAvailable = () => isCliffDemo1PortalSession();

/**
 * Whether a page ACTUALLY renders through the Urdu pipeline. Requires both the
 * publisher gate and an explicit Urdu selection, so a cliffdemo1 session that
 * picks Hindi still gets the untouched Hindi engine.
 */
export const isUrduRenderSession = (languageMode: string | null | undefined) =>
  languageMode === URDU_LANGUAGE_MODE && isUrduPipelineAvailable();

/** Server-side equivalent, for API routes that receive the identity explicitly. */
export const isUrduRequest = (input: {
  languageMode?: string | null;
  publisherId?: string;
  username?: string;
}) =>
  input.languageMode === URDU_LANGUAGE_MODE &&
  isCliffDemo1PublisherSession({ publisherId: input.publisherId, username: input.username });

/**
 * Build the Urdu newswire URL for the current browser session.
 *
 * The Urdu route is publisher-gated server-side and refuses anyone but
 * cliffdemo1 with a 403, so the identity has to travel on the query string.
 * Category names need no translation: URDU_CATEGORIES is the shared
 * NEWSWIRE_CATEGORIES list minus "Dharma", which only Akhand Doot's editorial
 * page uses.
 */
export const buildUrduNewswireUrl = (category: string, limit: number) => {
  const params = typeof window === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(window.location.search);
  const identity =
    params.get("publisherId") ||
    params.get("username") ||
    params.get("publisherUsername") ||
    CLIFFDEMO1_PAGEMINT_ID;

  return `/api/urdu-newswire?category=${encodeURIComponent(category)}&publisherId=${encodeURIComponent(identity)}&limit=${limit}`;
};
