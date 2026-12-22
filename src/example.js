// What the page shows before anyone has dropped a file. The labels are computed, not written by hand.
const chat = (tool, day, model, prompt, answer, title = prompt) => {
  const me = { role: "me", text: prompt, time: Date.UTC(2026, 10, day, 9) };
  return { id: `example ${tool}`, tool, title, url: "", files: [], messages: [me, { role: "ai", text: answer, time: me.time + 60000, model, prompt: me }] };
};

export const example = (t) => ({
  text: [t.exTitle, [t.exOwn1, t.exCopied, t.exEdited].join(" "), [t.exOwn2, t.exPolished].join(" ")].join("\n"),
  chats: [
    chat("ChatGPT", 4, "gpt-5", t.exQuestion, `${t.exCopied} ${t.exAnswer}`),
    chat("Claude", 21, "", `${t.exCorrect}:\n${t.exDraft}`, t.exPolished, t.exCorrect),
  ],
});
