import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { test } from "node:test";
import { paragraphs, readDocument } from "../src/document.js";
import { readDocx, writeDocx } from "../src/docx.js";
import { readExport } from "../src/exports.js";
import { unzip } from "../src/zip.js";

const fixture = async (name) => Object.assign(await openAsBlob(new URL(`fixtures/${name}`, import.meta.url)), { name });
const file = (name, content) => new File([typeof content === "string" ? content : JSON.stringify(content)], name);

test("a Word file saved by LibreOffice", async () => {
  assert.deepEqual(paragraphs(await readDocument(await fixture("libreoffice.docx"))), [
    ["Ağaçlar & “gölge”"], ["Birinci cümle burada, kalın yazıyla sürüyor.", "İkinci cümle < üçüncüden kısa."], ["Sol hücre"], ["Sağ hücre"]]);
});

test("a Word file that we write can be read again", async () => {
  const blob = writeDocx([{ h1: "Başlık" }, { p: "A < B & “C” [[fill\nthis]]" }, { table: [["Name", "one", "two"]] }], "tr");
  assert.equal(await readDocx(blob), "Başlık\nA < B & “C” [fill\nthis]\nName\none\ntwo\n\n");
  assert.equal((await unzip(blob)).length, 5);
});

test("an Arabic Word file runs from right to left, also in its tables", async () => {
  const files = await unzip(writeDocx([{ p: "مرحبا" }, { table: [["الأداة", "ChatGPT"]] }], "ar"));
  const xml = await files.find((f) => f.name === "word/document.xml").text();
  for (const mark of ["<w:bidi/>", "<w:rtl/>", "<w:bidiVisual/>"]) assert.ok(xml.includes(mark), mark);
  assert.match(await files.find((f) => f.name === "word/styles.xml").text(), /w:bidi="ar-EG"/);
  assert.doesNotMatch(await (await unzip(writeDocx([{ p: "Hello" }], "en")))[3].text(), /bidi\/>|rtl/);
});

test("LaTeX without commands", async () => {
  const text = await readDocument(file("a.tex", "\\documentclass{article}\n\\begin{document}\n\\section{Heat}\nA \\textbf{shaded} street\nis 5\\% cooler \\citep[p. 2]{x}. % note\n\\begin{equation}x=1\\end{equation}\n\\begin{itemize}\\item One\\item Two\\end{itemize}\n\\end{document}"));
  assert.deepEqual(text.split("\n"), ["Heat", "A shaded street is 5% cooler .", "One", "Two"]);
});

test("a ChatGPT export in parts, with branches, a canvas and an upload", async () => {
  const [chat, second, ...rest] = await readExport(await fixture("chatgpt.zip"));
  assert.equal(rest.length, 0);
  assert.deepEqual([chat.tool, chat.title, chat.url, chat.files], ["ChatGPT", "Heat", "https://chatgpt.com/c/c-1", ["thesis.docx"]]);
  assert.deepEqual(chat.messages.map((m) => [m.role, m.text, m.model]), [
    ["me", "Explain urban heat.", undefined],
    ["ai", "Urban heat builds up in the afternoon. It is **strongest** then.", "gpt-5"],
    ["ai", "A second answer to the same prompt.", "gpt-5-thinking"],
    ["ai", "Draft\ndocument\nThe first draft of the canvas text.", "gpt-5"],
    ["ai", "improved version of the canvas text", "gpt-5"]]);
  assert.ok(chat.messages.slice(1).every((m) => m.prompt === chat.messages[0]));
  assert.equal(second.messages[1].text, "Answer in the second file.");
});

test("a Claude export with an artifact and an attached text", async () => {
  const at = "2026-11-04T10:00:00Z";
  const [chat] = await readExport(file("conversations.json", [{ uuid: "u", name: "Draft", created_at: at, chat_messages: [
    { sender: "human", created_at: at, text: "Fix it", content: [{ type: "text", text: "Fix it" }], attachments: [{ file_name: "a.txt", extracted_content: "My own text." }], files: [{ file_name: "b.pdf" }] },
    { sender: "assistant", created_at: "2026-11-04T10:01:00Z", text: "", content: [
      { type: "thinking", thinking: "hidden" }, { type: "text", text: "Here it is." },
      { type: "tool_use", name: "artifacts", input: { command: "update", old_str: "My own", new_str: "The new text." } }, { type: "tool_result", content: "OK" }] }] }]));
  assert.deepEqual(chat.messages.map((m) => [m.role, m.text]), [["me", "My own text."], ["me", "Fix it"], ["ai", "Here it is.\nupdate\nThe new text."]]);
  assert.equal(chat.messages[2].prompt.text, "Fix it");
  assert.deepEqual([chat.url, chat.files], ["https://claude.ai/chat/u", ["b.pdf"]]);
});

test("files that hold no chats or no text", async () => {
  assert.equal(await readExport(file("other.json", { hello: 1 })), null);
  assert.equal(await readDocument(file("a.pdf", "%PDF")), null);
  await assert.rejects(readExport(file("broken.zip", "not a zip")));
});
