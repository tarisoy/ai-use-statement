// Gives every sentence of a document a label, from the chats that it is compared with.
import { MIN_WORDS, Matcher, commonWeight, sentences, stems, words } from "./match.js";

// copied    an answer has the same words in the same order
// edited    it comes from an answer and was changed afterwards
// polished  the person wrote it to the AI first, and the answer changed its wording
// own       the person wrote it to the AI before any answer had it, and no answer comes closer to it
// none      no trace in these chats
// short     fewer than six words: labelled only next to a sentence from the same answer
export const FROM_AI = ["copied", "edited", "polished"]; // the labels that link a sentence to an answer

const join = (text) => ` ${words(text).join(" ")} `;

/** chats: [{messages: [{role: "me"|"ai", text, time}]}]; `pause` is awaited between chats, to keep the page alive. */
export async function trace(list, chats, pause = () => {}) {
  const answers = new Matcher(list), mine = new Matcher(list);
  for (const chat of chats) {
    chat.messages.forEach((message, m) => (message.role === "ai" ? answers : mine).read(message.text, { chat, m }));
    await pause(chat);
  }
  const message = (ref) => ref.chat.messages[ref.m];
  const result = list.map((text, i) => {
    const from = answers.matches(i);
    const best = from.filter((x) => x.score > from[0].score - 0.02) // equally good: the first one is the source
      .sort((x, y) => message(x.ref).time - message(y.ref).time)[0];
    // Text that the person sent before every answer that has it was theirs. Text sent later may be an answer, pasted back.
    const first = from.reduce((time, x) => Math.min(time, message(x.ref).time), Infinity);
    const own = mine.matches(i).find((x) => message(x.ref).time <= first);
    const isShort = words(text).length < MIN_WORDS;
    if (!best) return { text, label: own ? "own" : isShort ? "short" : "none", own: own?.ref };
    const has = (ref) => join(message(ref).text).includes(join(text));
    if (!own) return { text, label: has(best.ref) ? "copied" : "edited", ref: best.ref };
    // A sentence that the AI made shorter has only words of the person, but the person did not write it like that.
    const theirs = own.score < best.score - 0.001 || (has(best.ref) && !has(own.ref));
    return { text, label: theirs ? "polished" : "own", ref: best.ref, own: own.ref };
  });
  // A heading or a short list item says nothing alone, but it does beside a sentence from the same answer.
  for (const step of [1, -1]) {
    for (let i = step > 0 ? 1 : result.length - 2; result[i]; i += step) {
      const near = result[i - step];
      if (result[i].label !== "short" || !["copied", "edited"].includes(near.label)) continue;
      if (words(result[i].text).length >= 2 && join(message(near.ref).text).includes(join(result[i].text))) {
        Object.assign(result[i], { label: "copied", ref: near.ref });
      }
    }
  }
  return result;
}

/** The sentence of a message that is closest to `text`, to show the two side by side. */
export function closest(text, source) {
  const own = stems(text);
  let best = "", top = 0;
  for (const s of sentences(source)) {
    const other = stems(s);
    const score = (2 * commonWeight(own, other, () => 1)) / (own.length + other.length);
    if (score > top) [best, top] = [s, score];
  }
  return best;
}
