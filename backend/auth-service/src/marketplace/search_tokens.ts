/**
 * Server-side search token generation for marketplace listings.
 * Produces normalized lowercase word tokens + bounded prefixes + catalogue
 * keywords so `array-contains` queries give a reasonable token search
 * (documented limitation: not full-text search).
 */

const MAX_TOKENS = 60;
const PREFIX_MIN = 3;
const PREFIX_MAX = 8;

function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

function addToken(set: Set<string>, token: string) {
  if (set.size >= MAX_TOKENS) return;
  set.add(token);
}

export function buildSearchTokens(parts: {
  title?: string;
  description?: string;
  city?: string;
  area?: string;
  keywords?: string[];
}): string[] {
  const tokens = new Set<string>();
  const words: string[] = [];
  for (const p of [parts.title, parts.description, parts.city, parts.area]) {
    if (p) words.push(...normalize(p));
  }
  for (const kw of parts.keywords ?? []) {
    words.push(...normalize(kw));
  }
  const unique = new Set(words);
  for (const word of unique) {
    addToken(tokens, word);
    if (word.length >= PREFIX_MIN) {
      const upper = Math.min(PREFIX_MAX, word.length - 1);
      for (let len = PREFIX_MIN; len <= upper; len += 1) {
        addToken(tokens, word.slice(0, len));
      }
    }
  }
  return [...tokens];
}

/** Normalize a user search query into lookup tokens (full words only). */
export function queryTokens(q: string): string[] {
  return [...new Set(normalize(q))].slice(0, 5);
}
