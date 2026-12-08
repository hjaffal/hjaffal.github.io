---
name: article-writer
description: Write a new hasanjaffal.com article in Hasan Jaffal's voice from one of the four reading topics (Opportunities, Investment decisions, People & adoption, Outcomes & evidence), with an optional angle. Proposes uncovered topics first, then outlines, drafts to _posts/ and runs the voice and findability checks. Use for any new or rewritten article on the site.
---

# Write a hasanjaffal.com article from a category

This skill is the single home for how articles on hasanjaffal.com are written. Everything it needs lives here:

- `references/voice.md`: the voice (reframe, then prove; Find, Lead, Prove; executive first; receipts; British English). **Canonical copy.**
- `references/article-standard.md`: anatomy, front matter template, keywords and the pre-publish checklist. **Canonical copy.**
- `../article-category-picker/SKILL.md`: topic definitions, the current mix and the depth check.
- `_data/writing.yml`: the four topics, their reader questions and URLs.

Read both reference files in full before writing anything. If they disagree with an older source (`_data/writing-config.yml`, old posts, memory of earlier drafts), the reference files win.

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

## Step 3: Research and brief

1. Find the sourced numbers the piece needs. Primary sources only, with publisher and year, linked. Never invent a statistic, study, case, quote or result.
2. Pattern statements and anonymised cases come only from Hasan. If he has not supplied one, leave it out; do not write "In most organisations I work with…" on his behalf. Ask once whether he has a true pattern or case for this piece.
3. Write a short brief: headline, subtitle (the reframe), short answer (50 to 70 words), the reframe in two sentences, the three Find, Lead, Prove decisions for the sponsor, the cheaper alternative, primary and related keywords, 2 to 4 internal links (real URLs only).

## Step 4: Outline for approval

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

For career pieces aimed at individuals, use **Decision for you** and "Questions to ask yourself" (see the voice guide).

Show the outline and wait for approval before drafting.

## Step 5: Draft

- File: `_posts/YYYY-MM-DD-slug.md`, slug from the headline, lowercase with dashes.
- Front matter: the template in `references/article-standard.md`, with `reading_topics:` set to the category id, `author: Hasan Jaffal` and `last-updated` set to today. Copy `layout`, `cover-img`, `share-img` and `tags` conventions from the most recent post in the same topic.
- Body: 1,600 to 1,900 words, nine `##` sections, no H1 in the body (the layout renders the title).
- The `tldr` is the short answer; the layout shows it. Do not repeat it as a body paragraph unless the latest posts do.
- Do not add a newsletter or "Share your view" call to action in the body: the layout adds the invitation.
- Do not write image files. If an image is wanted, say so and propose alt text.

## Step 6: Check before handing over

Run each check and report every failure, not only a pass:

1. The checklist in `references/article-standard.md`, item by item.
2. Voice: banned words, dashes used as punctuation, US spellings in prose, one-word sentences, "it's not X, it's Y" more than once, staccato runs, selling language, more than one personal line.
3. Receipts: every number has its source and year in the same sentence and a link; every illustrative example is labelled; no unverified pattern statement.
4. Depth: word count of the body and the `##` count (Step 4 of `article-category-picker`).
5. Mix: the topic counts before and after (Step 1 of `article-category-picker`).
6. If the site builds locally: `bundle exec jekyll build` then `python3 scripts/check-publication.py`.

Quick mechanical scan (body only, run from repo root):

```bash
f=_posts/<file>.md
awk 'BEGIN{n=0} /^---$/{n++; next} n>=2' "$f" > /tmp/body.md
wc -w /tmp/body.md; grep -c '^## ' /tmp/body.md
grep -n -i -E '\b(revolutionary|game-changing|unlock|unleash|harness|leverage|journey|transformative|cutting-edge|seamless|robust|supercharge|landscape|dive in|fast-paced)\b' /tmp/body.md
grep -n -E ' — | – | - ' /tmp/body.md
grep -n -E '\b(organization|program|color|optimize|analyze|behavior)\b' /tmp/body.md
```

## Output

1. Link to the draft file and the word and section counts.
2. The checklist results, failures first.
3. Open questions for Hasan: missing pattern statements or cases, unverified numbers marked [Guessing].

Ask before committing, pushing or opening a pull request.

## Keeping the references current

These two files are the canonical voice and article standard. `hjaffal-notes/branding/voice.md` and `article-standard.md` point here. When the voice changes, edit `references/voice.md` and bump its draft number and date.
