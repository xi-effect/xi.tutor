import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import type { PDFDocumentProxy } from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function loadPdfDocument(source: Blob): Promise<PDFDocumentProxy> {
  const bytes = new Uint8Array(await source.arrayBuffer());
  return pdfjsLib.getDocument({ data: bytes.slice() }).promise;
}
