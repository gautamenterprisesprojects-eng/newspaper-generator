from pathlib import Path
import json, tempfile
import pymupdf
root=Path(tempfile.gettempdir())/'pagemint-manual-evidence'
results=[]
for name in ['direct-manual.pdf','hindi-manual.pdf']:
    doc=pymupdf.open(root/name)
    text=''.join(page.get_text() for page in doc)
    warnings=pymupdf.TOOLS.mupdf_warnings()
    assert len(doc)==1 and len(text)>100 and chr(0) not in text
    assert not warnings, warnings
    assert ('City approves school services' in text) if name.startswith('direct') else ('नगर' in text and 'AI' in text)
    # Force the renderer to load all composite outlines, in addition to extraction.
    doc[0].get_pixmap(matrix=pymupdf.Matrix(1,1))
    assert not pymupdf.TOOLS.mupdf_warnings()
    results.append({'file':name,'pages':len(doc),'textCharacters':len(text),'embeddedFonts':len({font[0] for font in doc[0].get_fonts()}),'missingGlyphs':0,'parserWarnings':0,'trimBox':list(doc[0].trimbox)})
(root/'pdf-validation.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
