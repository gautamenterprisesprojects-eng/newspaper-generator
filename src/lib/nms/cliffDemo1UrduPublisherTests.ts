import {
  CLIFFDEMO1_PAGEMINT_ID,
  CLIFFDEMO1_PUBLISHER_ID,
  URDU_LANGUAGE_MODE,
  isCliffDemo1PublisherIdentity,
  isCliffDemo1PublisherSession,
  isUrduRequest,
} from "./cliffDemo1UrduPublisher";

const assert = (condition: boolean, message: string) => {
  if (!condition) throw new Error(message);
};

assert(CLIFFDEMO1_PAGEMINT_ID === "cliffdemo1", "PageMint id must stay cliffdemo1");
assert(URDU_LANGUAGE_MODE === "urdu", "wizard language value must stay 'urdu'");
assert(
  CLIFFDEMO1_PUBLISHER_ID === "a665f3ad-ea4d-45cd-8fdf-63c3bfa93db1",
  "production cliffdemo1 publisher_id must not drift",
);

assert(isCliffDemo1PublisherIdentity("cliffdemo1"), "username cliffdemo1 is this publisher");
assert(isCliffDemo1PublisherIdentity("CliffDemo1"), "identity match is case-insensitive");
assert(isCliffDemo1PublisherIdentity(CLIFFDEMO1_PUBLISHER_ID), "the uuid identifies cliffdemo1");
assert(!isCliffDemo1PublisherIdentity(""), "empty identity is never a match");

// The isolation contract. These four assertions are the reason the Hindi and
// English engines are safe; if any of them ever fails, Urdu has leaked.
assert(!isCliffDemo1PublisherIdentity("cliffdemo2"), "cliffdemo2 is not the Urdu tenant");
assert(!isCliffDemo1PublisherIdentity("cliffdemo3"), "cliffdemo3 is not the Urdu tenant");
assert(
  !isCliffDemo1PublisherIdentity("9f689666-33b9-40b1-a316-3c5a4b54e707"),
  "cliffdemo2 uuid is not the Urdu tenant",
);
assert(
  !isCliffDemo1PublisherIdentity("91e4a212-5920-4cf5-b5a3-4aa39bdfca5b"),
  "cliffdemo3 uuid is not the Urdu tenant",
);

// All three Cliff demo tenants share the masthead "द क्लिफ न्यूज़", so the
// newspaper name must never be able to select the Urdu pipeline. This is the
// one place cliffDemo3Publisher's shape is deliberately NOT mirrored.
assert(
  !isCliffDemo1PublisherSession({ publisherId: "द क्लिफ न्यूज़" }),
  "the shared Cliff masthead must not identify cliffdemo1",
);
assert(
  !isCliffDemo1PublisherSession({ username: "THE CLIFF NEWS" }),
  "the shared English masthead must not identify cliffdemo1",
);

assert(isCliffDemo1PublisherSession({ publisherId: "cliffdemo1" }), "portal publisherId is enough");
assert(isCliffDemo1PublisherSession({ username: "cliffdemo1" }), "portal username is enough");
assert(!isCliffDemo1PublisherSession({}), "an empty session is never cliffdemo1");

// Language gate: the publisher alone must not turn Urdu on.
assert(
  isUrduRequest({ languageMode: "urdu", publisherId: "cliffdemo1" }),
  "cliffdemo1 + urdu selects the Urdu pipeline",
);
assert(
  !isUrduRequest({ languageMode: "hindi", publisherId: "cliffdemo1" }),
  "cliffdemo1 + hindi must stay on the untouched Hindi engine",
);
assert(
  !isUrduRequest({ languageMode: "english", publisherId: "cliffdemo1" }),
  "cliffdemo1 + english must stay on the untouched English engine",
);
assert(
  !isUrduRequest({ languageMode: "urdu", publisherId: "cliffdemo3" }),
  "another publisher asking for urdu is refused",
);
assert(!isUrduRequest({ languageMode: "urdu" }), "urdu without a publisher is refused");

console.log("cliffdemo1 Urdu gate tests passed");
