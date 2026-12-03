/// <reference lib="esnext" />
// Reading settings, one record in localStorage (listen-settings); every access in try/catch (private windows, quota)
export type Settings = {
  rate: number; // 0.5..2, system voices clamp above 2
  voiceEn: string; // voiceURI, '' = automatic
  voiceRu: string;
  equations: 'say' | 'skip'; // owner Q7: say "Equation 1.9"
  keepAwake: boolean; // screen stays on while reading with a system voice
  skipTables: boolean; // owner Q7 (a): tables are skipped by default
  textSize: number; // percent of the reader's text, TEXT_SIZE.min..max (slider A --o-- A as in youtube and fundamentals)
  stressMarks: boolean; // a stress marked in the book's words (коллЫ) goes to the Russian voice as U+0301; off: only voices known to obey it
};

export const SETTINGS_KEY = 'listen-settings';
export const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];
export const TEXT_SIZE = { min: 70, max: 150, step: 5, normal: 100 };
export const DEFAULT_SETTINGS: Settings = { rate: 1, voiceEn: '', voiceRu: '', equations: 'say', keepAwake: true, skipTables: true, textSize: TEXT_SIZE.normal, stressMarks: false };

/** A text size from the slider or storage: a whole step inside the range, junk -> normal */
export function clampTextSize(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return TEXT_SIZE.normal;
  const stepped = Math.round(v / TEXT_SIZE.step) * TEXT_SIZE.step;
  return Math.min(TEXT_SIZE.max, Math.max(TEXT_SIZE.min, stepped));
}

export function clampRate(r: number): number {
  return Number.isFinite(r) ? Math.min(2, Math.max(0.5, Math.round(r * 100) / 100)) : 1;
}

export function readSettings(storage: Pick<Storage, 'getItem'> | undefined): Settings {
  try {
    const raw = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    return {
      rate: clampRate(typeof raw.rate === 'number' ? raw.rate : 1),
      voiceEn: typeof raw.voiceEn === 'string' ? raw.voiceEn : '',
      voiceRu: typeof raw.voiceRu === 'string' ? raw.voiceRu : '',
      equations: raw.equations === 'skip' ? 'skip' : 'say',
      keepAwake: raw.keepAwake !== false,
      skipTables: raw.skipTables !== false,
      textSize: clampTextSize(raw.textSize),
      stressMarks: raw.stressMarks === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(storage: Pick<Storage, 'setItem'> | undefined, s: Settings): void {
  try { storage?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* blocked storage: this session only */ }
}

/** The next speed of the speed chip: 0.75 -> 1 -> ... -> 2 -> 0.75 */
export function nextRate(r: number): number {
  const i = RATES.findIndex((x) => x > r + 0.001);
  return i < 0 ? RATES[0] ?? 1 : RATES[i] ?? 1;
}
