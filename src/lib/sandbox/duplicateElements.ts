import {newId,pt} from "./model";
import type {SandboxDocument,SandboxElement} from "./types";

const owner=(e:SandboxElement)=>e.article?e.article.parentArticleId:e.image?.ownerArticleId??e.ownerArticleId;
const referenceKeys=new Set(["id","ownerArticleId","parentArticleId","articleGroupId","groupId","slotId","sourceStoryId","canonicalStoryId","sandboxSemanticId"]);
function references<T>(value:T,ids:Map<string,string>,stories=new Map<string,string>()):T {
 if(Array.isArray(value))return value.map(v=>references(v,ids,stories)) as T;
 if(!value||typeof value!=="object")return value;
 return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,typeof v==="string"&&referenceKeys.has(key)?(key==="canonicalStoryId"||key==="sourceStoryId"?stories:ids).get(v)??v:references(v,ids,stories)])) as T;
}
/** Duplicate the selected composition, including private editorial snapshots.
 * An explicit copy has its own local identity; the edition's existing rule
 * against assigning the same library story twice remains unchanged. */
export function duplicateSandboxElements(document:SandboxDocument,selected:readonly string[]){
 const ids=new Set(selected.filter(id=>document.elements.some(e=>e.id===id)));let changed=true;
 while(changed){changed=false;for(const e of document.elements)if(owner(e)&&ids.has(owner(e)!)&&!ids.has(e.id)){ids.add(e.id);changed=true;}}
 const replacements=new Map([...ids].map(id=>[id,newId()])),groups=new Map(document.elements.filter(e=>ids.has(e.id)&&e.groupId).map(e=>[e.groupId!,newId()]));
 const copies=document.elements.filter(e=>ids.has(e.id)).map(e=>{
  const c=references(structuredClone(e),new Map([...replacements,...groups]));c.name+=" copy";c.bounds.x+=pt(4);c.bounds.y+=pt(4);c.locked=false;return c;
 });
 let editorial=document.editorial;
 if(editorial){const assignments={...editorial.assignments};for(const [old,id] of replacements){const binding=editorial.assignments[old];if(!binding)continue;
   const canonical="sandbox-copy:"+id,mapping=new Map([...replacements,...groups]),stories=new Map([[binding.canonicalStoryId,canonical],[binding.source.id,canonical]]);
   const copy=references(structuredClone(binding),mapping,stories);copy.canonicalStoryId=canonical;copy.source.id=canonical;copy.source.canonicalStoryId=canonical;assignments[id]=copy;
  }editorial={...editorial,assignments};}
 return {document:{...document,elements:[...document.elements,...copies],...(editorial?{editorial}:{})},selected:selected.map(id=>replacements.get(id)).filter((id):id is string=>!!id)};
}
