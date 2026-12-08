---
name: article-writer
description: Write, rewrite or review a hasanjaffal.com article in Hasan Jaffal's voice, starting from one of the four reading topics (Opportunities, Investment decisions, People & adoption, Outcomes & evidence) with an optional angle. Proposes uncovered angles, asks brief questions, gets outline approval, drafts to _drafts/ and runs the voice and findability checks. Use for any article on the site.
---

# Write a hasanjaffal.com article from a category

This skill is the single home for how articles on hasanjaffal.com are written. Everything it needs lives here:

- `references/voice.md`: the voice (reframe, then prove; Find, Lead, Prove; executive first; receipts; British English). **Canonical copy.**
- `references/article-standard.md`: anatomy, front matter template, keywords and the pre-publish checklist. **Canonical copy.**
- `../article-category-picker/SKILL.md`: topic definitions, the current mix and the depth check.
- `_data/writing.yml`: the four topics, their reader questions and URLs.

Read both reference files in full before writing anything, every time. Do not write their rules from memory. If they disagree with an older source (old posts, memory of earlier drafts, the retired user-level `hasan-article-writer`), the reference files win.

The reader should finish thinking: "I would like to hear what he thinks about this."

## Input

- **Required:** a category, as id or label: `opportunities`, `investment`, `adoption` or `value`.
- **Optional:** an angle (a topic, sector or decision, e.g. "AI for invoice disputes in mid-size distributors") and a reader (CEO, CFO, COO, board, a head of function, or an individual for career pieces).

A category alone is not a brief. Without an angle, run Step 2 and stop for Hasan's choice. Never invent the angle and draft in one go.

## Step 1: Read the category and the archive

1. Load the topic from `_data/writing.yml`: label, stage (Find, Lead or Prove), reader question and sub-questions.
2. List every post in that topic (front matter `reading_topics`, else `overrides` in `_data/writing.yml`) with title, `tldr` and primary keyword. Also skim titles in the other three topics.
3. Note what the topic already covers: sectors, decisions, readers, and the questions already answered.

## Step 2: Propose angles (skip only if an angle was given and passes the check)

Offer **three** angles. Each one has:

- **Headline**: the executive question, as people search it, under 70 characters.
- **Reader and decision**: who decides what.
- **Why it is new**: the closest existing post and what differs (the decision, the reader, the setting, the alternatives, the evidence question or the time horizon). Rewording an existing argument is not new.
- **Evidence available**: the one sourced number or public source you expect to use, marked [Certain] if you have found it, [Likely] or [Guessing] if not.
- **Fit**: why it answers this topic's reader question and not another's.

Recommend one. If an angle was given, run the same duplication and fit check on it and say plainly if it overlaps an existing post or belongs in another topic (use the category picker's scoring).

Wait for Hasan to choose before Step 3.

## Step 3: Brief questions (one round, ask only what is not already clear)

- The reader: which executive, which sector, Europe, the Middle East or both.
- The reframe: what leaders usually ask, and the larger question.
- Experience Hasan can honestly claim: pattern statements and anonymised cases. **Never write a pattern statement or case he has not confirmed**; without one, leave the space out rather than fill it.
- Any sources or numbers he wants used.

If he says "just write it", proceed and list every assumption in the hand-over.

## Step 4: Research

1. Find one to three reputable, recent sources for the numbers that size the issue. Primary sources first (regulators, industry bodies, peer-reviewed or named research). Record publisher, title, year and URL. Never invent a statistic, study, case, name, quote or result.
2. Pick 2 to 4 internal links from `_posts/` and the topic URL in `_data/writing.yml`. Real URLs only (permalink `/:year-:month-:day-:title/`).

## Step 5: Outline for approval

Show Hasan:

- Title (the executive question, under 70 characters) and subtitle (the reframe).
- The short answer (50 to 70 words).
- The reframe in two sentences.
- The section headings below, each a literal question, with the sponsor decision under Find, Lead and Prove.
- The cheaper alternative to be compared.
- The FAQ questions.
- Primary and related keywords.

The nine `##` sections, each with its literal question heading and one line on what it says:

1. The opening question (pattern or usual view, the reframe, one sourced number)
2. The position: what AI changes and what it does not
3. Find the value: … ? (ends with **Decision for the sponsor:**)
4. Lead the change: … ? (ends with **Decision for the sponsor:**)
5. Prove the impact: … ? (ends with **Decision for the sponsor:**)
6. What does it cost, and what is the simpler alternative?
7. Questions to put to your team (3 to 5, numbered)
8. Frequently asked questions (3 to 4, mirrored in `faq`)
9. Sources

After the sources, one closing line with no heading: the measured closing thought from the voice guide.

For career pieces aimed at individuals, use **Decision for you** and "Questions to ask yourself" (see the voice guide).

Wait for approval or changes before drafting. Keep to the article asked for; do not drift into site changes or other articles.

## Step 6: Draft

- File: `_drafts/slug.md` by default (Jekyll does not publish drafts). Move it to `_posts/YYYY-MM-DD-slug.md` only when Hasan says to publish, or save it where he says. Slug from the headline, lowercase with dashes.
- Front matter: the template in `references/article-standard.md`, with `reading_topics:` set to the category id, `author: Hasan Jaffal` and `last-updated` set to today. Copy `layout`, `cover-img`, `share-img` and `tags` conventions from the most recent post in the same topic.
- Body: 1,600 to 1,900 words, nine `##` sections, no H1 in the body (the layout renders the title).
- The `tldr` is the short answer; the layout shows it. Do not repeat it as a body paragraph unless the latest posts do.
- Do not add a newsletter or "Share your view" call to action in the body: the layout adds the invitation.
- Do not write image files. If an image is wanted, say so and propose alt text.

## Step 7: Check before handing over

Run each check and report every failure, not only a pass:

1. The checklist in `references/article-standard.md`, item by item.
2. Voice: banned words, dashes used as punctuation, US spellings in prose, one-word sentences, "it's not X, it's Y" more than once, staccato runs, "strong teams vs average teams", "pick your side", selling language, more than one personal line, a personal line in the short answer or FAQ. Each Find, Lead, Prove section ends with a sponsor decision. It reads as executive first, with substance, not as a how-to.
3. Receipts: every number has its source and year in the same sentence and a link; every illustrative example is labelled; no unverified pattern statement.
4. Findability: short answer identical to `tldr`; headings are literal questions; each section's first sentence stands alone; meta description 140 to 155 characters; title under 70.
5. Depth: word count of the body and the `##` count (Step 4 of `article-category-picker`).
6. Mix: the topic counts before and after (Step 1 of `article-category-picker`).
7. If the site builds locally: `bundle exec jekyll build` then `python3 scripts/check-publication.py`.

Quick mechanical scan (body only, run from repo root):

```bash
f=_drafts/<file>.md
awk 'BEGIN{n=0} /^---$/{n++; next} n>=2' "$f" > /tmp/body.md
wc -w /tmp/body.md; grep -c '^## ' /tmp/body.md
grep -n -i -E "\b(revolutionar|game.chang|unlock|unleash|harness|leverag|journey|transformative|cutting.edge|seamless|robust|supercharge|landscape|dive in|fast.paced|it's important to note|here's the thing|pick your side)" /tmp/body.md
grep -n -E ' — | – | - ' /tmp/body.md
grep -n -E '\b(organization|program|color|optimize|analyze|behavior)\b' /tmp/body.md
```

## Output

1. Where the draft file is, with the word and section counts.
2. The check results as a short list, each failure with its fix.
3. Every assumption made, and what Hasan must confirm: facts, numbers marked [Guessing], pattern statements, the personal line.

Do not publish, commit, push or open a pull request unless Hasan asks.

## Rewriting an existing article

Same steps, starting from the published text: keep its useful substance (methods, measures, caveats), rebuild it to the anatomy and voice, and show the outline before rewriting. Skip Step 2. Keep the original URL. If Hasan agrees to a new one, keep the old URL working with a redirect stub, as `compatibility/` does, and check `scripts/fixtures/legacy-routes.json`.

## Never

- Invent statistics, clients, cases, quotes or pattern statements.
- Name Amazon, clients, employers or confidential work details.
- Offer or imply paid consulting in Hasan's name.
- Publish, commit or push without being asked.

## Keeping the references current

These two files are the canonical voice and article standard. `hjaffal-notes/branding/voice.md` and `article-standard.md` point here. When the voice changes, edit `references/voice.md` and bump its draft number and date.
