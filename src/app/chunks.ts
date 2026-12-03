/// <reference lib="esnext" />
// A sentence -> pieces short enough for one utterance (plan section 3): Chrome stops remote voices after about 15 s,
// so a long sentence is cut at ; : , and then at a space, never inside a word
export function toChunks(sentence: string, max = 220): string[] {
  const out: string[] = [];
  let rest = sentence.trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    let cut = -1;
    [/[;:]\s/g, /,\s/g, /\s/g].some((re) => {
      let m: RegExpExecArray | null;
      let last = -1;
      re.lastIndex = 0;
      while ((m = re.exec(head))) if (m.index >= max * 0.3) last = m.index + 1;
      cut = last;
      return last > 0;
    });
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}
