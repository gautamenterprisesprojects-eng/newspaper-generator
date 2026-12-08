import { strict as assert } from "node:assert";
import { useEditorStore, loadStoriesForPage } from "./editorStore";
import { composeArticleBox } from "../engines/ArticleComposer/composeArticleBox";
import { keepsIndianFront8BImageFrame } from "../engines/TemplateLayout/EnglishIndianInsidePolicy";
import type { NewswireStory } from "../lib/newswire";

// Real browser font metrics and the popup/upload are checked separately.
Object.defineProperty(globalThis, "document", { configurable: true, value: {
  createElement: () => ({ getContext: () => ({ font: "", measureText(text: string) {
    const size = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 12);
    return { width: text.length*size*.5 };
  } }) }),
} });
const initial = useEditorStore.getState();
const makeStory = (index: number, image: boolean): NewswireStory => {
  const headline = `Officials review development programme in district ${index}`;
  const sentence = "The district administration announced a new programme today. Officials explained the schedule and invited residents to take part. ";
  const body = sentence.repeat(60), imageUrl = image ? `https://example.com/qa-${index}.png` : "";
  const localized = { language: "english" as const, headline, body, shortBody: sentence.repeat(13), mediumBody: sentence.repeat(26), longBody: body, kicker: "", subheadings: [], subheadline: "", caption: "", imageCaption: "", imageUrl, sourceUrl: `https://example.com/news/${index}`, category: "National" };
  return { id: `placeholder-qa-${index}`, category: "National", headline, body, subheadline: "", summary: [], caption: "", imageUrl, imageCaption: "", sourceTitle: "", sourceUrl: localized.sourceUrl, publishedAt: null, localized: { english: localized } };
};
let checks = 0;
try {
  for (const mixed of [false, true]) {
    useEditorStore.setState(initial, true);
    const news = Array.from({ length: 8 }, (_,i) => makeStory(i, mixed && i<3));
    useEditorStore.getState().importNewswireStories("National", news, { templateId: "IndianFront8B", pageKind: "inside", languageMode: "english", bylineName: "QA News", subheadingStyle: { backgroundColor: "#111111", textColor: "#ffffff", borderColor: "#111111", backgroundOpacity: 1 } });
    const state = useEditorStore.getState();assert.equal(state.stories.length,8);
    const restored = loadStoriesForPage(state.document,state.activePageId);
    for (const slot of [2,3,7]) {
      const story=state.stories.find(s=>s.templateStoryNumber===slot)!;assert(story);
      assert.equal(story.imageEnabled,true,`Slot ${slot} must retain its image frame`);
      assert.equal(state.document.stories[story.id].imageSettings.imageEnabled,true);
      assert.equal(state.document.stories[story.id].photo,null,"Do not borrow another article's photo");
      assert(composeArticleBox(story,story.articleData,story.compositionSettings).image,"A clickable photo region must compose");
      assert.equal(restored.find(s=>s.id===story.id)?.imageEnabled,true,"Document reload must retain empty frame");
      const geometry=JSON.stringify({x:story.x,y:story.y,width:story.width,height:story.height,imageHeight:story.imageHeight});
      const others=JSON.stringify(Object.entries(useEditorStore.getState().document.stories).filter(([id])=>id!==story.id));
      useEditorStore.getState().replaceStoryImage(story.id,{name:"Uploaded photo",filename:`replacement-${slot}.png`,size:100,width:800,height:500,source:`https://example.com/upload-${slot}.png`});
      const after=useEditorStore.getState(),object=after.document.stories[story.id];assert(object.photo);assert.equal(after.document.assets[object.photo].source,`https://example.com/upload-${slot}.png`);assert.equal(object.imageSettings.imageEnabled,true);
      const updated=after.stories.find(s=>s.id===story.id)!;assert.equal(JSON.stringify({x:updated.x,y:updated.y,width:updated.width,height:updated.height,imageHeight:updated.imageHeight}),geometry);
      assert.equal(JSON.stringify(Object.entries(after.document.stories).filter(([id])=>id!==story.id)),others);
      checks+=9;
    }
  }
  for (const language of ["english","hindi"]) for (const kind of ["inside","front","editorial"]) for (const id of ["IndianFront8B","IndianFront7B"]) for (const slot of [1,2,3,4,5,6,7,8]) {
    assert.equal(keepsIndianFront8BImageFrame(id,kind,language,slot,2),id==="IndianFront8B" && kind==="inside" && language==="english" && [2,3,7].includes(slot));checks++;
  }
  console.log(JSON.stringify({passed:checks,emptyFrames:true,mixedFeedDoesNotBorrowPhotos:true,replacementWorks:true,documentReloadRetainsFrames:true,otherStoriesUnchanged:true}));
} finally { useEditorStore.setState(initial,true); }
