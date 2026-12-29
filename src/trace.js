// Gives every sentence of a document a label, from the chats that it is compared with.
import { MIN_WORDS, Matcher, commonWeight, sentences, stems, words } from "./match.js";

// copied    an answer has the same words in the same order
// edited    it comes from an answer and was changed afterwards
// polished  the person sent it to the AI first, and the answer changed its wording; who wrote it, nobody can tell from here
// own       the person sent it to the AI before any answer had it, and no answer comes closer to it
// none      no trace in these chats
// short     fewer than six words: labelled only in a list that an answer has, or next to a sentence from the same answer
export const FROM_AI = ["copied", "edited", "polished"]; // the labels that link a sentence to an answer

const join = (text) => ` ${words(text).join(" ")} `;

/** chats: [{messages: [{role: "me"|"ai", text, time}]}]; `pause` is awaited between chats, to keep the page alive. */
export async function trace(list, chats, pause = () => {}) {
  // Short lines one after another, such as a list or the cells of a table, are also compared as one.
  const groups = [];
  list.forEach((text, i) => {
    if (words(text).length >= MIN_WORDS) return;
    if (groups.at(-1)?.at(-1) === i - 1) groups.at(-1).push(i);
    else groups.push([i]);
  });
  const all = [...list, ...groups.map((g) => g.map((i) => list[i]).join(" "))];
  const answers = new Matcher(all), mine = new Matcher(all);
  for (const chat of chats) {
    chat.messages.forEach((message, m) => (message.role === "ai" ? answers : mine).read(message.text, { chat, m }));
    await pause(chat);
  }
  const message = (ref) => ref.chat.messages[ref.m], timeOf = (x) => message(x.ref).time;
  const has = (ref, text) => join(message(ref).text).includes(join(text));
  const result = list.map((text, i) => {
    const from = answers.matches(i);
    const best = from.filter((x) => x.score > from[0].score - 0.02) // equally good: the first one is the source
      .sort((x, y) => timeOf(x) - timeOf(y))[0];
    // Text that the person sent before every answer that has it was theirs. Text sent later may be an answer, pasted back.
    const first = from.reduce((a, b) => (timeOf(b) < timeOf(a) ? b : a), best);
    const sent = mine.matches(i, Infinity), own = sent.find((x) => !first || timeOf(x) <= timeOf(first));
    const isShort = words(text).length < MIN_WORDS;
    if (!best) return { text, label: own ? "own" : isShort ? "short" : "none", own: own?.ref };
    if (!own) {
      // An answer that was pasted into another chat and changed there: the chat that it came from is a source too.
      const pasted = first.ref.chat !== best.ref.chat && sent.some((x) => x.ref.chat === best.ref.chat && timeOf(x) <= timeOf(best));
      return { text, label: has(best.ref, text) ? "copied" : "edited", ref: best.ref, ...(pasted && { origin: first.ref }) };
    }
    // A sentence that the AI made shorter has only words of the person, but the person did not write it like that.
    const theirs = own.score < best.score - 0.001 || (!has(own.ref, text) && (has(best.ref, text) || took(text, message(own.ref).text, message(best.ref).text)));
    return { text, label: theirs ? "polished" : "own", ref: best.ref, own: own.ref };
  });
  groups.forEach((group, n) => {
    const [best] = answers.matches(list.length + n, Infinity);
    if (!best || mine.matches(list.length + n, Infinity).some((x) => timeOf(x) <= timeOf(best))) return;
    for (const i of group) if (words(list[i]).length >= 2 && has(best.ref, list[i])) Object.assign(result[i], { label: "copied", ref: best.ref });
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

/** Has the text a word that the person's version lacks and the answer has? Then a part of the correction was taken over. */
function took(text, own, answer) {
  const [mine, theirs] = [own, answer].map((source) => new Set(words(closest(text, source))));
  return words(text).some((w) => !mine.has(w) && theirs.has(w));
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
