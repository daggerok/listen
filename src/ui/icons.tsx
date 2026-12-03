/// <reference lib="esnext" />
// The drawn icons of the app, one file (the transport of the player and the logo): the emoji ▶ ⏸ ⏮ ⏭ look
// different on every system, these look the same everywhere and take the colour of their button
import * as React from 'react';

const svg = (size: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">{children}</svg>
);

export const PlayIcon = ({ size = 24 }: { size?: number }) => svg(size, <path d="M8.2 4.6a1.2 1.2 0 0 0-1.9 1v12.8a1.2 1.2 0 0 0 1.9 1l10-6.4a1.2 1.2 0 0 0 0-2z" />);
export const PauseIcon = ({ size = 24 }: { size?: number }) => svg(size, <><rect x="5.5" y="4.5" width="4.6" height="15" rx="1.4" /><rect x="13.9" y="4.5" width="4.6" height="15" rx="1.4" /></>);
// back and forward come in three sizes: a sentence (one arrow), a paragraph (two arrows), a chapter (two arrows and
// a bar); forward is the same drawing mirrored
type Step = { size?: number; forward?: boolean };
const A = 'a1 1 0 0 0-1.6-.8l-6.2 4.6a1 1 0 0 0 0 1.6l6.2 4.6a1 1 0 0 0 1.6-.8z';
const step = ({ size = 24, forward }: Step, children: React.ReactNode) => svg(size, <g transform={forward ? 'matrix(-1 0 0 1 24 0)' : undefined}>{children}</g>);
export const SentenceIcon = (p: Step) => step(p, <path d={`M15.5 6.6${A}`} />);
export const ParagraphIcon = (p: Step) => step(p, <><path d={`M12 6.6${A}`} /><path d={`M20.5 6.6${A}`} /></>);
export const ChapterIcon = (p: Step) => step(p, <><rect x="2.5" y="5.5" width="2.4" height="13" rx="1.2" /><path d={`M13.4 6.6${A}`} /><path d={`M21.5 6.6${A}`} /></>);

/** The mark of the app: the headphones of the favicon on the accent tile */
export const Logo = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect width="64" height="64" rx="18" fill="var(--color-accent)" />
    <path d="M16 36v-4a16 16 0 0 1 32 0v4" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    <rect x="12" y="34" width="10" height="16" rx="4" fill="#fff" /><rect x="42" y="34" width="10" height="16" rx="4" fill="#fff" />
  </svg>
);
