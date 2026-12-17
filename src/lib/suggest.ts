/** Lowercase, drop Arabic diacritics/tatweel and unify common letter variants.
 * NFKD splits أ إ آ ؤ ئ into a base letter plus a hamza/madda mark, which the
 * mark range below removes. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}|\u0640/gu, '')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ranks options for what the user typed: whole start, then a word start, then anywhere; all words must appear. */
export function suggest(query: string, options: string[], limit = 8): string[] {
  const q = normalizeText(query);
  if (!q) return [];
  const words = q.split(' ');
  const scored: { option: string; score: number }[] = [];
  const seen = new Set<string>();
  for (const option of options) {
    if (seen.has(option)) continue;
    seen.add(option);
    const text = normalizeText(option);
    if (!words.every(word => text.includes(word))) continue;
    const score = text.startsWith(q) ? 0 : text.split(/[\s\-–·/(]+/).some(part => part.startsWith(words[0])) ? 1 : 2;
    scored.push({ option, score });
  }
  return scored.sort((a, b) => a.score - b.score || a.option.length - b.option.length).slice(0, limit).map(s => s.option);
}

export const matchesText = (value: string, query: string) => {
  const q = normalizeText(query);
  if (!q) return true;
  const text = normalizeText(value);
  return q.split(' ').every(word => text.includes(word));
};
