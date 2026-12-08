import assert from "node:assert/strict";
import { findHeaderInkBottom, getCliffDualHeaderBottomRatio, isCliffDualHeaderMaster } from "./CliffDualHeader";
import { createDocument } from "@/engines/DocumentEngine/DocumentEngine";
import { createDefaultHeaderSet, createDefaultPublicationProfile } from "./HeaderDefaults";
import { resolvePageHeader } from "./HeaderResolver";

const width = 200, height = 100;
const pixels = new Uint8ClampedArray(width * height * 4).fill(255);
for (let x = 0; x < width; x++) {
  const i = (70 * width + x) * 4;
  pixels[i] = pixels[i + 1] = pixels[i + 2] = 50;
}
assert.equal(findHeaderInkBottom(pixels, width, height), .72);
pixels[(98 * width + 5) * 4] = 0;
assert.equal(findHeaderInkBottom(pixels, width, height), .72, "Ignore isolated JPEG noise");
assert.equal(findHeaderInkBottom(new Uint8ClampedArray(width * height * 4).fill(255), width, height), 1);
assert.equal(findHeaderInkBottom(new Uint8ClampedArray(width * height * 4), width, height), 1, "Transparent pixels are not ink");
assert.equal(findHeaderInkBottom(new Uint8ClampedArray(0), 0, 0), 1);
const doc = createDocument();
const profile = createDefaultPublicationProfile({ publicationName: "THE CLIFF NEWS" });
const set = createDefaultHeaderSet(profile);
doc.headerSystem = { schemaVersion: 1, publicationProfiles: { [profile.id]: profile }, headerSets: { [set.id]: set },
  activeHeaderSetId: set.id, defaultHeaderSetId: set.id, sectionHeaderSetOverrides: {} };
const page = doc.pages[0];page.pageType = "city";
const before = resolvePageHeader(doc, page.id)!;
page.masterPage = { ...page.masterPage, headerArtworkBottomRatio: .72 };
assert.equal(resolvePageHeader(doc, page.id)!.reservedHeight, before.reservedHeight, "Other layouts ignore this page-local crop");
page.masterPage.id = "cliff-inside-dual-section-969x1531";
assert(isCliffDualHeaderMaster(page.masterPage));
assert.equal(resolvePageHeader(doc, page.id)!.reservedHeight, before.reservedHeight * .72);
assert.equal(getCliffDualHeaderBottomRatio({ ...page.masterPage, headerArtworkBottomRatio: NaN }), 1);
assert.equal(getCliffDualHeaderBottomRatio({ ...page.masterPage, headerArtworkBottomRatio: .1 }), 1);
console.log({ headerInkDetection: "passed", pageLocalReservation: "passed", otherLayoutsUnchanged: true });
