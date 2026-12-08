import {canonicalSummary,semanticOwner} from "./semanticChildren";
import {storyContent} from "./newsLibrary";
import {regionCopy} from "./regionComposition";
import type {SandboxDocument,SandboxElement} from "./types";
/** Read the existing region owner, including text outside the printed window. */
export function semanticText(document:SandboxDocument,element:SandboxElement):string {
 const role=element.semantic?.role;if(!role)return element.text?.copy??"";
 if(element.semantic?.override!==undefined)return element.semantic.override;
 const owner=semanticOwner(element),binding=owner?document.editorial?.assignments[owner]:undefined;
 if(!binding)return element.text?.copy??"";
 if(role==="inlineSubheading")return binding.generatedSnapshot?.layout.inlineSubheadline?.[element.semantic?.sourceIndex??0]?.text??(Array.isArray(binding.source.summary)?binding.source.summary[element.semantic?.sourceIndex??0]:undefined)??element.text?.copy??"";
 if(role==="bulletin")return regionCopy(binding,"bulletin");
 if(role==="kicker"||role==="strap"||role==="photoCredit"||role==="source")return regionCopy(binding,role);
 const source=storyContent(binding.source,binding.language);
 return role==="insideArticle"?canonicalSummary(binding.source,binding.language):role==="byline"?regionCopy(binding,"byline"):role==="body"?binding.edits?.body??source?.longBody??source?.body??"":binding.edits?.[role as "headline"|"subheadline"|"caption"]??source?.[role as "headline"|"subheadline"|"caption"]??"";
}
