import assert from "node:assert/strict";
import { test } from "node:test";
import { example } from "../src/example.js";
import { paragraphs } from "../src/document.js";
import { WORDS, firstLanguage, isRtl, nameOf } from "../src/languages.js";
import { blanks, document, facts, prompts, shortStatement } from "../src/statement.js";
import { trace } from "../src/trace.js";

async function work(language) {
  const t = WORDS[language], { text, chats } = example(t);
  const rows = await trace(paragraphs(text).flat(), chats);
  const uses = new Map(chats.map((c) => [c, { on: true, purposes: new Set(["draft"]), why: "", check: "" }]));
  return { rows, chats, uses, models: {}, check: "", notFor: [], t, language };
}
const all = (w) => document(w).flatMap((b) => b.table?.flat() ?? Object.values(b)).join("\n");

test("the page can show every prompt that the Word file holds", async () => {
  const w = await work("en"), chat = { id: "x", tool: "ChatGPT", title: "Ideas", url: "", files: [], messages: ["One", "Two"].map((text) => ({ role: "me", text, time: 1.9e12 })) };
  w.chats.push(chat);
  w.uses.set(chat, { on: true, idea: true, purposes: new Set(), why: "", check: "" });
  const logged = document(w).flatMap((b) => b.table ?? []).filter(([name]) => name === w.t.logPrompt).flatMap(([, ...texts]) => texts);
  assert.deepEqual(logged, w.chats.flatMap((c) => prompts(c, w.rows)));
  assert.deepEqual(logged.slice(-2), ["One", "Two"]);
});

test("every language has the same texts with the same places for values", () => {
  const shape = (o) => Object.entries(o).map(([k, v]) => (typeof v === "string" ? k + (v.match(/\{\w+\}/g) || []).sort() : [k, shape(v)]));
  assert.equal(Object.keys(WORDS).length, 40);
  for (const [code, t] of Object.entries(WORDS)) assert.deepEqual(shape(t), shape(WORDS.en), code);
});

for (const language of Object.keys(WORDS)) {
  test(`example, statement and log (${language})`, async () => {
    const w = await work(language), t = w.t;
    assert.deepEqual(w.rows.slice(-5).map((r) => r.label), ["none", "copied", "edited", "none", "polished"]);
    const tables = document(w).filter((b) => b.table);
    assert.equal(tables.length, 2);
    for (const { table } of tables) { // the fields that METU asks for
      const names = table.map(([name]) => name);
      for (const field of [t.logTool, t.otherDate, t.logPrompt, t.logOutput, t.logEdits, t.logCheck]) assert.ok(names.includes(field), field);
    }
    const f = facts(w);
    assert.equal(f.copied + f.edited + f.polished + f.rest, f.all);
    assert.equal(blanks(w), 5); // model of Claude, check, not used for, two reasons
    w.models.Claude = "Opus"; w.check = "Checked."; w.notFor = ["code"];
    for (const use of w.uses.values()) use.why = "Clearer.";
    assert.equal(blanks(w), 0);
    assert.doesNotMatch(all(w), /\[\[|undefined|\{\w+\}/);
  });
}

test("labels changed by hand are counted and said", async () => {
  const w = await work("en");
  w.rows.find((r) => r.label === "edited").hand = "none";
  assert.equal(facts(w).edited, 0);
  assert.match(all(w), /changed by hand: 1\./);
  assert.match(shortStatement(w)[1], /changed by hand: 1\./); // the copied text too
});

test("chats with different models keep their own in the log", async () => {
  const w = await work("en"), [first] = w.chats, second = { ...first, id: "2", messages: first.messages.map((m) => ({ ...m, model: m.model && "other" })) };
  w.chats = [first, second];
  w.uses.set(second, { on: true, purposes: new Set(), why: "", check: "" });
  w.models[first.tool] = "typed";
  const tools = document(w).filter((b) => b.table).map((b) => b.table[0][1]);
  assert.match(tools[1], /other/);
  assert.doesNotMatch(tools.join(), /typed/);
});

test("without a used chat the statement does not say that no AI was used", async () => {
  const w = await work("en");
  w.uses.clear();
  assert.match(shortStatement(w)[0], /No trace of an AI answer was found\. \ue000If you used AI/);
  assert.equal(document(w).filter((b) => b.table).length, 0);
});

test("the first language comes from the browser, then from the place", () => {
  assert.equal(firstLanguage(["tr-TR", "en"], "Europe/London"), "tr");
  assert.equal(firstLanguage(["en-US", "en"], "Europe/Istanbul"), "tr");
  assert.equal(firstLanguage(["en-GB"], "Europe/London"), "en");
  assert.equal(firstLanguage(["en-US"], "Asia/Kolkata"), "en");
  assert.equal(firstLanguage(["en-US"], "America/Argentina/Buenos_Aires"), "es");
  assert.equal(firstLanguage(["zh-HK"], "Asia/Hong_Kong"), "zh-TW");
  assert.equal(firstLanguage(["zh-Hans-CN"]), "zh");
  assert.equal(firstLanguage(["no"]), "nb");
  assert.equal(firstLanguage(["ka-GE"], "Asia/Tbilisi"), "en");
  assert.equal(firstLanguage([]), "en");
});

test("names and directions", () => {
  assert.deepEqual(["tr", "de", "zh", "zh-TW"].map(nameOf), ["Türkçe", "Deutsch", "简体中文", "繁體中文"]);
  assert.deepEqual(Object.keys(WORDS).filter(isRtl), ["ar", "fa", "he", "ur"]);
});

test("the log puts every sentence, prompt and change beside its own chat", async () => {
  const w = await work("en"), t = w.t;
  const [first, second] = document(w).filter((b) => b.table).map((b) => Object.fromEntries(b.table.map(([name, ...lines]) => [name, lines])));
  assert.deepEqual(first[t.logPrompt], [t.exQuestion]);
  assert.deepEqual(first[t.logOutput], [`(1) ${t.exCopied}`, `(2) ${t.exAnswer}`]);
  assert.deepEqual(first[t.logEdits].slice(0, 2), [`(1) ${t.kept}`, `(2) ${t.changed} “${t.exEdited}”`]);
  assert.deepEqual(second[t.logPrompt], [`${t.exCorrect}:\n${t.exDraft}`]);
  assert.deepEqual(second[t.logOutput], [`(1) ${t.exPolished}`]);
  assert.equal(second[t.logEdits][0], `(1) ${t.mine} “${t.exDraft}”`);
});
