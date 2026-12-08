import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { positionPdfGlyphs } from "./pdfCompatibility";
import type { ArticleLayout } from "@/types/editor";

test("Sandbox PDF retains the native glyphs and applies Indic mark positioning omitted by pdf-lib", async () => {
  const data = new Uint8Array(readFileSync("public/fonts/sandbox-print/NotoSansDevanagari-Regular.ttf"));
  const text = "है। उन्हें परेशान, रेजिडेंशियल";
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(data, { subset: false });
  pdf.addPage([400, 100]).drawText(text, { font, size: 18, x: 20, y: 40 });
  const bytes = await pdf.save();
  const layouts = [{ text, style: { fontFamily: "serif", fontSize: 18 } }] as unknown as ArticleLayout[];
  const fixed = await positionPdfGlyphs(bytes, layouts, [{ id: "test", role: "serif", familyNames: ["PageMint Print"], data }]);
  const result = await PDFDocument.load(fixed), contents = result.getPages()[0].node.Contents() as PDFArray;
  const stream = result.context.lookup(contents.get(0)) as PDFRawStream;
  const operators = new TextDecoder().decode(decodePDFRawStream(stream).decode());
  assert.match(operators, /\] TJ/); assert.match(operators, /-?\d+(?:\.\d+)? Ts/);
  const glyphs = fontkit.create(data).layout(text).glyphs.map(g => g.id.toString(16).padStart(4, "0")).join("").toUpperCase();
  assert.equal([...operators.matchAll(/\[([^\]]+)\] TJ/g)].flatMap(m => [...m[1].matchAll(/<([A-F0-9]+)>/g)].map(g => g[1])).join(""), glyphs);
  assert.match(operators, /\/ActualText <FEFF/);
  assert.doesNotMatch(operators, /NaN|Infinity|\/Image/);
  assert.equal(await positionPdfGlyphs(bytes, [], [{ id: "test", role: "serif", familyNames: ["PageMint Print"], data }]), bytes);
});
