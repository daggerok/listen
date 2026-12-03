/// <reference lib="esnext" />
/// <reference path="./pdfjs-min.d.ts" />
// Browser side of PDF reading: pdf.js reads the file in its own worker, pdf-doc.ts turns it into blocks and chapters.
// Loaded lazily (await import('./pdf')) so pdf.js stays out of the first page load; the loading follows
// credit-cards-reports src/pdf.ts (minified build, worker copied by scripts/copy-worker.ts, never bundled).
// Pictures: the image boxes come from the page's operator list, a page with kept boxes is drawn once at SCALE and each
// box is cut out as a JPEG (pdf-images.ts holds the rules)
import { getDocument, GlobalWorkerOptions, OPS } from 'pdfjs-dist/build/pdf.min.mjs';
import { ExtractError, type Extracted, type Figure } from './model';
import { documentToText, type PdfDoc, type PdfPage, type Pictures, type Progress } from './pdf-doc';
import { imageBoxes, toPixels, type Box, type Ops } from './pdf-images';

GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', document.baseURI).toString();

const SCALE = 2; // device pixels per point: sharp on a retina screen, about 1200 px for a full-width picture
const MAX_SIDE = 2400;
const ops: Ops = {
  save: OPS.save, restore: OPS.restore, transform: OPS.transform,
  paintFormXObjectBegin: OPS.paintFormXObjectBegin, paintFormXObjectEnd: OPS.paintFormXObjectEnd,
  images: [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageXObjectRepeat],
};

type Viewport = { width: number; height: number; transform: number[] };
type RenderPage = Omit<PdfPage, 'getViewport'> & {
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>;
  getViewport(o: { scale: number }): Viewport;
  render(o: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: Viewport }): { promise: Promise<void> };
};

const jpeg = (c: HTMLCanvasElement): Promise<Blob | null> => new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));

function pictures(doc: { getPage(n: number): Promise<unknown> }): Pictures {
  return {
    async boxes(page) {
      const list = await (page as RenderPage).getOperatorList();
      return imageBoxes(list.fnArray, list.argsArray, ops);
    },
    async cut(n, boxes: Box[]) {
      const page = (await doc.getPage(n)) as RenderPage;
      const vp = page.getViewport({ scale: SCALE });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return boxes.map(() => null);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
      const out: Array<Figure | null> = [];
      for (const b of boxes) {
        const r = toPixels(vp.transform, b);
        const x = Math.max(0, Math.floor(r.x));
        const y = Math.max(0, Math.floor(r.y));
        const w = Math.min(canvas.width - x, Math.ceil(r.w));
        const h = Math.min(canvas.height - y, Math.ceil(r.h));
        if (w < 8 || h < 8) { out.push(null); continue; }
        const k = Math.min(1, MAX_SIDE / Math.max(w, h));
        const piece = document.createElement('canvas');
        piece.width = Math.round(w * k);
        piece.height = Math.round(h * k);
        piece.getContext('2d')?.drawImage(canvas, x, y, w, h, 0, 0, piece.width, piece.height);
        const img = await jpeg(piece);
        out.push(img ? { img, w: Math.round(w / SCALE), h: Math.round(h / SCALE) } : null);
      }
      canvas.width = 0; // frees the page bitmap at once (Safari keeps canvases around)
      return out;
    },
  };
}

export async function extractPdf(bytes: Uint8Array, name: string, front: string, onProgress?: Progress): Promise<Omit<Extracted, 'lang'>> {
  const task = getDocument({ data: bytes });
  try {
    const doc = await task.promise;
    return await documentToText(doc as unknown as PdfDoc, name, front, onProgress, pictures(doc as unknown as { getPage(n: number): Promise<unknown> }));
  } catch (e) {
    if (e instanceof ExtractError) throw e;
    throw new ExtractError('broken');
  } finally {
    void task.destroy();
  }
}
