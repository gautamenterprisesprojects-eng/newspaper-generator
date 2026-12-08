import { PDFDocument } from "pdf-lib";

const workerScope = self as unknown as {
  onmessage: (event: MessageEvent<{ png: Uint8Array; width: number; height: number }>) => void;
  postMessage: (data: { pdf: Uint8Array } | { error: string }, transfer?: Transferable[]) => void;
};

workerScope.onmessage = async ({ data: { png, width, height } }) => {
  try {
    const document = await PDFDocument.create();
    const image = await document.embedPng(png);
    document.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    const pdf = await document.save({ useObjectStreams: false });
    workerScope.postMessage({ pdf }, [pdf.buffer]);
  } catch (error) {
    workerScope.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
