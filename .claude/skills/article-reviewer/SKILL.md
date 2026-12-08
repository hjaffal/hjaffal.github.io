---
name: article-reviewer
description: Review a hasanjaffal.com article (a file in _posts/ or _drafts/, or pasted text) against Hasan Jaffal's voice guide and article standard. Returns a 0 to 10 compliance score and a 0 to 10 human-likeness score, each with itemised deductions, plus the issues and the best improvement opportunities. Use when Hasan asks to review, score or check an article, and as the final check of article-writer.
---

# Review a hasanjaffal.com article

This skill scores an article twice, on fixed rubrics, so the same article gets the same score on every run.

- **Compliance (0 to 10):** how closely it follows the voice guide and the article standard.
- **Human-likeness (0 to 10):** how much it reads like a practised human writer rather than generated text. Higher is more human.

## Sources of truth

Read both, in full, every time. Do not copy their rules into the review from memory.

- `../article-writer/references/voice.md`
- `../article-writer/references/article-standard.md`

They live with `article-writer`, which is their only home. If either changes, this rubric follows. Where a check below and the references disagree, the references win; say so in the review.

## Be honest about the human-likeness score

It is a **stylistic heuristic built from observable markers** (sentence rhythm, stock phrases, formula contrasts, reflex triads, list overuse, dashes, hedging, generic claims, authorial presence). It is **not an AI detector**: it cannot tell who wrote the text, and no tool can do that reliably. A careful human can score low and an edited machine draft can score high. Say this in one line in every review. Use the score to find passages that read as templated and fix them, never to claim who wrote something.

## Step 1: Get the article

- A path: use it. Pasted text: save it to `/tmp/review-article.md` first, front matter included if there is any. If there is no front matter, say which front matter checks could not run and do not deduct for them.
- Pin the version: note the file's last-updated date or the first line of the body, so a rerun is on the same text.

## Step 2: Run the mechanical checks

From the repo root:

```bash
python3 .claude/skills/article-reviewer/scripts/review.py <article.md>
```

Copy its two scores and every deduction into the review exactly as printed. Do not change, round or overrule them. If a mechanical finding is a false positive (for example a US spelling inside a proper name or a quotation), keep the deduction and add one line explaining it, so the score stays reproducible; then list it as "false positive, no fix needed".

The script needs Python 3 and runs best with PyYAML. If it cannot run, do the checks by hand from the tables below and say so.

## Step 3: Apply the judgement checks

Read the article against the references. Apply **only** the deductions in these tables. Every deduction needs a quoted sentence from the article as evidence. No quote, no deduction. Never add an unlisted penalty; put other concerns under improvement opportunities with no score effect.

### Compliance: judgement deductions

| Check (source) | Deduction | Cap |
|---|---|---|
| A figure without its source and year in the same sentence, after reading each sentence the script lists (standard: receipts) | 0.5 each | 2.0 |
| An illustrative example or scenario presented as real, not labelled (voice: receipts) | 1.0 each | 2.0 |
| A pattern statement or anonymised case ("In most organisations I work with…") that Hasan has not confirmed in this conversation or the proof bank | 0.5 each, marked "confirm" | 1.0 |
| No reframe in the opening: the usual question is not named, or no larger question follows (voice: how a piece moves) | 1.0 | 1.0 |
| A claim where the reader cannot tell if it is experience, data or judgement (voice: receipts) | 0.5 each | 1.0 |
| Oversimplified instruction or how-to framing instead of a leader's choice ("pick two products", "book an afternoon") (voice: executive first) | 0.5 each | 1.0 |
| Clickbait hook, LinkedIn swagger or provocation by tone, not insight (voice: challenging, not clickbait) | 0.5 each | 1.0 |
| A clever heading instead of a literal one (standard: headings) | 0.25 each | 0.5 |
| More than one personal line, or a personal line in the short answer or FAQ (voice: measured and human) | 0.5 | 0.5 |
| An FAQ answer outside 40 to 60 words or one that leans on the body ("as mentioned") (standard: FAQ) | 0.25 each | 0.5 |
| The article answers more than one question (standard: one question per article) | 1.0 | 1.0 |

### Human-likeness: judgement deductions

| Marker | Deduction | Cap |
|---|---|---|
| A generic claim that would fit any article on any topic, with no mechanism, number, role or setting (quote it) | 0.5 each | 1.5 |
| Every section has the same shape (for example an opening line, three bullets and a summary line) | 1.0 | 1.0 |
| Sections end by restating themselves ("In short…", "The point is…", "This shows that…") | 0.25 each | 0.75 |
| Empty signposting ("Let's look at", "Now that we have seen", "Here is why") | 0.25 each | 0.5 |
| No opinion that takes a risk: nothing a reasonable expert could disagree with | 1.0 | 1.0 |
| Over-qualified sentences that hedge a claim into nothing | 0.25 each | 0.5 |

## Step 4: Compute the scores

- **Compliance = script compliance score − judgement deductions**, floor 0, one decimal.
- **Human-likeness = script human score − judgement deductions**, floor 0, one decimal.

Bands, for the one-line verdict:

| Score | Compliance | Human-likeness |
|---|---|---|
| 9 to 10 | Ready to publish | Reads as a practised human writer |
| 7 to 8.9 | Small fixes | Human, with some template feel |
| 5 to 6.9 | Rework sections | Mixed: several passages read generated |
| 3 to 4.9 | Rebuild to the standard | Mostly reads machine-drafted |
| 0 to 2.9 | Start again | Generic generated prose |

Reproducibility: the script part is identical on every run. The judgement part should not move by more than 0.5 between runs on the same text, because every deduction is capped, listed and tied to a quote. If a rerun differs by more, the rubric was not followed: recheck the quotes.

## Step 5: Report

Use this shape, nothing more:

```
## Review: <title>
Version: <file and last-updated or first line>

Compliance: X.X / 10 (<band>)
Human-likeness: Y.Y / 10 (<band>). A stylistic heuristic, not an AI detector.

### Deductions
| Score | Check | Evidence | − |
(every mechanical and judgement deduction, largest first)

### Issues to fix
1. <issue>: <quoted sentence> → <suggested rewrite in Hasan's voice>
(failures first, at most 8, in order of score gained)

### Improvement opportunities
- <no score effect: things that would make it stronger, e.g. a sharper reframe, a missing pattern statement Hasan could supply, a better internal link>

### Confirm with Hasan
- <pattern statements, cases, numbers or the personal line that need his confirmation>
```

Tag each issue and opportunity [Certain], [Likely] or [Guessing]. Rewrites follow the voice guide: British English, no dashes, no banned words, no invented facts.

Do not edit the article unless Hasan asks. If he does, change only what the review lists and rerun the review.
