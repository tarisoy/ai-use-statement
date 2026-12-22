// Does the matching work in the writing of a language? node tools/accuracy-languages.js folder [share of words to change]
// folder: files with one sentence on each line, or treebanks in CoNLL-U format. The edits are simulated.
import { readFileSync, readdirSync } from "node:fs";
import { MIN_WORDS, Matcher, words } from "../src/match.js";

const [folder, share = 0.25] = process.argv.slice(2);
let seed = 1;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(random() * list.length)];

function edited(text, all) {
  const list = words(text), out = [];
  for (const word of list) {
    const kind = random() < share ? Math.floor(random() * 4) : -1;
    if (kind === 0) continue; // taken out
    if (kind === 1) out.push(pick(all)); // another word
    else if (kind === 2) out.push(word.slice(0, -2) + pick(all).slice(-2)); // another ending
    else if (kind === 3 && out.length) out.splice(-1, 0, word); // moved
    else out.push(word);
  }
  const spaced = text.split(/\s+/).length > list.length / 2;
  return out.join(spaced ? " " : "");
}

for (const name of readdirSync(folder).sort()) {
  const files = readdirSync(`${folder}/${name}`).filter((f) => /\.(conllu|txt)$/.test(f));
  const lines = files.flatMap((f) => readFileSync(`${folder}/${name}/${f}`, "utf8").split("\n"));
  const text = lines.some((l) => l.startsWith("# text = ")) ? lines.filter((l) => l.startsWith("# text = ")).map((l) => l.slice(9)) : lines;
  // each sentence once, and none that shares a third of its word triples with an earlier one
  const seen = new Set(), list = [];
  for (const s of text) {
    const w = words(s), triples = w.slice(2).map((x, i) => `${w[i]} ${w[i + 1]} ${x}`);
    if (w.length < 8 || w.length > 60 || triples.filter((x) => seen.has(x)).length * 3 > triples.length) continue;
    for (const x of triples) seen.add(x);
    if (list.push(s) === 3000) break;
  }
  const all = list.flatMap(words);
  const final = list.map((s, i) => (i % 2 ? edited(s, all) : s));
  const matcher = new Matcher(final);
  for (let i = 0; i < list.length; i += 5) matcher.read(list.slice(i, i + 5).join(" "), i / 5);
  const n = [0, 0], hit = [0, 0];
  let wrong = 0;
  final.forEach((s, i) => {
    if (words(s).length < MIN_WORDS) return;
    const found = matcher.matches(i);
    n[i % 2]++;
    hit[i % 2] += found.some((m) => m.ref === Math.floor(i / 5));
    wrong += found.some((m) => m.ref !== Math.floor(i / 5));
  });
  const percent = (a, b) => `${((100 * a) / b).toFixed(1)}%`.padStart(7);
  console.log(`${name.padEnd(20)} ${String(n[0] + n[1]).padStart(5)} sentences, kept ${percent(hit[0], n[0])}, edited ${percent(hit[1], n[1])}, false alarms ${percent(wrong, n[0] + n[1])}`);
}
