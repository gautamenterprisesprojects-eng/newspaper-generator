export const encodeUrduPrintCanvas = (canvas: HTMLCanvasElement): Promise<Uint8Array> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error("Unable to encode the Urdu print page."));
        return;
      }
      try {
        resolve(new Uint8Array(await blob.arrayBuffer()));
      } catch (error) {
        reject(error);
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }, "image/png");
  });

// PNG decoding and PDF compression are CPU-heavy at 300 DPI. Keep them off
// the editor thread, and transfer the buffers instead of copying pixel data.
export const buildUrduPagePdf = (
  png: Uint8Array,
  width: number,
  height: number,
): Promise<Uint8Array> => new Promise((resolve, reject) => {
  const worker = new Worker(new URL("./UrduPdf.worker.ts", import.meta.url), { type: "module" });
  const finish = () => { clearTimeout(timer); worker.terminate(); };
  const timer = setTimeout(() => {
    finish();
    reject(new Error("Urdu PDF processing timed out. Please retry."));
  }, 60000);
  worker.onmessage = ({ data }: MessageEvent<{ pdf?: Uint8Array; error?: string }>) => {
    finish();
    if (data.pdf) resolve(data.pdf);
    else reject(new Error(data.error || "Unable to build Urdu PDF."));
  };
  worker.onerror = () => { finish(); reject(new Error("Unable to start Urdu PDF processing.")); };
  worker.postMessage({ png, width, height }, [png.buffer]);
});
