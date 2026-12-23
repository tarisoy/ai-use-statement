// Is a text that a person wrote and an AI corrected kept apart from a text that an AI wrote?
// node tools/accuracy-own.js pairs.json   with [{"draft": "the person's text", "corrected": "the same text, corrected"}, ...]
import { readFileSync } from "node:fs";
import { sentences, words, MIN_WORDS } from "../src/match.js";
import { trace } from "../src/trace.js";

const pairs = JSON.parse(readFileSync(process.argv[2], "utf8"));
const list = pairs.flatMap((p) => sentences(p.corrected)).filter((s) => words(s).length >= MIN_WORDS);
const me = (text, time) => ({ role: "me", text, time }), ai = (text, time) => ({ role: "ai", text, time });
const cases = {
  "the person's text, corrected by the AI": (p) => [me(p.draft, 1), ai(p.corrected, 2)],
  "the AI's text, pasted back by the person": (p) => [ai(p.corrected, 1), me(p.corrected, 2), ai("Thanks!", 3)],
  "the AI's text, pasted back and changed by the AI": (p) => [ai(p.draft, 1), me(p.draft, 2), ai(p.corrected, 3)],
};
for (const [name, messages] of Object.entries(cases)) {
  const count = {};
  for (const { label } of await trace(list, pairs.map((p) => ({ messages: messages(p) })))) count[label] = (count[label] || 0) + 1;
  console.log(`${name} (${list.length} sentences):`, Object.entries(count).map(([k, n]) => `${k} ${((100 * n) / list.length).toFixed(1)}%`).join(", "));
}
