from pathlib import Path
p=Path('src/components/sandbox/SandboxWorkbench.tsx');s=p.read_text(encoding='utf8');s=s.replace('import { composeEditorialPage } from "@/lib/sandbox/pageComposition";','import { useSandboxPreview } from "@/lib/sandbox/useSandboxPreview";')
start=s.index(' const sample=useMemo(');end=s.index(' const usedStories=',start)
s=s[:start]+''' const sampleStories=useMemo(()=>{if(pageMode||!preview.runtime||mode==="structure")return {stories:[] as NewswireStory[],error:""};try{let stories:NewswireStory[]=[];if(livePool?.language===language){const previous=assignmentPool.current;if(previous?.stories!==livePool.stories||previous.language!==language||previous.documentId!==doc.id){liveAssignments.current.clear();assignmentPool.current={stories:livePool.stories,language,documentId:doc.id};}stories=selectSandboxNews(preview.runtime,livePool.stories,language==="hi"?"hindi":"english",liveAssignments.current);liveAssignments.current=new Map(preview.runtime.slots.map((slot,i)=>[slot.id,stories[i].id]));}return {stories,error:""};}catch(e){return {stories:[],error:(e as Error).message};}},[pageMode,preview,mode,livePool,language,doc.id]);
 const previewPlan=useMemo(()=>({document:doc,runtime:preview.runtime,ready:fonts&&(pageMode||mode!=="structure"),editorial:pageMode,language,stories:sampleStories.stories,error:sampleStories.error,cache:sampleCache.current}),[doc,preview,fonts,pageMode,mode,language,sampleStories]);
 const sample=useSandboxPreview(previewPlan);
'''+s[end:]
s=s.replace('aria-busy={busy} className={styles.workbench}','aria-busy={busy||sample.pending} className={styles.workbench}')
needle='    {mode!=="structure"&&(!report.valid||sample.error)?';assert s.count(needle)==1;s=s.replace(needle,'    {sample.pending?<p role="status" className={styles.helper}>{t("Updating preview…")}</p>:null}\n'+needle)
p.write_text(s,encoding='utf8')
p=Path('src/lib/sandbox/sample.ts');s=p.read_text(encoding='utf8').replace('${index+1}','${index+(scope?.indexOffset??0)+1}');p.write_text(s,encoding='utf8')
