/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Pattern i18n-en-ru coverage test (mykplan-adp src/app/i18n/i18n.test.ts plus the three recommended additions)
import { expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lang, t } from '.';
import { RU } from './ru';
import { RU_APP } from './ru-app';
import { RU_PANELS } from './ru-panels';
import { RU_READER } from './ru-reader';

const AREAS = [RU_APP, RU_PANELS, RU_READER];
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (p === __dirname) return [];
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
});
const SRC = join(__dirname, '..', '..');
const KEYS = /\bt\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
const unescape = (s: string) => s.replace(/\\(['"`\\])/g, '$1');

test('every t() text in src has a Russian line, and no key is built at run time', () => {
  const missing: string[] = [];
  const dynamic: string[] = [];
  files(SRC).forEach((f) => {
    const src = readFileSync(f, 'utf8');
    let m: RegExpExecArray | null;
    KEYS.lastIndex = 0;
    while ((m = KEYS.exec(src))) {
      const key = unescape(m[2] ?? '');
      if (m[1] === '`' && key.includes('${')) { dynamic.push(`${f}: ${key}`); continue; }
      if (!(key in RU)) missing.push(`${f.slice(SRC.length + 1)}: ${key}`);
    }
  });
  expect(dynamic).toEqual([]);
  expect(missing).toEqual([]);
});

test('placeholders are filled in both languages; a missing Russian line falls back to English', () => {
  lang.set('en');
  expect(t('Reading page {n} of {m}', { n: 3, m: 9 })).toBe('Reading page 3 of 9');
  lang.set('ru');
  expect(t('Reading page {n} of {m}', { n: 3, m: 9 })).toBe('Читаю страницу 3 из 9');
  expect(t('no such line')).toBe('no such line');
  lang.set('en');
});

test('Russian lines keep the placeholders of their English text', () => {
  const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
  expect(Object.keys(RU).filter((k) => ph(k) !== ph(RU[k] ?? ''))).toEqual([]);
});

test('no English text is in two area files (the later one would win silently)', () => {
  expect(AREAS.flatMap((a, i) => Object.keys(a).filter((k) => AREAS.slice(i + 1).some((b) => k in b)))).toEqual([]);
});

test('t() always gets a literal: t(name) would escape the coverage scan', () => {
  const bad: string[] = [];
  files(SRC).forEach((f) => {
    const src = readFileSync(f, 'utf8');
    const re = /\bt\(\s*([A-Za-z_$][\w$.]*)\s*[,)]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) bad.push(`${f.slice(SRC.length + 1)}: t(${m[1]})`);
  });
  expect(bad).toEqual([]);
});

test('no em or en dash in either language', () => {
  const all = AREAS.flatMap((a) => Object.keys(a).concat(Object.values(a)));
  expect(all.filter((s) => /[–—]/.test(s))).toEqual([]);
});
