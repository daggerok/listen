/// <reference lib="esnext" />
// Where a jump of the player lands (the buttons around ▶ and the keys): one paragraph or one chapter back or forward.
// Built on the Reading rules only (firstFrom: the first readable sentence at or after a block), nothing new is decided
// about what is readable. A jump is the listener's own choice, like a tap on a sentence, so it also enters a chapter
// that reading through would skip
import { chapterOf, type Pos, type Reading } from './reading';

export type Jump = 'paragraph-back' | 'paragraph-next' | 'chapter-back' | 'chapter-next';

const before = (a: Pos, b: Pos): boolean => a.block < b.block || (a.block === b.block && a.sent < b.sent);

/** The start of the nearest readable block before `block`, null when there is none */
function blockBefore(reading: Reading, block: number): Pos | null {
  for (let b = block - 1; b >= 0; b -= 1) {
    const p = reading.firstFrom(b);
    if (p && p.block === b) return p;
  }
  return null;
}

/**
 * Back goes to the start of what is being read first (the paragraph, the chapter) and only from there to the one
 * before, as a music player does with a track. null: nowhere to go (the first or the last one)
 */
export function jumpTo(reading: Reading, pos: Pos, jump: Jump): Pos | null {
  const chapters = reading.doc.chapters;
  const c = chapterOf(chapters, pos.block);
  if (jump === 'paragraph-next') return reading.firstFrom(pos.block + 1);
  if (jump === 'paragraph-back') return pos.sent > 0 ? { block: pos.block, sent: 0 } : blockBefore(reading, pos.block);
  if (jump === 'chapter-next') {
    for (let i = c + 1; i < chapters.length; i += 1) {
      const p = reading.firstFrom(chapters[i]?.start ?? 0);
      if (p && before(pos, p)) return p;
    }
    return null;
  }
  for (let i = c; i >= 0; i -= 1) {
    const p = reading.firstFrom(chapters[i]?.start ?? 0);
    if (p && before(p, pos)) return p;
  }
  // a text without chapters, or sentences before the first chapter: its very beginning
  const first = reading.firstFrom(0);
  return first && before(first, pos) ? first : null;
}
