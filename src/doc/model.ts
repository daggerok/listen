/// <reference lib="esnext" />
// The text model every extractor returns (plan section 3): blocks are paragraphs, headings and the like; chapters
// point at the block they start with. Sentences are never stored, src/app/sentences.ts derives them per block
export type Lang = 'en' | 'ru' | 'other';
export type BlockKind = 'p' | 'h' | 'caption' | 'equation' | 'table';
/** page and y (baseline of the first line, PDF units) only for PDF blocks: they place outline chapters and the page
 * jump. A table is one block, rows joined by ". " and cells by ", "; skipped by default (owner Q7) */
export type Block = { kind: BlockKind; text: string; page?: number; y?: number };
/** start = index of the first block; skip = not read aloud unless switched on (Contents, Index, ...) */
export type Chapter = { title: string; start: number; level: 1 | 2; skip: boolean };

export type Extracted = {
  title: string;
  name: string; // file name, or '' for pasted text
  type: 'pdf' | 'txt' | 'paste';
  lang: Lang;
  blocks: Block[];
  chapters: Chapter[];
  pages?: number;
};

/** Why an extraction gave nothing to read: the UI turns the code into a sentence */
export type ExtractProblem = 'scanned' | 'empty' | 'unsupported' | 'too-big' | 'broken';
export class ExtractError extends Error {
  constructor(readonly problem: ExtractProblem) { super(problem); }
}
