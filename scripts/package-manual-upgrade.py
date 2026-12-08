"""Package a review delta. This script never writes to original source trees."""
from pathlib import Path
import difflib, hashlib, json, shutil, zipfile
candidate=Path(__file__).resolve().parents[1]
integration=candidate.parent/'pagemint-manual-20261119-integration'
destination=Path.home()/'Documents/PageMint-Manual-Upgrade-20261119'
destination.mkdir(exist_ok=True)
sources={
 'generator':(candidate,Path('D:/newspaper_generater')),
 'portal-backend':(integration/'portal-backend',Path.home()/'Documents/newspaper front/backend'),
 'portal-frontend':(integration/'portal-frontend',Path.home()/'Documents/newspaper front/frontend'),
 'news-automation':(integration/'news-automation',Path('D:/news_automation')),
}
manifest=[];patches=[]
allowed_roots={'generator':['src','public','scripts'],'portal-backend':['cmd','internal','migrations_v2','pkg'],'portal-frontend':['src','public'],'news-automation':['config','services','tests','utils','routes']}
allowed_files={'generator':['package.json','package-lock.json','tsconfig.json','next.config.ts','next-env.d.ts'],'portal-backend':['go.mod','go.sum'],'portal-frontend':['package.json','package-lock.json','tsconfig.json','next.config.mjs','next-env.d.ts','postcss.config.mjs','tailwind.config.ts'],'news-automation':['ai-rewrites.js','index.js','package.json','package-lock.json']}
for name,(changed,original) in sources.items():
 files=[p for directory in allowed_roots[name] for p in (changed/directory).rglob('*') if p.is_file()]
 files += [changed/f for f in allowed_files[name] if (changed/f).is_file()]
 for p in sorted(files):
  relative=p.relative_to(changed);before=original/relative;data=p.read_bytes();old=before.read_bytes() if before.is_file() else b''
  if data==old:continue
  target=destination/'changes'/name/relative;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,target)
  digest=lambda b:hashlib.sha256(b).hexdigest()
  manifest.append({'project':name,'path':relative.as_posix(),'action':'modified' if before.is_file() else 'added','expectedOriginalSha256':digest(old) if before.is_file() else None,'candidateSha256':digest(data),'bytes':len(data)})
  if p.suffix in ['.ts','.tsx','.js','.cjs','.py','.css','.go','.sql','.json']:
   try:patches.extend(difflib.unified_diff([line+'\n' for line in old.decode('utf-8').splitlines()],[line+'\n' for line in data.decode('utf-8').splitlines()],fromfile=f'a/{name}/{relative.as_posix()}' if before.is_file() else '/dev/null',tofile=f'b/{name}/{relative.as_posix()}'))
   except UnicodeDecodeError:pass
(destination/'changes.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(destination/'upgrade.patch').write_text(''.join(patches),encoding='utf-8')
for src,name in [(candidate/'MANUAL-SANDBOX-REPORT.md','REPORT.md'),(integration/'ENVIRONMENT.md','ENVIRONMENT.md'),(candidate/'original-safety-check.json','original-safety-check.json'),(candidate/'source-integrity.json','source-integrity.json')]:
 if src.exists():shutil.copy2(src,destination/name)
evidence=destination/'verification';evidence.mkdir(exist_ok=True)
for directory in [candidate.parent/'pagemint-manual-evidence',candidate.parent/'pagemint-sandbox-verification',candidate.parent/'pagemint-sandbox-editing',Path.home()/'AppData/Local/pagemint-sandbox-tests/production-browser']:
 if directory.exists():
  target=evidence/directory.name;target.mkdir(exist_ok=True)
  for p in directory.iterdir():
   if p.is_file() and p.suffix in ['.json','.png','.pdf','.pagemint-page']:shutil.copy2(p,target/p.name)
if (candidate/'manual-draft-regression.log').exists():shutil.copy2(candidate/'manual-draft-regression.log',evidence/'draft-regression.log')
with zipfile.ZipFile(destination/'PageMint-Manual-Upgrade.zip','w',zipfile.ZIP_DEFLATED) as archive:
 for p in sorted(destination.rglob('*')):
  if p.is_file() and p.suffix!='.zip':archive.write(p,p.relative_to(destination))
print(json.dumps({'reviewDirectory':str(destination),'changedFiles':len(manifest),'projects':list(sources),'archiveBytes':(destination/'PageMint-Manual-Upgrade.zip').stat().st_size},indent=2))
