import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { test } from "node:test";
import { paragraphs, readDocument } from "../src/document.js";
import { blank, readDocx, writeDocx } from "../src/docx.js";
import { readExport } from "../src/exports.js";
import { unzip, zip } from "../src/zip.js";
import { crc32 } from "node:zlib";

const fixture = async (name) => Object.assign(await openAsBlob(new URL(`fixtures/${name}`, import.meta.url)), { name });
const file = (name, content) => new File([typeof content === "string" ? content : JSON.stringify(content)], name);

test("a Word file saved by LibreOffice", async () => {
  assert.deepEqual(paragraphs(await readDocument(await fixture("libreoffice.docx"))), [
    ["Ağaçlar & “gölge”"], ["Birinci cümle burada, kalın yazıyla sürüyor.", "İkinci cümle < üçüncüden kısa."], ["Sol hücre"], ["Sağ hücre"]]);
});

test("a Word file that we write can be read again", async () => {
  const blob = writeDocx([{ h1: "Başlık" }, { p: `A < B & “C” ${blank("fill\nthis")}` }, { table: [["Name", "one", "two"]] }], "tr");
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

test("a file or a long paste without a word is the prompt of the next answer", async () => {
  const at = "2026-11-04T10:00:00Z", say = (sender, text, attachments = []) => ({ sender, created_at: at, text, content: [], attachments });
  const [chat] = await readExport(file("conversations.json", [{ uuid: "u", created_at: at, chat_messages: [say("human", "Titles?"), say("assistant", "Here."), say("human", "", [{ file_name: "", extracted_content: "Shorten this." }]), say("assistant", "Done.")] }]));
  assert.equal(chat.messages.at(-1).prompt.text, "Shorten this.");
  const node = (parent, role, parts, names = []) => ({ parent, message: { author: { role }, content: { content_type: "text", parts }, metadata: { attachments: names.map((name) => ({ name })) } } });
  const [other] = await readExport(file("conversations.json", [{ id: "1", mapping: { a: node(null, "user", ["Hi"]), b: node("a", "user", [""], ["thesis.docx"]), c: node("b", "assistant", ["Read."]) } }]));
  assert.equal(other.messages.at(-1).prompt.text, "thesis.docx");
});

test("a message without content does not make the other chats unreadable", async () => {
  const message = (parts) => ({ author: { role: "user" }, content: { content_type: "text", parts } });
  const chats = await readExport(file("conversations.json", [{ id: "1", mapping: { a: { message: message(null) }, b: { message: message(["Hello"]) } } }]));
  assert.deepEqual(chats[0].messages.map((m) => m.text), ["Hello"]);
});

test("chats without an id are all kept, and a date that no calendar has counts as none", async () => {
  const one = (text, create_time) => ({ title: "T", mapping: { a: { message: { author: { role: "assistant" }, create_time, content: { content_type: "text", parts: [text] } } } } });
  const chats = await readExport(file("conversations.json", [one("First", 1.76e15), one("Second", "2026-11-04")]));
  assert.equal(new Set(chats.map((c) => c.id)).size, 2);
  assert.deepEqual(chats.map((c) => [c.messages[0].time, c.url]), [[0, ""], [0, ""]]);
});

test("files that hold no chats or no text", async () => {
  assert.equal(await readExport(file("other.json", { hello: 1 })), null);
  assert.equal(await readDocument(file("a.pdf", "%PDF")), null);
  await assert.rejects(readExport(file("broken.zip", "not a zip")));
});

test("a text file from Windows is read as UTF-16 or refused, never read wrong", async () => {
  const text = "Ağaçlar sokağı serinletir.";
  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
  assert.equal(await readDocument(new File([utf16], "a.txt")), text);
  assert.equal(await readDocument(new File([utf16.swap16()], "a.txt")), text);
  assert.equal(await readDocument(new File(["\ufeff", text], "a.txt")), text);
  // Windows-1254: read as UTF-8 it would lose every Turkish letter, and the statement would say "no trace"
  await assert.rejects(readDocument(new File([Buffer.from("41f0618d6c6172", "hex")], "a.txt")));
  // UTF-16 without its mark at the start: English text is then valid UTF-8, with an empty character after every letter
  await assert.rejects(readDocument(new File([Buffer.from("Trees cool a street.", "utf16le")], "a.txt")));
});

test("a Word file whose text has another name", async () => { // as some versions of Office save it
  assert.equal(await readDocx(zip({ "word/document2.xml": "<w:p><w:r><w:t>Text</w:t></w:r></w:p>" })), "Text\n");
});

test("double brackets of the person are not a place to fill in", async () => {
  const blob = writeDocx([{ p: `x[[1]] ${blank("fill")}` }]);
  assert.equal(await readDocx(blob), "x[[1]] [fill]\n");
  const xml = await (await unzip(blob)).at(-1).text();
  assert.equal(xml.match(/highlight/g).length, 1);
});

test("a zip over 4 GB keeps its sizes and places in another record", async () => {
  const name = Buffer.from("conversations.json"), data = Buffer.from("[]"), MAX = 0xffffffff;
  const head = Buffer.alloc(30), item = Buffer.alloc(46), extra = Buffer.alloc(20), end64 = Buffer.alloc(56), locator = Buffer.alloc(20), end = Buffer.alloc(22);
  head.writeUInt32LE(0x04034b50); head.writeUInt16LE(name.length, 26);
  item.writeUInt32LE(0x02014b50); item.writeUInt32LE(data.length, 20); item.writeUInt32LE(MAX, 24); item.writeUInt16LE(name.length, 28); item.writeUInt16LE(20, 30); item.writeUInt32LE(MAX, 42);
  extra.writeUInt16LE(1); extra.writeUInt16LE(16, 2); extra.writeBigUInt64LE(2n, 4); extra.writeBigUInt64LE(5n, 12); // the size before packing, the place
  const start = 5 + 30 + name.length + data.length, size = 46 + name.length + 20;
  end64.writeUInt32LE(0x06064b50); end64.writeBigUInt64LE(BigInt(size), 40); end64.writeBigUInt64LE(BigInt(start), 48);
  locator.writeUInt32LE(0x07064b50); locator.writeBigUInt64LE(BigInt(start + size), 8);
  end.writeUInt32LE(0x06054b50); end.writeUInt32LE(MAX, 12); end.writeUInt32LE(MAX, 16);
  const [file] = await unzip(new Blob(["first", head, name, data, item, name, extra, end64, locator, end]));
  assert.deepEqual([file.name, await file.text()], ["conversations.json", "[]"]);
});

const tex = (body) => readDocument(file("a.tex", `\\begin{document}\n${body}\n\\end{document}`));

test("LaTeX letters with accents", async () => {
  assert.equal(await tex(String.raw`G\"unl\"uk \'e \c{c}ok \u{g} {\i}\c s \.Istanbul na\"{\i}ve stra{\ss}e \v{s}ok`), "Günlük é çok ğ ış İstanbul naïve straße šok");
});

test("LaTeX notes, captions, links, code and formulas do not cut a sentence", async () => {
  const text = await tex(String.raw`The street\footnote{Near \emph{our} house, 50\% of it.} is, see \url{https://a.b/x%20y} and
% a whole line
\href{http://x.y/%7Ea}{the site}, \textcolor{red}{cooler} by
\begin{equation}x=1\end{equation}
or \[ y=2 \] in summer.
\begin{figure}[ht]\includegraphics{a.png}\caption{Trees in \textit{summer}.}\label{f}\end{figure}
\begin{minted}{python}
print("%")
\end{minted}
\begin{tabular}{l|r} City & Trees \\ \end{tabular}`);
  assert.deepEqual(text.split("\n"), ["The street is, see and the site, cooler by or in summer.", "City", "Trees", "Near our house, 50% of it.", "Trees in summer."]);
});

test("Markdown without settings, code, comments and addresses", async () => {
  const text = await readDocument(file("a.md", "---\ntitle: X\n---\n# Heat\n\nSee [the site](https://a.b/c_(d)) first.\n\n```python\nx = 1\n```\n<!-- hidden\ntext -->\n| City | Trees |\n|---|:--|\n| Ankara | Many |\n"));
  assert.deepEqual(text.split("\n").map((l) => l.trim()).filter(Boolean), ["# Heat", "See the site first.", "City", "Trees", "Ankara", "Many"]);
});

test("a moved paragraph mark in Word does not swallow the text after it", async () => {
  const p = (text, mark = "") => `<w:p><w:pPr><w:rPr>${mark}</w:rPr></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
  const xml = p("One", '<w:moveFrom w:id="1" w:author="x"/>') + p("Two") + '<w:p><w:moveFrom w:id="2"><w:r><w:t>Old place</w:t></w:r></w:moveFrom></w:p>' + p("Three");
  assert.deepEqual((await readDocx(zip({ "word/document.xml": xml }))).split("\n").filter(Boolean), ["One", "Two", "Three"]);
});

test("an answer of a kind that is not known yet is read, thinking is not", async () => {
  const node = (parent, role, content) => ({ parent, message: { author: { role }, content } });
  const [chat] = await readExport(file("conversations.json", [{ id: "1", mapping: {
    a: node("c", "user", { content_type: "text", parts: ["Hi"] }), // the parents run in a circle
    b: node("a", "assistant", { content_type: "thoughts", thoughts: [{ content: "hidden" }] }),
    c: node("b", "assistant", { content_type: "rich_answer", blocks: [{ value: "Hello there." }] }) } }]));
  assert.deepEqual(chat.messages.map((m) => m.text), ["Hi", "Hello there."]);
});

// Our own reader skips the checksums and counts that Word checks, so they are checked here.
test("the zip that we write has the right checksums, sizes, places and count", async () => {
  const data = Buffer.from(await zip({ "a.xml": "<a>ğ</a>", "word/b.xml": "" }).arrayBuffer());
  const end = data.length - 22;
  assert.deepEqual([data.readUInt32LE(end), data.readUInt16LE(end + 8), data.readUInt16LE(end + 10)], [0x06054b50, 2, 2]);
  let at = data.readUInt32LE(end + 16);
  assert.equal(at + data.readUInt32LE(end + 12), end);
  for (const [name, text] of [["a.xml", "<a>ğ</a>"], ["word/b.xml", ""]]) {
    const local = data.readUInt32LE(at + 42), body = local + 30 + name.length, size = Buffer.byteLength(text);
    assert.deepEqual([data.readUInt32LE(at), data.readUInt32LE(local)], [0x02014b50, 0x04034b50]);
    for (const head of [local + 14, at + 16]) assert.deepEqual([0, 4, 8].map((n) => data.readUInt32LE(head + n)), [crc32(text), size, size]);
    assert.equal(data.toString("utf8", body, body + size), text);
    at += 46 + name.length;
  }
});

test("short lines, such as a list, are not joined", () => {
  assert.equal(paragraphs("Shade of trees\nWind and Water\nSoil and Roots\nHeat in Summer").length, 4);
});

test("a ChatGPT message without its own time or model takes the chat's", async () => {
  const message = { author: { role: "assistant" }, content: { content_type: "text", parts: ["Hello"] } };
  const [chat] = await readExport(file("conversations.json", [{ id: "1", create_time: 5, default_model_slug: "m", mapping: { a: { message } } }]));
  assert.deepEqual([chat.messages[0].time, chat.messages[0].model], [5000, "m"]);
});
