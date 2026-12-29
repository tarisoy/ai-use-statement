# ai-use-statement

**[Open the page](https://tarisoy.github.io/ai-use-statement/)** and get an AI use declaration from your ChatGPT or Claude export. Free, nothing to install, nothing uploaded.

![The page with its example: a text in which one sentence is marked as the same as an answer, one as taken from an answer and changed, and one as sent by the person and reworded by the AI](docs/page.png)

Which sentence of your thesis came from which chat? Drop your finished text and the export on one page. It marks the sentences and writes the AI use statement (disclosure) and a detailed log as a Word file.

Many universities now ask for a log with the tool, the version, the date, the prompt, the output, your edits and how you checked it. Months later nobody remembers that. Your chat export does.

A ChatGPT export can take up to 7 days, so ask for it now. Meanwhile the page shows an example: press “Download as Word” there to see the file you will get.

The page speaks 40 languages. [Türkçe](README.tr.md)

## Use it

1. Open [the page](https://tarisoy.github.io/ai-use-statement/). To use it offline, download [`index.html`](index.html) and open that file. There is nothing to install.
2. Drop your text: `.docx`, `.txt`, `.md`, simple `.tex`, or paste it.
3. Drop the `.zip` or `.json` of your export. The page explains how to get one. ChatGPT can take up to 7 days. If you cannot wait, or used another tool, paste the answer.
4. Click a marked sentence to see where it came from. Correct the label if it is wrong.
5. Say what you used each chat for and how you checked it, then download the Word file. What is still missing is yellow. The file holds your prompts in full, and all prompts of a chat that you ticked yourself: read it before you hand it in.

| Mark | Meaning |
|---|---|
| Same as an answer | An answer has the sentence in the same words |
| From an answer, changed | It comes from an answer and was changed afterwards |
| You sent it, the AI reworded it | It was in your message first and the answer changed its wording. The page cannot know who wrote it: a paragraph of an article counts too |
| No trace | No answer in these chats comes close |
| Dotted line only | You sent it to the chat first, and no answer comes closer to your final wording |

## Your files stay with you

The page has no server, no account and no AI in it, and nothing in its code sends your text or your chats. Its security policy runs no script but the page's own and blocks requests, forms, images and frames that would go to another server. To check, switch off your connection and use it. The browser keeps one thing, and only if you choose it: the language. Do not save the page itself from the browser's menu while your files are in it: the copy opens with the example, but still holds your text.

## What it is not

- **Not an AI detector.** It never judges whether a text sounds like AI. It only compares words with the chats that you give it.
- **Not proof.** You make the log yourself, and the Word file says so. It also says how many labels you changed by hand.
- **Not complete.** It misses sentences that were rewritten from start to end or translated, chats that you deleted, and the content of files that you uploaded to a chat.

## How well it works

Measured on texts that were not used to set the limits:

| | Found | False alarms |
|---|---|---|
| Sentences kept as they were | 100% | |
| Lightly edited sentences | 88.9% | 1.5% |
| Sentences rewritten by a person | 14.1% | |
| Student essays against AI essays on the same topics | | 3.9% |

When students' own sentences were corrected, 96.8% stayed marked as sent by them first. When an answer was pasted back into a chat and changed again, 99.6% stayed marked as the AI's. Details and limits: [docs/accuracy.md](docs/accuracy.md).

An export of 100 MB (5,257 chats) and a thesis of 40,000 words took 20 seconds on a computer with two cores.

## Languages

Arabic, Bengali, Bulgarian, Chinese (simplified and traditional), Croatian, Czech, Danish, Dutch, English, Filipino, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Korean, Malay, Norwegian, Persian, Polish, Portuguese, Romanian, Russian, Serbian, Slovak, Spanish, Swahili, Swedish, Tamil, Thai, Turkish, Ukrainian, Urdu and Vietnamese. The Word file comes in the language of the page.

The page opens in the language of your browser. If that is English, it goes by the time zone of your computer: in Istanbul it opens in Turkish. It asks no server for this. The menu at the top changes the language.

**The texts in languages other than English and Turkish are machine translations that no native speaker has checked.** Read the statement before you hand it in. Corrections are welcome: each language is one file in [`src/languages`](src/languages).

## Which fields it writes

Tool and version, date, purpose, link to the chat, prompt, output, your edits and decisions, and verification. They follow the detailed AI log that [METU Sociology](https://soc.metu.edu.tr/en/guideline-use-generative-ai) asks for. The prompt log of a [chair at the University of Zurich](https://www.business.uzh.ch/dam/jcr:b45154f3-1af5-440b-85d3-ac455e70b67b/Guidelines%20for%20the%20usage%20of%20Artificial%20Intelligence_V202605.pdf) and the [guidelines for sociology students at Freie Universität Berlin](https://www.polsoz.fu-berlin.de/en/soziologie/studium/master/downloads/Handout_Citing_AI_Tools.pdf) want much the same. If your school has its own form, use that one and copy the fields.

## Work on it

Node 22 or newer, no dependencies.

```
npm test
npm run build
```

`npm run build` puts `src/` and `fonts/` into `index.html`. If your export is not read, please open an issue with the names of its fields, never with your chats.

MIT licence. The fonts Besley and Instrument Sans are under the SIL Open Font License, see `fonts/`.
