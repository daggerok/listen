/// <reference lib="esnext" />
import { useEffect, useMemo } from 'react';
import type { Figure } from '../doc/model';

// A picture cut out of a PDF page, at most its own size, never wider than the text; the voice does not read it.
// Its object URL lives as long as the picture is on screen
export function PdfFigure({ fig }: { fig: Figure }) {
  const url = useMemo(() => URL.createObjectURL(fig.img), [fig.img]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <figure className="my-[1.2em] flex justify-center" data-figure>
      <img src={url} width={fig.w} height={fig.h} alt="" loading="lazy" decoding="async"
        className="h-auto max-w-full rounded-lg bg-white shadow-sm ring-1 ring-black/5" style={{ width: `${fig.w}px` }} />
    </figure>
  );
}
