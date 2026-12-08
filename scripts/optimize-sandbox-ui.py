from pathlib import Path
p=Path('src/components/sandbox/SandboxWorkbench.tsx');s=p.read_text(encoding='utf8')
old='const {story,layout,imageSource}=layer.item;return <ArticleBox key={story.id} articleBox={story} layout={layout} selected={false} selectedObjectType="body" interactionEnabled={false} contentMode showCompositionOverlays={false} imageSource={imageSource} onSelect={()=>{}} onSelectObject={()=>{}} onEditObject={()=>{}} onContextMenu={()=>{}} onMove={()=>{}} onResize={()=>{}}/>;'
assert old in s;s=s.replace(old,'return <SandboxArticlePreview key={layer.item.story.id} item={layer.item}/>;')
marker='       {editable?doc.elements.filter';assert s.count(marker)==1;s=s.replace(marker,'      </Layer>\n      <Layer>\n'+marker)
marker=' const structuralView=';assert s.count(marker)==1;s=s.replace(marker,' const usedStories=useMemo(()=>usedStoryMap(doc),[doc.editorial]);\n'+marker)
s=s.replace('used={usedStoryMap(doc)}','used={usedStories}')
old='const selectNews=(story:LibraryStory,language:ArticleLanguage,variant:StoryVariant)=>{setChosenNews({story,language,variant});setPageMode(true);setMode("sample");setNotice("Story selected. Click an Article Frame or use Insert selected story.");};'
new='const selectNews=useCallback((story:LibraryStory,language:ArticleLanguage,variant:StoryVariant)=>{setChosenNews({story,language,variant});setPageMode(true);setMode("sample");setNotice("Story selected. Click an Article Frame or use Insert selected story.");},[]);'
assert old in s;s=s.replace(old,new)
old='const locateNews=(id:string)=>{';assert old in s;s=s.replace(old,'const locateNews=useCallback((id:string)=>{')
old='setSelected([id]);setPageMode(true);setMode("sample");};';assert s.count(old)==1;s=s.replace(old,'setSelected([id]);setPageMode(true);setMode("sample");},[commit]);')
p.write_text(s,encoding='utf8')
p=Path('src/components/sandbox/SandboxNewsLibrary.tsx');s=p.read_text(encoding='utf8').replace('import { useEffect','import { memo, useEffect').replace('export default function SandboxNewsLibrary','function SandboxNewsLibrary');s+='\nexport default memo(SandboxNewsLibrary);\n';p.write_text(s,encoding='utf8')
p=Path('src/lib/sandbox/pagePdf.ts');s=p.read_text(encoding='utf8').replace('import { waitForAllNewspaperFonts } from "@/engines/FontManager/FontManagerEngine";','import { waitForSandboxFonts } from "./fonts";').replace('await waitForAllNewspaperFonts();','await waitForSandboxFonts();');p.write_text(s,encoding='utf8')
