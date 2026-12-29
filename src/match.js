// Finds, for every sentence of a document, the chat answer that it came from.
// It compares words only: it never guesses whether a text "sounds like" AI.

export const MIN_WORDS = 6; // shorter sentences match by chance
// Both limits were set on one half of the test texts and measured on the other: see docs/accuracy.md
const SHARE = 0.5; // the part of a sentence that a message must explain
const EVIDENCE = 3; // the more chats there are, the rarer the shared words must be
const STRETCH = 1.5; // an unbroken stretch with so many times the evidence is a trace in a longer sentence too

// Chinese, Japanese, Thai, Lao, Khmer and Burmese put no spaces between words: the browser's dictionary finds them.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const dictionary = new Intl.Segmenter(undefined, { granularity: "word" });

/** Words, case folded. İ, I and ı are one letter here, so Turkish and English texts compare the same way.
 *  Marks that writers may leave out (Arabic vowels, joiners) and the numbers of footnotes do not count.
 *  NFKC takes apart what a PDF joins, such as ﬁ. */
export function words(text) {
  const list = text.replace(/[¹²³⁰⁴-⁹]+/g, "").normalize("NFKC").toLowerCase().replace(/[\u0307\u0640\u064b-\u0652\u200c\u200d]/g, "").replace(/ı/g, "i").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  return UNSPACED.test(text) ? list.flatMap((w) => (UNSPACED.test(w) ? Array.from(dictionary.segment(w), (x) => x.segment) : w)) : list;
}

/** The first five letters stand for the word, so that a changed ending ("evlerde", "evlerden") still matches. */
const stem = (word) => word.slice(0, 5);
export const stems = (text) => words(text).map(stem);

const ABBREVIATION = /(?:^|[\s(])(?:\p{L}|\d{1,3}|et al|bkz|vb|vd|vs|dr|prof|doç|yrd|öğr|mr|mrs|ms|st|nr|fig|eq|ch|pp|vol|ed|eds|çev|cf|bzw|vgl|abb|tab|usw|pág|cap|np|tzn|str|tzv|napr|bijv|blz|стр|рис|см|табл|напр|σελ|e\.g|i\.e|z\.b|ca|approx|örn|yy|sy|cilt)\.$/iu;

/** Thai has no full stop, only spaces between phrases: phrases are joined until they are long enough to compare. */
function thai(line) {
  const out = [];
  for (const phrase of line.trim().split(/\s+/)) {
    if (out.length && words(out.at(-1)).length < 2 * MIN_WORDS) out[out.length - 1] += ` ${phrase}`;
    else out.push(phrase);
  }
  return out;
}

export function sentences(text) {
  const out = [];
  for (const line of text.split(/\n+/)) {
    let start = 0;
    // Chinese and Japanese put no space after a full stop. Hindi, Bengali, Arabic, Persian and Urdu have their own signs.
    for (const m of line.matchAll(/[.!?…؟।॥۔]+["”’»)\]]*(?:\s*\[\d[\d,\s–-]*\])?\s+|[。！？]+["”’」』）]*\s*/g)) {
      const end = m.index + m[0].length;
      const before = line.slice(start, end).trimEnd();
      const next = line.slice(end);
      if (/^\p{Ll}/u.test(next) || (/\.$/.test(before) && (ABBREVIATION.test(before) || (/(^|\s)no\.$/i.test(before) && /^\d/.test(next))))) continue;
      out.push(before.trim());
      start = end;
    }
    out.push(...(/\p{Script=Thai}/u.test(line) ? thai(line.slice(start)) : [line.slice(start).trim()]));
  }
  return out.filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/** Longest common subsequence of two word lists, counting each word by its weight; without gaps, the heaviest common stretch. */
export function commonWeight(a, b, weight, gaps = true) {
  let row = new Float64Array(b.length + 1), best = 0;
  for (const w of a) {
    const next = new Float64Array(b.length + 1);
    for (let j = 1; j <= b.length; j++) {
      next[j] = b[j - 1] === w ? row[j - 1] + weight(w) : gaps ? Math.max(row[j], next[j - 1]) : 0;
      best = Math.max(best, next[j]);
    }
    row = next;
  }
  return best;
}

/** An index of the document; chats are read past it one message at a time, so their size does not matter. */
export class Matcher {
  constructor(texts) {
    this.items = texts.map((text) => ({ text, stems: stems(text), found: [] }));
    this.index = new Map();
    this.count = new Map();
    this.total = 0;
    this.items.forEach(({ stems: s }, i) => {
      this.total += s.length;
      for (const w of s) this.count.set(w, (this.count.get(w) || 0) + 1);
      for (let j = 0; j + 2 < s.length; j++) {
        const key = `${s[j]} ${s[j + 1]} ${s[j + 2]}`;
        if (!this.index.has(key)) this.index.set(key, []);
        this.index.get(key).push(i, j);
      }
    });
  }

  /** Reads one message; `ref` is given back with its matches. */
  read(text, ref) {
    const s = stems(text), times = new Map();
    const hits = new Map();
    this.total += s.length;
    for (let k = 0; k < s.length; k++) {
      if (this.count.has(s[k])) this.count.set(s[k], this.count.get(s[k]) + 1);
      const key = `${s[k]} ${s[k + 1]} ${s[k + 2]}`, at = k + 2 < s.length && this.index.get(key);
      if (!at) continue;
      times.set(key, (times.get(key) || 0) + 1);
      if (times.get(key) > 500) continue; // a long table of zeros and ones would freeze the page
      for (let n = 0; n < at.length; n += 2) {
        if (!hits.has(at[n])) hits.set(at[n], { words: new Set(), places: [] });
        const hit = hits.get(at[n]);
        for (let d = 0; d < 3; d++) hit.words.add(at[n + 1] + d);
        hit.places.push(k);
      }
    }
    for (const [i, hit] of hits) {
      const { found, stems: own } = this.items[i];
      // the stretch of the answer, as long as the sentence allows, with most of the hits
      const span = Math.max(12, own.length * 2);
      let best = 0, from = 0;
      for (let a = 0, b = 0; b < hit.places.length; b++) {
        while (hit.places[b] - hit.places[a] > span) a++;
        if (b - a + 1 > best) [best, from] = [b - a + 1, hit.places[a]];
      }
      found.push({ ref, runs: hit.words.size / own.length, part: s.slice(Math.max(0, from - own.length), from + span + own.length) });
      if (found.length > 24) found.sort((x, y) => y.runs - x.runs).length = 8;
    }
  }

  /** The messages that sentence i can come from, best first. Score: the share of the sentence that they explain.
   *  If none explains enough, an unbroken stretch counts: the whole sentence, or one with `stretch` times the evidence. */
  matches(i, stretch = STRETCH) {
    const { stems: own, found } = this.items[i];
    if (own.length < MIN_WORDS) return [];
    const weight = (w) => Math.log(1 + this.total / this.count.get(w)); // a rare word says more than "and"
    const all = own.reduce((sum, w) => sum + weight(w), 0), enough = EVIDENCE * Math.log(this.total);
    const list = found.map(({ ref, part }) => ({ ref, part, common: commonWeight(own, part, weight) }));
    const close = list.filter(({ common }) => common >= SHARE * all && common >= enough);
    const unbroken = (part) => commonWeight(own, part, weight, false) >= Math.min(all, stretch * enough) - 1e-9 && commonWeight(own, part, () => 1, false) >= Math.min(own.length, 8);
    return (close.length ? close : list.filter(({ part }) => unbroken(part)))
      .map(({ ref, common }) => ({ ref, score: common / all }))
      .sort((x, y) => y.score - x.score);
  }
}
