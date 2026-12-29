import assert from "node:assert/strict";
import { test } from "node:test";
import { paragraphs } from "../src/document.js";
import { Matcher, sentences, words } from "../src/match.js";
import { closest, trace } from "../src/trace.js";

const me = (text, time) => ({ role: "me", text, time }), ai = (text, time) => ({ role: "ai", text, time });
const labels = async (text, ...messages) => (await trace(paragraphs(text).flat(), [{ messages }])).map((r) => r.label);

const AI = "Trees cool a city street because they shade the ground, slow the wind and release water.";
const EDITED = "Trees cool the city street since they shade the ground and release water.";
const OTHER = "I counted the benches in the park for two weeks and drew a map of them.";

test("a long table of zeros in the text and in a chat does not freeze the page", async () => {
  const start = performance.now(), zeros = (n) => "0 ".repeat(n);
  await trace(Array(100).fill(zeros(20)), [{ messages: [me(zeros(50000), 1)] }]);
  assert.ok(performance.now() - start < 3000);
});

test("Turkish and English letters compare the same way", () => {
  assert.deepEqual(words("İLK Işık ılık"), words("ilk ışık ılık"));
  assert.deepEqual(words("INDEX"), words("index"));
});

test("words of writings without spaces or with marks", () => {
  assert.deepEqual(words("我喜欢安静的城市。"), ["我", "喜欢", "安静", "的", "城市"]);
  assert.ok(words("ต้นไม้ทำให้ถนนเย็นลง").length > 3);
  assert.deepEqual(words("पेड़ सड़क को ठंडा करते हैं"), ["पेड़", "सड़क", "को", "ठंडा", "करते", "हैं"].map((w) => w.normalize("NFC")));
  assert.deepEqual(words("كَتَبَ الطالبُ"), ["كتب", "الطالب"]);
});

test("sentence ends of other writings", () => {
  assert.equal(sentences("树木很高。街道很凉！真的吗？").length, 3);
  assert.equal(sentences("यह एक पेड़ है। वह सड़क है।").length, 2);
  assert.equal(sentences("هل الشارع بارد؟ نعم.").length, 2);
});

test("sentences end where they should", () => {
  assert.deepEqual(sentences("Bkz. Kaya vd. (2020) bunu buldu. Dr. Ak 3.5 dedi [1]. Son."), ["Bkz. Kaya vd. (2020) bunu buldu.", "Dr. Ak 3.5 dedi [1].", "Son."]);
  assert.deepEqual(sentences("“Is it hot?” she asked. No!"), ["“Is it hot?” she asked.", "No!"]);
});

test("a number, no and al end a sentence, 3. and No. 5 do not", () => {
  assert.equal(sentences("It began in 2019. The answer is no. Then we left.").length, 3);
  assert.equal(sentences("Bunu eline al. Sonra git.").length, 2);
  assert.equal(sentences("See No. 5 on page 3. Kaya et al. (2020) agree.").length, 1);
});

test("letters that a PDF joins and the numbers of footnotes", () => {
  assert.deepEqual(words("The ﬁrst eﬀect²"), ["the", "first", "effect"]);
});

test("lines of a PDF are joined before names and nouns too", () => {
  const [a, b, c] = paragraphs("The effect was measured in our street by Dr\nAhmet Kaya in the summer of that year with\nTurkish colleagues, who found it was cooler.\nResults\nIn winter the difference was small, and\nInstruments showed noise.");
  assert.deepEqual([a.length, a[0].slice(-34), b, c.length], [1, "colleagues, who found it was cooler.".slice(-34), ["Results"], 1]);
});

test("lines broken to fit a page are joined", () => {
  assert.deepEqual(paragraphs("One sen-\ntence over\nthree lines.\nA heading\n\nNext one."), [["One sentence over three lines."], ["A heading"], ["Next one."]]);
});

test("a kept, an edited and an own sentence", async () => {
  assert.deepEqual(await labels(`${AI} ${OTHER}`, me("What is it?", 1), ai(AI, 2)), ["copied", "none"]);
  assert.deepEqual(await labels(EDITED, me("What is it?", 1), ai(AI, 2)), ["edited"]);
});

test("words taken out of a copied sentence make it an edited one", async () => {
  assert.deepEqual(await labels(AI.replace(", slow the wind", ""), ai(AI, 2)), ["edited"]);
});

test("own text that the AI corrected stays the person's", async () => {
  assert.deepEqual(await labels(AI, me(`Correct this: ${EDITED}`, 1), ai(AI, 2)), ["polished"]);
  assert.deepEqual(await labels(EDITED, me(`Correct this: ${EDITED}`, 1), ai(AI, 2)), ["own"]);
  assert.deepEqual(await labels(AI, me(AI, 1), ai(`You wrote: ${AI}`, 2)), ["own"]);
});

test("an answer that was pasted back later stays the AI's", async () => {
  assert.deepEqual(await labels(AI, me("What is it?", 1), ai(AI, 2), me(`Make it shorter: ${AI}`, 3), ai("Trees cool streets.", 4)), ["copied"]);
});

test("an answer that was pasted back and changed again stays the AI's", async () => {
  assert.deepEqual(await labels(EDITED, ai(AI, 1), me(`Make it shorter: ${AI}`, 2), ai(EDITED, 3)), ["copied"]);
  assert.deepEqual(await labels(AI, ai(AI, 1), me(`Say it again: ${EDITED}`, 2), ai("Fine.", 3)), ["copied"]);
});

test("a sentence that the AI made shorter is not the person's wording", async () => {
  const short = AI.replace(", slow the wind", "");
  const [row] = await trace([short], [{ messages: [me(AI, 1), ai(short, 2)] }]);
  assert.equal(row.label, "polished");
});

test("a short answer in a long text of one's own", async () => {
  const own = Array.from({ length: 300 }, (_, i) => `On day ${i} the city street and the ground were measured, and they gave us number ${i * 7} for the wind and water.`).join(" ");
  assert.equal((await labels(`${own} ${AI}`, ai(AI, 1))).at(-1), "copied");
});

test("an own sentence knows the answer that is closest, for a correction by hand", async () => {
  const [row] = await trace([EDITED], [{ messages: [me(EDITED, 1), ai(AI, 2)] }]);
  assert.deepEqual([row.label, row.own.m, row.ref.m], ["own", 0, 1]);
});

test("the first of two equal answers is the source", async () => {
  const [row] = await trace([AI], [{ id: "late", messages: [ai(AI, 9)] }, { id: "early", messages: [ai(AI, 5)] }]);
  assert.equal(row.ref.chat.id, "early");
});

test("a whole answer sentence inside a longer one, and a short one word for word, leave a trace", async () => {
  const long = `${AI.slice(0, -1)}, and in the twelve weeks of my visits to the park behind our school I met only three gardeners who had ever heard of this or cared about it at all.`;
  assert.deepEqual(await labels(long, ai(AI, 1)), ["edited"]);
  const plain = "It is one of the best."; // common words only
  assert.deepEqual(await labels(`${plain} ${OTHER}`, ai(`${"It is the best of the one. ".repeat(3000)}${plain}`, 1)), ["copied", "none"]);
});

test("a correction that was taken over in part is a correction", async () => {
  assert.deepEqual(await labels("Trees cools the city streets since they shade the ground and release water.", me("Trees cools the city street since they shade the ground and release water.", 1), ai("Trees cool city streets because they shade the ground and release water.", 2)), ["polished"]);
});

test("an answer that was pasted into another chat and changed there has two sources", async () => {
  const chats = [{ id: "a", messages: [ai(AI, 1)] }, { id: "b", messages: [me(`Shorter: ${AI}`, 2), ai(EDITED, 3)] }];
  const [row] = await trace([EDITED], chats);
  assert.deepEqual([row.label, row.ref.chat.id, row.origin.chat.id], ["copied", "b", "a"]);
});

test("the short lines of a list are compared together", async () => {
  const list = "Deeper revision of the draft\nMore voices in class\nFaster comments for everyone\nLess work for teachers";
  assert.deepEqual(await labels(`${OTHER}\n${list}`, ai(`Here:\n${list}`, 1)), ["none", "copied", "copied", "copied", "copied"]);
  assert.deepEqual(await labels(`${OTHER}\n${list}`, me(list, 1), ai(`Here:\n${list}`, 2)), ["none", "short", "short", "short", "short"]);
});

test("a short line counts only beside a sentence of the same answer", async () => {
  assert.deepEqual(await labels(`Key points here\n${AI}`, ai(`Key points here\n${AI}`, 2)), ["copied", "copied"]);
  assert.deepEqual(await labels(`Key points here\n${OTHER}`, ai(`Key points here\n${AI}`, 2)), ["short", "none"]);
});

test("many chats do not push out the right one", () => {
  const matcher = new Matcher([AI]);
  for (let i = 0; i < 200; i++) matcher.read(`They shade the ground, slow the wind and stand at number ${i} on a list of things.`, i);
  matcher.read(AI, "right");
  assert.equal(matcher.matches(0)[0].ref, "right");
});

test("the closest sentence of an answer", () => {
  assert.equal(closest(EDITED, `Hello. ${OTHER} ${AI} Bye.`), AI);
});
