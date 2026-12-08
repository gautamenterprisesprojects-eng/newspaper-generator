"use client";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { NEWSWIRE_CATEGORIES, type ArticleLanguage } from "@/lib/newswire";
import { availableVariants, canonicalStoryId, normalizeLibraryStory, hydrateLibraryStory, libraryThumbnail, filterLibrary, agencyLibraryCategories, loadAgencyLibrary, storyContent, type LibraryStory, type StoryVariant } from "@/lib/sandbox/newsLibrary";
import { sandboxSession } from "@/lib/sandbox/client";
import { sandboxPhotoSource } from "@/lib/sandbox/liveNews";
import styles from "./sandbox.module.css";

type Props = { used?: ReadonlyMap<string, { pageNumber: number; frameId: string }>; onChoose?: (story: LibraryStory, language: ArticleLanguage, variant: StoryVariant) => void; onLocate?: (id: string) => void; disabled?: boolean };
function SandboxNewsLibrary({ used = new Map(), onChoose, onLocate, disabled }: Props) {
  const [language, setLanguage] = useState<ArticleLanguage>("hindi"), [source, setSource] = useState("agency"), [category, setCategory] = useState("");
  const [query, setQuery] = useState(""), [search, setSearch] = useState(""), [stories, setStories] = useState<LibraryStory[]>([]), [loading, setLoading] = useState(false), [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0), [page, setPage] = useState(0), [preview, setPreview] = useState<LibraryStory | null>(null), [variants, setVariants] = useState<Record<string, StoryVariant>>({});
  const [categoryOptions,setCategoryOptions]=useState<string[]>([...NEWSWIRE_CATEGORIES]),[more,setMore]=useState(false);
  const [unavailableCategories, setUnavailableCategories] = useState<string[]>([]);
  const sourceCategories = useMemo(() => source === "agency" ? agencyLibraryCategories(categoryOptions) : categoryOptions, [source, categoryOptions]);
  const modal = useRef<HTMLDialogElement>(null), requestNumber = useRef(0);
  useEffect(()=>{const controller=new AbortController();void fetch("/api/manual-news/categories",{signal:controller.signal}).then(async response=>{if(!response.ok)return;const result=await response.json();if(Array.isArray(result.categories)&&result.categories.every((v:unknown)=>typeof v==="string"))setCategoryOptions(result.categories);}).catch(()=>{});return()=>controller.abort();},[]);
  useEffect(() => { const timer = setTimeout(() => { setSearch(query); setPage(0); }, 200); return () => clearTimeout(timer); }, [query]);
  useEffect(() => {
    const controller = new AbortController(), number = ++requestNumber.current;
    setLoading(true); setError(""); setStories([]); setUnavailableCategories([]);
    void (async () => {
      try {
        let result: LibraryStory[] = [];
        if (source === "agency") {
          // The current delivery API has no cursor; fetch each bounded category once,
          // cache it, and render just one 20-card page. No synthetic story variants.
          const categories = category ? [category] : sourceCategories;
          const loaded = await loadAgencyLibrary(categories, language, controller.signal, refresh > 0, partial => {
            if (number === requestNumber.current && !controller.signal.aborted) setStories(partial);
          });
          result = loaded.stories;
          if (number === requestNumber.current && !controller.signal.aborted) setUnavailableCategories(loaded.unavailableCategories);
        } else {
          const response = await fetch(`/api/manual-news/stories?${new URLSearchParams({ language, category, limit: "20", offset:String(page*20), search })}`, { headers: { Authorization: `Bearer ${sandboxSession().token}` }, signal: controller.signal, cache: "no-store" });
          const value = await response.json(); if (!response.ok) throw new Error(value.error || "My News is unavailable."); result = value.data.map(normalizeLibraryStory);setMore(value.hasMore===true);
        }
        if (number === requestNumber.current && !controller.signal.aborted) setStories([...new Map(result.map(s => [canonicalStoryId(s), s])).values()]);
      } catch (e) { if (!controller.signal.aborted) setError((e as Error).message); }
      finally { if (!controller.signal.aborted && number === requestNumber.current) setLoading(false); }
    })();
    return () => controller.abort();
  }, [language, source, category, refresh, sourceCategories, source==="mine"?page:0, source==="mine"?search:""]);
  useEffect(() => { if (preview) modal.current?.showModal(); else modal.current?.close(); }, [preview]);
  const filtered = useMemo(() => filterLibrary(stories, language, category, search), [stories, language, category, search]);
  const variant = (s: LibraryStory) => variants[canonicalStoryId(s)] || "auto";
  const versions = (s: LibraryStory) => <div className={styles.newsVersions} role="group" aria-label="Story version">{[{ id: "auto", label: "AUTO" }, ...availableVariants(s, language)].map(v => <button key={v.id} aria-pressed={variant(s) === v.id} onClick={e => { e.stopPropagation(); setVariants(old => ({ ...old, [canonicalStoryId(s)]: v.id as StoryVariant })); }}>{v.label}</button>)}</div>;
  return <div className={styles.newsLibrary}>
    <div className={styles.newsSegments} role="group" aria-label="News language">{(["hindi", "english"] as const).map(l => <button key={l} aria-pressed={language === l} onClick={() => {setPage(0);setLanguage(l);}}>{l === "hindi" ? "Hindi" : "English"}</button>)}</div>
    <div className={styles.newsSegments} role="group" aria-label="News source">{[["agency", "Agency News"], ["mine", "My News"]].map(([id, label]) => <button key={id} aria-pressed={source === id} onClick={() => {if(source!==id){setPage(0);setCategory("");setSource(id);}}}>{label}</button>)}</div>
    <label className={styles.field}>Category<select aria-label="News category" value={category} onChange={e => {setPage(0);setCategory(e.target.value);}}><option value="">All Categories</option>{sourceCategories.map(c => <option key={c}>{c}</option>)}</select></label>
    <input aria-label="Search news" placeholder="Search news…" value={query} onChange={e => setQuery(e.target.value)} />
    <button onClick={() => setRefresh(r => r + 1)} disabled={loading}>Refresh News</button>
    {loading ? <p role="status">Loading stories…</p> : error ? <div role="alert">{error}<button onClick={() => setRefresh(r => r + 1)}>Retry</button></div> : filtered.length === 0 ? <p>No stories found.</p> : <p>{filtered.length} stories · {page + 1}/{Math.max(1, Math.ceil(filtered.length / 20))}</p>}
    {unavailableCategories.length ? <p role="status">Some categories are temporarily unavailable: {unavailableCategories.join(", ")}. Available stories are shown. Use Refresh News to retry.</p> : null}
    {(source==="mine"?filtered:filtered.slice(page * 20, (page + 1) * 20)).map(story => { const c = storyContent(story, language)!, id = canonicalStoryId(story), usage = used.get(id); return <article key={id} data-story-id={id} className={`${styles.newsCard} ${usage ? styles.newsUsed : ""}`} draggable={!usage && !disabled && !!onChoose} onDragStart={e => { if (usage || disabled) return e.preventDefault(); e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("application/pagemint-news", JSON.stringify({ story, language, variant: variant(story) })); }}>
      {(story.thumbnailUrl || c.imageUrl || story.imageUrl) ? <img src={story.thumbnailUrl || libraryThumbnail(c.imageUrl || story.imageUrl)} alt="" loading="lazy" decoding="async" /> : null}
      <h3>{c.headline}</h3><p className={styles.newsExcerpt}>{c.subheadline || c.body}</p><small>{story.category} · {story.sourceType === "global" ? "Global Custom" : story.sourceType === "publisher" ? "My News" : "Agency"} · {language}</small>
      {usage ? <button onClick={() => onLocate?.(usage.frameId)}>USED — PAGE {usage.pageNumber}</button> : null}{versions(story)}
      <div className={styles.inline}><button onClick={()=>{void hydrateLibraryStory(story,sandboxSession().token).then(setPreview).catch(e=>setError(e.message));}}>Read More</button>{onChoose && !usage ? <button disabled={disabled} onClick={()=>{void hydrateLibraryStory(story,sandboxSession().token).then(full=>onChoose(full,language,variant(story))).catch(e=>setError(e.message));}}>Select story</button> : null}</div>
    </article>; })}
    <div className={styles.inline}><button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><button disabled={loading||(source==="mine"?!more:(page + 1) * 20 >= filtered.length)} onClick={() => setPage(p => p + 1)}>Next</button></div>
    <dialog ref={modal} className={styles.newsModal} aria-label="Read full story" onCancel={() => setPreview(null)} onClose={() => setPreview(null)}>{preview ? <><button onClick={() => setPreview(null)}>Close</button>{preview.imageUrl ? <img src={sandboxPhotoSource(preview.imageUrl)} alt="" /> : null}<h2>{storyContent(preview, language)?.headline}</h2><p>{storyContent(preview, language)?.subheadline}</p><small>{preview.category} · {preview.sourceType || "agency"} · {language}</small>{versions(preview)}<div className={styles.newsBody}>{(availableVariants(preview, language).find(v => v.id === variant(preview)) || availableVariants(preview, language).at(-1))?.body}</div><p>{(availableVariants(preview, language).find(v => v.id === variant(preview)) || availableVariants(preview, language).at(-1))?.words} words</p></> : null}</dialog>
  </div>;
}

export default memo(SandboxNewsLibrary);
