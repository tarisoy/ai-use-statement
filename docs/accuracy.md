# How well does the matching work?

Measured in December 2026. The two limits in `src/match.js` were set on the first half of each set and measured on the second half. Only sentences of six or more words count.

## Is the right sentence found?

| Texts | Kept as it was | Lightly edited | Rewritten | False alarms |
|---|---|---|---|---|
| English: AI paragraphs edited by professional writers (LAMP), 5,363 sentences | 100% | 88.9% | 14.1% | 1.5% |
| Turkish: news sentences with 15% of the words changed by a program | 100% | 99.8% | – | 0.2% |
| Turkish, 25% changed | 100% | 99.2% | – | 0.2% |
| Turkish, 40% changed | 100% | 97.2% | – | 0.2% |

"Lightly edited" means that at least 70% of the words are still those of the answer. The Turkish edits are simulated, so real Turkish edits will do worse than this table. A false alarm is a sentence linked to an answer that it did not come from.

A sentence that joins a whole sentence of an answer with one of the person's own got no mark in 2.9% of 3,000 cases (joined by a program). A list copied from an answer is found as a whole, although each of its lines is too short to be compared. Of 978 short lines in student essays, 1.2% were wrongly called the same as an answer when there were five AI essays on their topic.

## Does it work in other languages?

Real sentences from the Universal Dependencies treebanks. In every second sentence a program changed a quarter of the words: taken out, replaced, moved, or given another ending. Every sentence that was kept as it was was found, in all languages. The rest:

| Language | Sentences | Edited, found | False alarms |
|---|---|---|---|
| Arabic | 2,999 | 98.1% | 1.1% |
| Bulgarian | 2,999 | 94.1% | 0.3% |
| Chinese, traditional | 3,000 | 95.9% | 0.6% |
| Chinese, simplified | 2,998 | 95.6% | 0.8% |
| Croatian | 3,000 | 97.3% | 1.0% |
| Czech | 2,999 | 95.9% | 2.5% |
| Danish | 3,000 | 95.5% | 0.3% |
| Dutch | 3,000 | 96.6% | 0.6% |
| English | 2,999 | 96.0% | 1.3% |
| Finnish | 3,000 | 94.7% | 0.9% |
| French | 2,998 | 97.7% | 0.2% |
| German | 3,000 | 93.8% | 0.5% |
| Greek | 2,170 | 97.6% | 1.4% |
| Hebrew | 3,000 | 95.8% | 0.4% |
| Hindi | 2,999 | 96.8% | 2.2% |
| Hungarian | 1,632 | 97.8% | 0.6% |
| Indonesian | 2,998 | 96.9% | 1.1% |
| Italian | 2,999 | 95.3% | 1.1% |
| Japanese | 2,998 | 94.7% | 0.2% |
| Korean | 2,996 | 93.1% | 0.1% |
| Norwegian | 2,999 | 94.5% | 1.1% |
| Persian | 2,999 | 96.9% | 0.9% |
| Polish | 2,993 | 88.6% | 0.1% |
| Portuguese | 2,998 | 96.5% | 0.4% |
| Romanian | 2,999 | 97.8% | 1.5% |
| Russian | 2,997 | 96.9% | 1.0% |
| Serbian | 3,000 | 97.2% | 1.7% |
| Slovak | 2,998 | 93.8% | 0.4% |
| Spanish | 3,000 | 97.6% | 0.4% |
| Swedish | 3,000 | 94.4% | 1.4% |
| Tamil | 482 | 95.4% | 3.7% |
| Thai | 971 | 92.2% | 0.0% |
| Turkish | 2,998 | 95.2% | 0.1% |
| Ukrainian | 3,000 | 95.9% | 0.2% |
| Urdu | 2,999 | 97.6% | 1.4% |
| Vietnamese | 1,042 | 97.5% | 0.6% |

These edits are simulated, so real edits will do worse. Bengali (5 sentences) and Filipino (59) had too few sentences for a number. Malay and Swahili have no treebank there and were tried only with the example on the page.

## Is a person's own sentence left alone?

The hard case is a student who asked about the same topic but wrote the text alone. 16,056 sentences of student essays were compared with 2,500 AI essays on the same 500 topics (together 1.6 million words): **3.9%** were linked to an answer. Some of them are the title of a work or a definition that both use. The more chats there are on the topic, the more false alarms there will be.

That is about one in every 26 sentences that a person wrote alone. The page therefore shows both sentences side by side and lets you correct the label, and it warns when a chat has only one similar sentence.

## Is corrected text kept apart from written text?

"Sent first by the person" means the labels "You sent it, the AI reworded it" and "You sent it first".

| Case | Sent first by the person | The AI's |
|---|---|---|
| 721 sentences of English learners, corrected (JFLEG) | 96.8% | 3.2% |
| 2,201 Turkish sentences, 25% changed (simulated) | 99.5% | 0.4% |
| The AI's text, pasted back into a chat later (same 721 sentences) | 0% | 100% |
| The AI's text, pasted back and changed again by the AI (same 721 sentences) | 0.4% | 99.6% |
| The same with the 2,201 Turkish sentences | 0% | 100% |

The page knows only who sent a sentence first, not who wrote it. An article that was pasted to be paraphrased counts as sent by the person, and so do detailed instructions: when 500 AI essays (14,410 sentences) were handed in unchanged, 11.5% of the sentences were marked "You sent it, the AI reworded it", because their words stood in the instructions. That is why the statement says "sent to the AI by me", never "written by me".

If the original went to the chat as an uploaded file, the export does not contain it, and corrected text looks like the AI's. The page warns about such chats and has a box for it.

## Repeat it

```
node tools/accuracy.js pairs.json second
node tools/accuracy-own.js pairs.json
node tools/accuracy-languages.js folder
```

The formats are at the top of each file. The texts are not in this repository, because they belong to others:

- LAMP: Chakrabarty and others, `salesforce/creativity_eval` on GitHub
- Student and AI essays: Verma and others, `vivek3141/ghostbuster-data` on GitHub
- JFLEG: Napoles and others, `keisks/jfleg` on GitHub
- Turkish sentences in the first table: the BOUN set in the GECTurk data on GitHub
- Sentences in the other languages: `UniversalDependencies` on GitHub

## Not measured

- A real export of every kind of account. The two formats were checked against the test data of four other export readers.
- Word files written by every program. Tested: Word files made by LibreOffice and python-docx.
- Real edits by people in other languages than English.
