/// <reference lib="esnext" />
/// <reference path="./pdfjs-min.d.ts" />
// Browser side of PDF reading: pdf.js reads the file in its own worker, pdf-doc.ts turns it into blocks and chapters.
// Loaded lazily (await import('./pdf')) so pdf.js stays out of the first page load; the loading follows
// credit-cards-reports src/pdf.ts (minified build, worker copied by scripts/copy-worker.ts, never bundled)
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf.min.mjs';
import { ExtractError, type Extracted } from './model';
import { documentToText, type PdfDoc } from './pdf-doc';

GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', document.baseURI).toString();

export async function extractPdf(bytes: Uint8Array, name: string, front: string, onProgress?: (done: number, all: number) => void): Promise<Omit<Extracted, 'lang'>> {
  const task = getDocument({ data: bytes });
  try {
    return await documentToText((await task.promise) as unknown as PdfDoc, name, front, onProgress);
  } catch (e) {
    if (e instanceof ExtractError) throw e;
    throw new ExtractError('broken');
  } finally {
    void task.destroy();
  }
}
