from pathlib import Path
p=Path('src/components/sandbox/SandboxWorkbench.tsx');s=p.read_text(encoding='utf8');s='import { loadSandboxRecovery, saveSandboxRecovery, clearSandboxRecovery } from "@/lib/sandbox/recovery";\n'+s
# Keep the client directive as the first statement.
s=s.replace('"use client";\n','');s='"use client";\n'+s
start=s.index(' useEffect(()=>{try{const raw=localStorage.getItem(localKey)');end=s.index(' useEffect(()=>{const warn=',start)
s=s[:start]+''' useEffect(()=>{let active=true;void loadSandboxRecovery(localKey).then(parsed=>{if(active&&parsed?.document?.updatedAt!==docRef.current.updatedAt&&parsed?.document)setRecovery(parseSandboxDocument(parsed.document));}).catch(()=>{});return()=>{active=false;};},[localKey]);
 useEffect(()=>{if(!dirty||readOnly)return;let active=true;const timer=setTimeout(()=>{void saveSandboxRecovery(localKey,{document:doc,version:savedVersion?{layoutId:savedVersion.layoutId,version:savedVersion.version,id:savedVersion.id}:undefined}).catch(()=>{if(active)setNotice("Local recovery storage is unavailable. Save a Page Draft to keep your changes.");});},500);return()=>{active=false;clearTimeout(timer);};},[doc,dirty,localKey,readOnly,savedVersion]);
'''+s[end:]
s=s.replace('setDirty(false);localStorage.removeItem(localKey);','setDirty(false);void clearSandboxRecovery(localKey).catch(()=>{});')
p.write_text(s,encoding='utf8')
