import { waitForAllNewspaperFonts,NEWSPAPER_FONT_DEFINITIONS } from "@/engines/FontManager/FontManagerEngine";
import {clearTextMeasurementCache} from "@/engines/TypographyEngine/TextMeasure";
import {printFontBytes} from "./printResources";
let loading: ReturnType<typeof waitForAllNewspaperFonts> | undefined;
/** Keep one successful font load per Sandbox browser session. Failed loads
 * can retry; reopening pages and exporting must not register duplicate faces. */
export function waitForSandboxFonts() {
  if (!loading) loading = waitForAllNewspaperFonts().then(async result => {
    if(result.status!=="loaded"&&typeof FontFace!=="undefined"){
      const missing=new Set(result.diagnostics.filter(f=>!f.loaded).map(f=>f.id));
      await Promise.all(NEWSPAPER_FONT_DEFINITIONS.filter(f=>missing.has(f.id)).map(async f=>{try{const face=new FontFace(f.family,new Uint8Array(await printFontBytes(f.source)).buffer,{weight:String(f.weight),style:f.style||"normal"});document.fonts.add(await face.load());}catch{/* Retain the native diagnostic for genuinely unavailable font bytes. */}}));
      clearTextMeasurementCache();result=await waitForAllNewspaperFonts();
    }
    if (result.status !== "loaded") loading = undefined;
    return result;
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
