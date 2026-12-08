import { test } from "node:test";
import assert from "node:assert/strict";
import { createSandboxDocument } from "./model";
import { ensurePageSession, withSandboxNewspaperName, type StoryBinding } from "./pageState";
import { sandboxByline } from "./appearance";
import { getFallbackNewswireStories } from "@/lib/newswireFallback";
import { formatByline } from "@/engines/BylineEngine/BylineEngine";

const binding = (): StoryBinding => ({canonicalStoryId:"test",source:getFallbackNewswireStories("National",1)[0],language:"hindi",variant:"auto",edits:{author:"Legacy reporter",agency:"Legacy agency",location:"भोपाल"}});
test("Sandbox byline uses newspaper and place without legacy reporter or agency", () => {
  const b=binding();b.edits!.newspaperName="द क्लिफ न्यूज़";
  assert.equal(formatByline(sandboxByline(b)),"द क्लिफ न्यूज़ • भोपाल");
  b.edits!.location="";assert.equal(formatByline(sandboxByline(b)),"द क्लिफ न्यूज़");
  b.edits!.newspaperName="";assert.equal(formatByline(sandboxByline(b)),"");
});
test("Publisher name seeds all edition pages without overwriting saved overrides or source credits", () => {
  const d=ensurePageSession(createSandboxDocument(),"publisher"),a=binding(),b=binding();
  b.edits!.newspaperName="";
  d.editorial!.assignments={a,b};
  d.editorial!.otherPages=[{id:"other",number:2,layout:createSandboxDocument(),assignments:{c:binding()}}];
  const updated=withSandboxNewspaperName(d,"  PageMint QA  ");
  assert.equal(updated.editorial!.assignments.a.edits!.newspaperName,"PageMint QA");
  assert.equal(updated.editorial!.assignments.b.edits!.newspaperName,"");
  assert.equal(updated.editorial!.otherPages[0].assignments.c.edits!.newspaperName,"PageMint QA");
  assert.equal(updated.editorial!.assignments.a.edits!.author,"Legacy reporter");
  assert.equal(a.edits!.newspaperName,undefined);
  assert.equal(withSandboxNewspaperName(updated,"Another account"),updated);
  assert.equal(withSandboxNewspaperName(d,""),d);
});
