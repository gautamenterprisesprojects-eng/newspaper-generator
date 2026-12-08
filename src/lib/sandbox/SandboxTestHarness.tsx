import {composeEditorialPage as phase3ComposeEditorialPage} from "../../../scripts/phase3-page";
import {colorHeadlineWords} from "./appearance";
import {sandboxBodyColumns,snapSandboxPhoto} from "./photoSnap";
import {layoutFrameTextBlock} from "@/engines/FrameLayout/FrameLayoutEngine";
import * as NewspaperStyle from "./newspaperStyle";
import * as PhotoReplacement from "./photoReplacement";
import {composeBoundArticle as previousComposeBoundArticle} from "./previousPageComposition";
import * as RegionAPI from "./regions";
import { regionCompositionStats } from "./regionComposition";
import { composeArticleBox as previousComposeArticleBox } from "./previousComposeArticleBox";
import React from "react";
import Konva from "konva";
import { sandboxBackgroundDiagnostics } from "./backgroundComposition";
import { composeCachedBoundArticle } from "./pageComposition";
import { sandboxCompositionKey, clearSandboxFitCache } from "./compositionCache";
import { loadSandboxRecovery, saveSandboxRecovery, clearSandboxRecovery } from "./recovery";
import { composeBoundArticle as baselineComposeBoundArticle } from "./pageComposition";
import { measureTextInkMetrics } from "@/engines/TypographyEngine/TextMeasure";
import { createRoot } from "react-dom/client";
import SandboxWorkbench from "@/components/sandbox/SandboxWorkbench";
import { compileLayout } from "./compiler";
import { createArticleGrid, createElement, createSandboxDocument, pt } from "./model";
import { composeSandboxSample } from "./sample";
import { useEditorStore } from "@/store/editorStore";
import { getFallbackNewswireStories } from "@/lib/newswireFallback";
import { generatePrintPDF } from "@/engines/PrintPDFEngine/PrintPDFEngine";
import { NEWSPAPER_FONT_DEFINITIONS } from "@/engines/FontManager/FontManagerEngine";
import { createStoryObjectFromFrame } from "@/engines/DocumentEngine/DocumentEngine";
import "@/app/globals.css";
import { autoFitLayout, randomSandboxLayout } from "./autoLayout";
import { validateLayout } from "./validator";
import { compileSandboxPreview } from "./preview";
import { prepareSandboxNews, sandboxPhotoSource, selectSandboxNews } from "./liveNews";
import { composeArticleBox } from "@/engines/ArticleComposer/composeArticleBox";
import { composeEditorialPage } from "./pageComposition";
import { placeLibraryStory } from "./storyPlacement";
import { bindStory, usedStoryMap } from "./pageState";
import { createPageDraft, parsePageDraft, readPageDraft } from "./pageDraft";
import { exportEditorialPdf } from "./pagePdf";
import NewsIntakeConsole from "@/components/sandbox/NewsIntakeConsole";
import PublicNewsSubmission from "@/components/sandbox/PublicNewsSubmission";

const document=createSandboxDocument();document.name="Sandbox browser fixture";document.elements=createArticleGrid(document,2,3);
const root=createRoot(window.document.getElementById("root")!);
root.render(<SandboxWorkbench initialDocument={document} onClose={()=>{}} onSaved={()=>{}}/>);
Object.assign(window,{SandboxTests:{
  composeArticleBox,previousComposeArticleBox,layoutFrameTextBlock,phase3ComposeEditorialPage,colorHeadlineWords,sandboxBodyColumns,snapSandboxPhoto,
  composeEditorialPage,placeLibraryStory,bindStory,usedStoryMap,createPageDraft,parsePageDraft,readPageDraft,exportEditorialPdf,
  showIntake(admin=false){root.render(<NewsIntakeConsole admin={admin} onClose={()=>{}}/>);},
  showPublic(token:string){root.render(<PublicNewsSubmission token={token}/>);},
  textInkBottom(block:import("@/types/editor").ArticleLayoutTextBlock) {return Math.max(...block.lineBoxes.map(line=>{const ink=measureTextInkMetrics({text:line.text,...line.style});return ink?line.y+line.style.fontSize*line.style.lineHeight/2+(ink.fontAscent-ink.fontDescent)/2+ink.actualDescent:line.y+line.height;}));},
  compileLayout,compileSandboxPreview,prepareSandboxNews,sandboxPhotoSource,selectSandboxNews,getFallbackNewswireStories,createSandboxDocument,createArticleGrid,createElement,composeSandboxSample,pt,autoFitLayout,randomSandboxLayout,validateLayout,
  show(document:ReturnType<typeof createSandboxDocument>){root.render(<SandboxWorkbench key={document.id} initialDocument={document} onClose={()=>{}} onSaved={()=>{}}/>);},
  generateLive(document:ReturnType<typeof createSandboxDocument>,pool:Parameters<typeof selectSandboxNews>[1],language:"hindi"|"english"){const runtime=compileLayout(document),selected=selectSandboxNews(runtime,pool,language);useEditorStore.getState().importNewswireStories("National",selected,{sandboxRuntime:runtime,pageKind:runtime.pageKind,languageMode:language,bylineName:"",subheadingStyle:{backgroundColor:"#111111",textColor:"#ffffff",borderColor:"#111111",backgroundOpacity:1}});return {runtime,selectedIds:selected.map(s=>s.id),stories:useEditorStore.getState().stories.filter(s=>s.compositionSettings.sandbox).map(story=>({story,layout:composeArticleBox(story,story.articleData,story.compositionSettings)}))};},
  roundtrip(){const state=useEditorStore.getState(),page=state.activePageId;const before=JSON.stringify(state.stories.map(s=>s.compositionSettings.sandbox));state.addEditionPage("end");state.setActivePage(useEditorStore.getState().document.pages.at(-1)!.id);useEditorStore.getState().setActivePage(page);return {before,after:JSON.stringify(useEditorStore.getState().stories.map(s=>s.compositionSettings.sandbox))};},
  generate(){const d=createSandboxDocument();d.elements=createArticleGrid(d,2,2);const runtime=compileLayout(d);const stories=getFallbackNewswireStories("National",8);useEditorStore.getState().importNewswireStories("National",stories,{sandboxRuntime:runtime,pageKind:"inside",languageMode:"hindi",bylineName:"Test reporter",subheadingStyle:{backgroundColor:"#111111",textColor:"#ffffff",borderColor:"#111111",backgroundOpacity:1}});const state=useEditorStore.getState();return {runtime,stories:state.stories,page:state.document.pages.find(p=>p.id===state.activePageId),objects:state.stories.map(s=>createStoryObjectFromFrame(s))};},
  async pdf(){const runtime=compileLayout(document);const items=composeSandboxSample(runtime);const fonts=await Promise.all(NEWSPAPER_FONT_DEFINITIONS.filter(f=>f.role==="serif"||f.role==="sans"||f.role==="englishBody").map(async f=>({id:f.id,role:f.pdfRole,familyNames:[f.family,f.cssFamily],data:new Uint8Array(await(await fetch(f.source)).arrayBuffer())})));const result=await generatePrintPDF({pages:[{width:runtime.pageMaster.width*72,height:runtime.pageMaster.height*72,articles:items.map(i=>({articleBox:i.story,layout:i.layout}))}],fonts});return {bytes:result.pdfBytes.length,pageCount:result.pageCount,preflight:result.preflight};},
}});
Object.assign(window,{SandboxPerf:{Konva,baselineComposeBoundArticle,sandboxBackgroundDiagnostics,composeCachedBoundArticle,sandboxCompositionKey,clearSandboxFitCache,loadSandboxRecovery,saveSandboxRecovery,clearSandboxRecovery}});

Object.assign(window,{SandboxRegions:{...RegionAPI,regionCompositionStats,previousComposeBoundArticle}});

Object.assign(window,{SandboxNewspaper:{...NewspaperStyle,...PhotoReplacement}});
