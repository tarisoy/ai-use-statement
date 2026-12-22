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

test("the first of two equal answers is the source", async () => {
  const [row] = await trace([AI], [{ id: "late", messages: [ai(AI, 9)] }, { id: "early", messages: [ai(AI, 5)] }]);
  assert.equal(row.ref.chat.id, "early");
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
