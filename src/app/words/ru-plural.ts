/// <reference lib="esnext" />
// The Russian word form after a number (design: .claude/docs/repos/listen/terms-and-pronunciation.md 4.2):
// 1, 21, 101 -> one (доллар); 2-4, 22 -> few (доллара); 0, 5-20, 25, 111 -> many (долларов); a fraction -> few

/** n as written: digits, maybe grouped by spaces ("1 250") and with a decimal part ("2,50") */
export function pluralRu(n: string, one: string, few: string, many: string): string {
  const s = n.replace(/[\s ]/g, '');
  if (/[.,]\d/.test(s)) return few;
  const d = parseInt(s.slice(-2), 10);
  if (!(d >= 0)) return many;
  const last = d % 10;
  if (d >= 11 && d <= 14) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}
