// How well does the matching work? node tools/accuracy.js pairs.json|own.json [first|second]
// pairs.json: [{"answer": "what the AI wrote", "final": "the same text after a person edited it"}, ...]
// own.json:   {"own": ["a text that a person wrote alone", ...], "answers": ["what an AI wrote on the same topics", ...]}
import { readFileSync } from "node:fs";
import { Matcher, MIN_WORDS, sentences, words } from "../src/match.js";

const [file, half = "all"] = process.argv.slice(2);
const take = (a) => (half === "first" ? a.slice(0, a.length >> 1) : half === "second" ? a.slice(a.length >> 1) : a);
const long = (text) => sentences(text).filter((s) => words(s).length >= MIN_WORDS);
const percent = (n, of) => `${((100 * n) / of).toFixed(1)}%`;
const data = JSON.parse(readFileSync(file, "utf8"));

if (data.own) {
  const list = take(data.own).flatMap(long);
  const matcher = new Matcher(list);
  const answers = take(data.answers);
  answers.forEach((text, n) => matcher.read(text, n));
  const wrong = list.filter((_, i) => matcher.matches(i).length).length;
  console.log(`${list.length} sentences of people, ${answers.length} answers on the same topics, ${matcher.total} words: false alarms ${percent(wrong, list.length)}`);
} else {
  const pairs = take(data);
  const list = pairs.flatMap((p, n) => long(p.final).map((text) => ({ n, text })));
  const matcher = new Matcher(list.map((s) => s.text));
  pairs.forEach((p, n) => matcher.read(p.answer, n));
  const kinds = { "kept as it was": [0, 0], "lightly edited": [0, 0], rewritten: [0, 0] };
  let wrong = 0;
  list.forEach(({ n, text }, i) => {
    const found = matcher.matches(i), w = words(text), source = words(pairs[n].answer), known = new Set(source);
    const kind = ` ${source.join(" ")} `.includes(` ${w.join(" ")} `) ? "kept as it was"
      : w.filter((x) => known.has(x)).length >= 0.7 * w.length ? "lightly edited" : "rewritten";
    kinds[kind][0]++;
    kinds[kind][1] += found.some((m) => m.ref === n);
    wrong += found.some((m) => m.ref !== n); // as if its own answer were not among the chats
  });
  for (const [kind, [all, hit]] of Object.entries(kinds)) console.log(`${kind}: ${percent(hit, all)} of ${all} found`);
  console.log(`false alarms: ${percent(wrong, list.length)} of ${list.length}`);
}
