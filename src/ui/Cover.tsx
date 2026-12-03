/// <reference lib="esnext" />
import { coverHue, coverLetter } from '../app/home';

// The cover tile of a text: it has no picture, so the tile gets its own colour and the first letter of the title
export function Cover({ id, title, className }: { id: string; title: string; className?: string }) {
  const h = coverHue(id);
  return (
    <span aria-hidden="true" className={`flex shrink-0 select-none items-center justify-center font-serif font-semibold text-white ${className ?? ''}`}
      style={{ background: `linear-gradient(140deg, hsl(${h} 62% 58%), hsl(${(h + 40) % 360} 58% 38%))` }}>
      {coverLetter(title)}
    </span>
  );
}
