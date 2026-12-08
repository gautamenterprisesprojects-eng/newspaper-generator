import {storyBulletins} from "./bulletins";
import {storyContent} from "./newsLibrary";
import type {StoryBinding} from "./pageState";

export async function requestSandboxBulletins(input:{token:string;canonicalStoryId:string;language:"hindi"|"english";headline:string;signal:AbortSignal}){
 if(!input.token)throw Error("Sign in through your PageMint dashboard.");
 const response=await fetch("/api/sandbox/bulletins",{method:"POST",headers:{Authorization:`Bearer ${input.token}`,"Content-Type":"application/json"},body:JSON.stringify({canonicalStoryId:input.canonicalStoryId,language:input.language}),signal:input.signal});
 const value=await response.json();if(!response.ok)throw Error(value.error||value.message||"Bulletins are unavailable. Your manual points are unchanged.");
 const points=storyBulletins(value.bulletins,input.language,input.headline);
 if(!points.length)throw Error("No supported automatic bulletin points were available. Your manual points are unchanged.");
 return points;
}
/** Store fresh source metadata while preserving the current page's visible copy.
 * The generated suggestion replaces that copy only after Apply is clicked. */
export function withGeneratedBulletinSource(binding:StoryBinding,points:string[]):StoryBinding {
 const visible=binding.bulletinOverrides??storyContent(binding.source,binding.language)?.bulletins??[];
 const source=structuredClone(binding.source),content=storyContent(source,binding.language);
 if(content)content.bulletins=[...points];if(source.language===binding.language)source.bulletins=[...points];
 return {...binding,source,bulletinOverrides:[...visible]};
}
