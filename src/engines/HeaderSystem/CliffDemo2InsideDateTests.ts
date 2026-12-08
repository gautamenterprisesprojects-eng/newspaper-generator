import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyNamedInsideHeaderDynamicValues, fitCliffDemo2InsideHeaderDate } from "./HeaderSvgTemplate";

const artwork = readFileSync("public/cliff demo2/inside.svg", "utf8");
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
let cases = 0;
for (const day of days) for (const month of months) {
  const dynamic = applyNamedInsideHeaderDynamicValues(artwork, {
    category: "Glamour", placeAndDate: `BHOPAL,${day} 04 ${month} 2026`, pageNumber: "10",
  })!;
  const fitted = fitCliffDemo2InsideHeaderDate(dynamic);
  assert(fitted.includes(`BHOPAL,${day} 04 ${month} 2026`), "Preserve the complete date");
  assert(fitted.includes('textLength="180" lengthAdjust="spacingAndGlyphs"'));
  assert.equal(fitted.replace(' textLength="180" lengthAdjust="spacingAndGlyphs"', ""), dynamic,
    "Only the date's fit attributes may change");
  assert.equal(fitCliffDemo2InsideHeaderDate(fitted), fitted, "Fitting is idempotent");
  cases++;
}
const other = artwork.replace('matrix(1 0 0 1 617 31.3)', 'matrix(1 0 0 1 600 31.3)');
assert.equal(fitCliffDemo2InsideHeaderDate(other), other, "Other header geometries stay unchanged");
const standard = readFileSync("public/inside-header-live.svg", "utf8");
assert.equal(fitCliffDemo2InsideHeaderDate(standard), standard, "The default header stays unchanged");
console.log({ dateCases: cases, fullDatePreserved: true, otherHeadersUnchanged: true });
