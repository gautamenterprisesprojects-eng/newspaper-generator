/** Native PageMint composition in a dedicated browser worker. The adapter
 * supplies the DOM-canvas surface the native measurer expects, with every
 * publication face explicitly registered in this worker's own FontFaceSet. */
const scope = globalThis as unknown as { fonts: FontFaceSet; location: Location;
  postMessage: (value: unknown, transfers?: Transferable[]) => void; onmessage: ((event: MessageEvent) => void) | null };
Object.defineProperty(globalThis, "document", { value: {
  fonts: scope.fonts,
  createElement(name: string) { if (name !== "canvas") throw new Error("Unsupported background DOM operation."); return new OffscreenCanvas(300, 150); },
}, configurable: true });

const ready = (async () => {
  if (!scope.fonts || typeof OffscreenCanvas === "undefined") throw new Error("Background font measurement is unavailable.");
  const { NEWSPAPER_FONT_DEFINITIONS } = await import("@/engines/FontManager/FontManagerEngine");
  const {printFontBytes}=await import("./printResources");
  await Promise.all(NEWSPAPER_FONT_DEFINITIONS.map(async font => {
    const url = new URL(font.source, scope.location.origin).href;
    const face = new FontFace(font.family, new Uint8Array(await printFontBytes(url)).buffer, { weight: String(font.weight), style: font.style || "normal" });
    scope.fonts.add(await face.load());
  }));
  const composition = await import("./pageComposition");
  const samples = await import("./sample");
  return { composition, samples, definitions: NEWSPAPER_FONT_DEFINITIONS };
})();
ready.catch(() => {});
async function layoutFontProof(layout: unknown) {
    const { createCanvasFontString } = await import("@/engines/TypographyEngine/TextMeasure");
    const texts = new Map<string, { sample: string; characters: Set<string> }>(), seen = new WeakSet<object>();
    const collect = (object: unknown) => {
      if (!object || typeof object !== "object" || seen.has(object)) return; seen.add(object);
      if (Array.isArray(object)) { object.forEach(collect); return; }
      const item = object as { text?: string; style?: import("@/types/editor").ArticleTextStyle };
      if (typeof item.text === "string" && item.text.trim() && item.style?.fontFamily) {
        const font = createCanvasFontString(item.style.fontFamily, item.style.fontSize, item.style.fontStyle);
        if (!texts.has(font)) texts.set(font, { sample: [...item.text].slice(0, 256).join(""), characters: new Set() });
        for (const character of item.text) texts.get(font)!.characters.add(character);
      }
      Object.values(object).forEach(collect);
    };
    collect(layout);
    const context = new OffscreenCanvas(300, 150).getContext("2d")!;
    return [...texts].map(([font, values]) => {
      const text = values.sample + " " + [...values.characters].join(""); context.font = font; context.textBaseline = "top"; const m = context.measureText(text);
      return { font: context.font, text, width: m.width, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
    });
}

scope.onmessage = event => {
  const request = event.data;
  void (async () => {
    if (request.kind === "read-draft") {
      const { parsePageDraft } = await import("./pageDraft");
      const document = parsePageDraft(JSON.parse(new TextDecoder().decode(request.bytes)), request.publisherId);
      scope.postMessage({ id: request.id, document }); return;
    }
    if (request.kind === "save-draft") {
      if (typeof FileReader === "undefined") throw new Error("NATIVE_FALLBACK: Draft image encoding is unavailable.");
      const { createPageDraft } = await import("./pageDraft");
      const draft = await createPageDraft(request.document, request.publisherId, true);
      scope.postMessage({ id: request.id, draft }); return;
    }
    const engine = await ready;
    if(request.kind==="repair"){
      if(request.pageFit){const {fitArticleGeometry}=await import("./microFit"),result=await fitArticleGeometry(request.document);scope.postMessage({id:request.id,document:result.document,repairs:result.actions,repairIssues:result.issues});return;}
      const {repairLayoutGeometry}=await import("./repairGeometry"),{repairPageComposition}=await import("./repairComposition");
      const geometry=repairLayoutGeometry(request.document),composed=await repairPageComposition(geometry.document);
      scope.postMessage({id:request.id,document:composed.document,repairs:[...geometry.actions,...composed.actions],repairIssues:[...geometry.issues,...composed.issues]});return;
    }
    if (request.kind === "pdf") {
      if (typeof createImageBitmap === "undefined") throw new Error("NATIVE_FALLBACK: Image decoding is unavailable.");
      const { exportEditorialPdf } = await import("./pagePdf");
      let metrics: Awaited<ReturnType<typeof layoutFontProof>> = [];
      const pdf = await exportEditorialPdf(request.document, false, { fontsReady: true, onLayouts: async layouts => { metrics = await layoutFontProof(layouts); } },true,request.preview);
      scope.postMessage({ id: request.id, pdf, metrics }, [pdf.pdfBytes.buffer as ArrayBuffer]); return;
    }
    if (request.kind === "probe") {
      const canvas = new OffscreenCanvas(300, 150), context = canvas.getContext("2d")!;
      const metrics = engine.definitions.map(font => {
        context.font = `${font.style || "normal"} ${font.weight} 16px "${font.family}"`; context.textBaseline = "top";
        const text = "Newspaper news हिन्दी अक्षर जाँच स्वतंत्र राष्ट्रीय", m = context.measureText(text);
        return { font: context.font, text, width: m.width, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent };
      });
      scope.postMessage({ id: request.id, metrics }); return;
    }
    if(request.kind==="inline-sandbox"||request.kind==="inline-wizard"||request.kind==="inline-text"){
      let value;
      if(request.kind==="inline-text"){const {composeSandboxText}=await import("./textBox");value=composeSandboxText(request.element);}
      else if(request.kind==="inline-sandbox")value=engine.composition.composeBoundArticle(request.slot,request.binding);
      else {const {composeArticleBox}=await import("@/engines/ArticleComposer/composeArticleBox");value={story:request.story,layout:composeArticleBox(request.story,request.story.articleData,request.settings)};}
      scope.postMessage({id:request.id,value,metrics:await layoutFontProof([value.layout,...("parts" in value?value.parts.map(p=>p.layout):[])])});return;
    }
    const value = request.kind === "editorial" ? engine.composition.composeBoundArticle(request.slot, request.binding) :
      engine.samples.composeSandboxSample(request.runtime, request.stories, request.language, undefined, undefined, request.sampleScope)[0];
    const metrics = await layoutFontProof(value.layout);
    scope.postMessage({ id: request.id, value, metrics });
  })().catch(error => scope.postMessage({ id: request.id, error: (error as Error).message }));
};
