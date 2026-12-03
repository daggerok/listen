/// <reference lib="esnext" />
// The visible steps of a document (plan addendum A). PR 1 has Open, Text and Listen; Models, Translate and Audio
// arrive with their PRs. Derived from the app state only, nothing is stored for them
export type StepId = 'open' | 'text' | 'listen';
export type StepStatus = 'todo' | 'running' | 'done' | 'error';
export type StepState = { id: StepId; status: StepStatus; progress?: number };

export type StepInput = {
  hasDoc: boolean;
  extracting: { done: number; all: number } | null;
  failed: boolean;
  playing: boolean;
  started: boolean; // reading has begun at least once in this document
};

export function stepStates(i: StepInput): StepState[] {
  const open: StepState = { id: 'open', status: i.hasDoc || i.extracting || i.failed ? 'done' : 'todo' };
  const text: StepState = i.extracting
    ? { id: 'text', status: 'running', progress: i.extracting.all ? i.extracting.done / i.extracting.all : 0 }
    : { id: 'text', status: i.failed ? 'error' : i.hasDoc ? 'done' : 'todo' };
  const listen: StepState = { id: 'listen', status: i.playing ? 'running' : i.started ? 'done' : 'todo' };
  return [open, text, listen];
}
