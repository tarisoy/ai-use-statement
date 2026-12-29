// Opens the finished page in Chrome, if there is one, and uses it. Without Chrome this test is skipped.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const chrome = [process.env.CHROME, "google-chrome", "google-chrome-stable", "chromium"].filter(Boolean).find((name) => {
  try { return execFileSync(name, ["--version"]); } catch { return false; }
});

/** Runs in the page. */
async function use() {
  const $ = (id) => document.getElementById(id), all = (css) => [...document.querySelectorAll(css)], seen = {};
  const until = async (test) => { for (let i = 0; i < 5000 && !test(); i++) await new Promise((done) => setTimeout(done, 100)); }; // the clock of this Chrome runs ahead
  const choose = (id, ...files) => {
    const list = new DataTransfer();
    for (const [name, data] of files) list.items.add(new File([typeof data === "string" ? data : JSON.stringify(data)], name));
    $(id).files = list.files;
    $(id).dispatchEvent(new Event("change"));
  };
  const press = (text) => all("button").find((b) => b.textContent === text).click();
  const cards = () => all("#used .chat").map((card) => [card.querySelector("h3").textContent, card.querySelector("input").checked, all("#used .chat")[0] && [...card.querySelectorAll(".count")].map((b) => b.textContent).join()]);
  const language = (code) => { $("language").value = code; $("language").dispatchEvent(new Event("change")); };

  await until(() => all("#sheet .polished").length);
  seen.example = all("#tabs b").map((b) => b.textContent).join(" ");
  language("ar");
  await until(() => document.documentElement.dir === "rtl" && all("#sheet .polished").length);
  seen.arabic = [document.documentElement.lang, $("blanks").textContent.length > 0];
  language("en");
  await until(() => document.documentElement.dir === "ltr" && all("#sheet .polished").length);

  // One sentence that ChatGPT wrote and Claude changed, one that was sent for feedback, one that is nobody's business.
  const day = 1793520000, first = "It also teaches them to look at their own writing with a critical eye.", second = "It further trains them to examine their own writing with a critical eye.";
  const mine = "I collected the drafts of twenty-four students in two classes and compared the first with the last version.", thesis = `${mine} ${second}\n\nNobody has ever counted the benches in the small park behind our school.`;
  const gpt = (id, title, ...texts) => ({ id, title, create_time: day, mapping: Object.fromEntries(texts.map((text, i) => [`${i}`, { parent: i ? `${i - 1}` : null, message: { author: { role: i % 2 ? "assistant" : "user" }, create_time: day + i, content: { content_type: "text", parts: [text] }, metadata: {} } }])) });
  const markup = "<img src=x onerror=document.title='bad'>";
  choose("doc-file", ["thesis.txt", thesis]);
  choose("chat-file", ["conversations.json", [gpt("a", markup, "Why does peer feedback help?", first), gpt("b", "Feedback", `Is this clear? ${mine}`, "Yes, it is."), gpt("c", "Private", "What helps against my panic attacks?", "Breathe slowly.")]],
    ["claude.json", [{ uuid: "d", name: "Academic", created_at: "2026-11-02T10:00:00Z", chat_messages: [`Make this academic: ${first}`, second].map((text, i) => ({ uuid: `${i}`, sender: i ? "assistant" : "human", text, created_at: "2026-11-02T10:00:00Z" })) }]]);
  await until(() => all("#used .chat").length === 3);
  seen.cards = cards();
  seen.markup = [all("#used img").length, document.title.includes("bad")];
  seen.translate = ["sheet", "used", "found", "paper"].some((id) => $(id).translate); // may a browser that translates pages send them away?
  all("#sheet .copied")[0].click();
  seen.sources = $("note").textContent.includes(first) && $("note").textContent.includes(second);
  press("No trace");
  seen.taken = cards().map((card) => card[1]);

  const why = () => all("#used .chat:not(.off) textarea")[0];
  why().value = "I kept it.";
  why().dispatchEvent(new Event("input"));
  choose("doc-file", ["wrong.txt", "This is quite another text about the history of the lighthouse on the northern cape."]);
  await until(() => !all("#used .fields").length);
  choose("doc-file", ["thesis.txt", thesis]);
  await until(() => all("#used .fields").length);
  seen.kept = all("#used .fields textarea").some((x) => x.value === "I kept it.");
  $("search").value = "panic";
  $("search").dispatchEvent(new Event("input"));
  $("found").querySelector("input").click();
  seen.prompt = [cards().at(-1)[0], $("used").textContent.includes("What helps against my panic attacks?")];
  let file;
  URL.createObjectURL = (blob) => { file = blob; return "#"; };
  $("download").click();
  seen.word = [String.fromCharCode(...new Uint8Array(await file.arrayBuffer()).slice(0, 2)), $("said").textContent.length > 0];
  document.body.replaceChildren(Object.assign(document.createElement("pre"), { textContent: `RESULT${JSON.stringify(seen)}END` }));
}

test("the page in a browser", { skip: chrome || process.env.CI ? false : "no Chrome" }, () => {
  const folder = mkdtempSync(join(tmpdir(), "ai-use-statement-")), file = join(folder, "page.html");
  writeFileSync(file, readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/'sha256-[^']+'/, "'unsafe-inline'").replace("</body>", () => `<script>(${use})().catch((e) => { document.body.textContent = "RESULT" + JSON.stringify({ error: String(e.stack) }) + "END"; });</script></body>`));
  const dom = execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-background-networking", "--disable-component-update", "--lang=en-US", `--user-data-dir=${folder}`, "--virtual-time-budget=2000000", "--dump-dom", `file://${file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e8 });
  const seen = JSON.parse(dom.match(/RESULT(\{.*\})END/s)[1].replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"));
  assert.deepEqual(seen, {
    example: "1 1 1 2",
    arabic: ["ar", true],
    cards: [["Academic", true, "Same as an answer: 1"], ["<img src=x onerror=document.title='bad'>", true, "From an answer, changed: 1"], ["Feedback", true, "You sent it first: 1"]],
    markup: [0, false],
    translate: false,
    sources: true,
    taken: [false, false, true],
    kept: true,
    prompt: ["Private", true],
    word: ["PK", true],
  });
});
