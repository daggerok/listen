/// <reference lib="esnext" />
import { useEffect, useMemo } from 'react';
import type { Figure } from '../doc/model';

// A picture cut out of a PDF page, at most its own size, never wider than the text; the voice does not read it. A
// formula (fig.em) is as wide in the reader's text size as it was in the book's, so it grows with the text slider.
// Its object URL lives as long as the picture is on screen
export function PdfFigure({ fig, tight }: { fig: Figure; tight?: boolean }) {
  const url = useMemo(() => URL.createObjectURL(fig.img), [fig.img]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <figure className={`flex justify-center ${tight ? 'm-0' : 'my-[1.2em]'}`} data-figure>
      <img src={url} width={fig.w} height={fig.h} alt="" loading="lazy" decoding="async"
        className="h-auto max-w-full rounded-lg bg-white shadow-sm ring-1 ring-black/5" style={{ width: fig.em ? `${fig.em}em` : `${fig.w}px` }} />
    </figure>
  );
}
