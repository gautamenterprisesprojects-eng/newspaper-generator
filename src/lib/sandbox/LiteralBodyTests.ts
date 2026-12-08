import test from "node:test";
import assert from "node:assert/strict";
import type {ArticleLayoutBodyRegion} from "@/types/editor";
import {retainLiteralBodyEnding} from "./literalBodyCopy";
const body=(text:string)=>({text,wrappedLines:[text],lineCount:1,columns:[{lines:[{text,segments:[{text}]}]}]})as unknown as ArticleLayoutBodyRegion;
test("manual text removes only a synthetic full stop while preserving literal words, paragraphs and bullet marks",()=>{for(const [source,visible]of [['Typed text','Typed text.'],['बिना पूर्ण विराम','बिना पूर्ण विराम ।'],['First\n\nSecond','First Second.'],['• Fact one\n• Fact two','• Fact one • Fact two.']]){const b=body(visible);retainLiteralBodyEnding(b,source);assert.equal(b.text,source);assert.equal(b.columns[0].lines[0].text.replace(/\s+/gu,' '),source.replace(/\s+/gu,' '));assert.ok(!/[.।]\s*$/u.test(b.columns[0].lines[0].segments![0].text));}});
test("literal copy adaptation never removes real punctuation or a truncated source suffix",()=>{for(const [source,visible]of [['Typed text.','Typed text.'],['First sentence. Second sentence.','First sentence.'],['First sentence. Incomplete next sentence','First sentence.']]){const b=body(visible),before=structuredClone(b);retainLiteralBodyEnding(b,source);assert.deepEqual(b,before);}});
