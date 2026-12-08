from pathlib import Path
p=Path('src/lib/sandbox/compose.worker.ts');s=p.read_text(encoding='utf8')
s=s.replace('postMessage: (value: unknown) => void','postMessage: (value: unknown, transfers?: Transferable[]) => void')
start=s.index('    const { createCanvasFontString }');end=s.index('    scope.postMessage({ id: request.id, value, metrics });',start)
code=s[start:end].replace('    collect(value.layout);','    collect(layout);').replace('    const metrics = [...texts].map','    return [...texts].map')
helper='async function layoutFontProof(layout: unknown) {\n'+code+'}\n'
s=s[:start]+'    const metrics = await layoutFontProof(value.layout);\n'+s[end:]
marker='scope.onmessage = event => {';s=s.replace(marker,helper+'\n'+marker)
needle='''    const engine = await ready;'''
actions='''    if (request.kind === "read-draft") {
      const { parsePageDraft } = await import("./pageDraft");
      const document = parsePageDraft(JSON.parse(new TextDecoder().decode(request.bytes)), request.publisherId);
      scope.postMessage({ id: request.id, document }); return;
    }
    if (request.kind === "save-draft") {
      const { createPageDraft } = await import("./pageDraft");
      const draft = await createPageDraft(request.document, request.publisherId, true);
      scope.postMessage({ id: request.id, draft }); return;
    }
    const engine = await ready;
    if (request.kind === "pdf") {
      const { exportEditorialPdf } = await import("./pagePdf");
      let metrics: Awaited<ReturnType<typeof layoutFontProof>> = [];
      const pdf = await exportEditorialPdf(request.document, false, { fontsReady: true, onLayouts: async layouts => { metrics = await layoutFontProof(layouts); } });
      scope.postMessage({ id: request.id, pdf, metrics }, [pdf.pdfBytes.buffer as ArrayBuffer]); return;
    }'''
assert s.count(needle)==1;s=s.replace(needle,actions);p.write_text(s,encoding='utf8')
