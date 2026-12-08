"use client";
import { useSandboxLanguage } from "@/lib/sandbox/i18n";
export default function SandboxLanguageSwitch(){
 const {language,setLanguage}=useSandboxLanguage();
 return <button type="button" role="switch" aria-checked={language==="hi"} aria-label="हिंदी / English" title="हिंदी / English" onClick={()=>setLanguage(language==="hi"?"en":"hi")}><span lang="hi">हिंदी</span> / <span lang="en">English</span> · <strong>{language==="hi"?"हिंदी":"English"}</strong></button>;
}
