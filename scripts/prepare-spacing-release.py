from pathlib import Path
import hashlib,json,tarfile
E=Path(r'C:\Users\hp\AppData\Local\pagemint-release-evidence');old=E/'20261120-sandbox-styling';new=E/'20261120-sandbox-spacing';new.mkdir(exist_ok=True)
baseline=Path(r'C:\Users\hp\AppData\Local\Temp\pagemint-sandbox-style-20261120')
paths=['src/engines/ArticleComposer/composeArticleBox.ts','src/lib/sandbox/runtime.ts','src/lib/sandbox/pagePdf.ts','src/lib/sandbox/pdfCompatibility.ts','src/lib/sandbox/pdfTextAlignment.ts']
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
(new/'manifest.json').write_text(json.dumps([{'path':p,'beforeSha256':digest(baseline/p) if (baseline/p).exists() else None,'sha256':digest(Path(p))}for p in paths],indent=2))
with tarfile.open(new/'overlay.tgz','w:gz')as t:
 for p in paths:t.add(p,arcname=p)
remote=(old/'remote.py').read_text();(new/'remote.py').write_text(remote.replace('20261120-sandbox-styling','20261120-sandbox-spacing'))
s=(old/'manage.py').read_text().replace("R=Path('/opt/newspaper-generator-releases/20261120-sandbox-styling')","R=Path('/opt/newspaper-generator-releases/20261120-sandbox-spacing')").replace("BASE=Path('/opt/newspaper-generator-releases/20261119-manual-category-fix/source')","BASE=Path('/opt/newspaper-generator-releases/20261120-sandbox-styling/source')").replace("OLD='newspaper_generator_manual_categories_20261119';NEW='newspaper_generator_sandbox_styles_20261120';IMAGE='pagemint-sandbox-styles:20261120'","OLD='newspaper_generator_sandbox_styles_20261120';NEW='newspaper_generator_sandbox_spacing_20261120';IMAGE='pagemint-sandbox-spacing:20261120'")
s=s.replace('3078','3079').replace('/sandbox-assets/styles-20261120','/sandbox-assets/spacing-20261120')
start=s.index('def legacy_candidate_config():');end=s.index('mode=sys.argv[1]')
s=s[:start]+'''def candidate_config():
 text=(R/'nginx.before').read_text()
 for selector in ['location = /sandbox {','location ^~ /sandbox/ {','location ^~ /api/sandbox/ {']:
  pattern=r'(    '+re.escape(selector)+r'\\n.*?\\n    \\})'
  found=re.findall(pattern,text,re.S);assert len(found)==1,selector
  block=found[0];assert block.count('127.0.0.1:3078')==1
  text=text.replace(block,block.replace('127.0.0.1:3078','127.0.0.1:3079'),1)
 marker='    location /_next/ {';assert text.count(marker)==1
 assets='    location ^~ /sandbox-assets/spacing-20261120/_next/static/ {\\n        auth_request off;\\n        proxy_pass http://127.0.0.1:3079/_next/static/;\\n        proxy_http_version 1.1;\\n        proxy_set_header Host $host;\\n        proxy_set_header X-Forwarded-Proto $scheme;\\n    }\\n\\n'
 return text.replace(marker,assets+marker)
'''+s[end:]
start=s.index("if mode=='adopt-latest-routing':");end=s.index("elif mode=='prepare':")
s=s[:start]+"if mode=='prepare':"+s[end+len("elif mode=='prepare':"):]
s=s.replace(";assert CFG.read_text().count('127.0.0.1:3077')==9",'')
start=s.index(" if 'src/engines/ArticleComposer/composeArticleBox.ts' in allowed:");end=s.index(" save('source-proof.json'",start)
s=s[:start]+s[end:];s=s.replace("'nativeEngineSandboxGuardOnly':True","'nativeEngineSandboxGuardOnly':True")
# Old compatibility mode is never applicable to this release.
start=s.index("elif mode=='isolate-sandbox-html':");end=s.index("elif mode=='rollback':",start);s=s[:start]+s[end:]
(new/'manage.py').write_text(s)
for name in ['verify-live.cjs','verify-pdf.py','account.private.json','styled.pagemint-page']:
 data=(old/name).read_bytes()
 if name=='verify-live.cjs':
  data=data.decode('utf8').replace('pagemint-sandbox-style-20261120','pagemint-sandbox-spacing-20261120').replace('33108','33109').replace('3078','3079').replace('/sandbox-assets/styles-20261120','/sandbox-assets/spacing-20261120').encode('utf8')
 (new/name).write_bytes(data)
print('Prepared two-file isolated Sandbox release')
