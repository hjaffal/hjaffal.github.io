---
name: article-category-picker
description: Pick which of the four hasanjaffal.com reading topics (Opportunities, Investment decisions, People & adoption, Outcomes & evidence) a new article draft belongs in, and check it matches the site's article depth. Use before publishing any new post to _posts/.
---

# Pick the category for a new article

Use this skill when Hasan has a new article draft (a file in `_posts/`, a pasted draft, or just a title and thesis) and wants to know which reading topic it belongs in.

## Source of truth

- The four topics and their reader questions: `_data/writing.yml` -> `topics`.
- How a post is assigned: `_includes/reading-topics.html`. Order of precedence:
  1. `reading_topics:` in the post's front matter.
  2. `overrides:` in `_data/writing.yml`.
  3. Fallback: `value` if tagged `risk-intelligence`, otherwise `adoption`.
- Never rely on the fallback. New posts set `reading_topics:` in front matter. Older posts are pinned in `overrides:`; every post had an explicit topic as of Dec 2026, and Step 1 should report `fallback-assigned: 0`. If it does not, list those posts and propose a topic for each.

| id | Label | Stage | The reader's question |
|---|---|---|---|
| opportunities | Opportunities | Find | Where could AI make a difference? |
| investment | Investment decisions | Find | What deserves investment? |
| adoption | People & adoption | Lead | What needs to change in the work? |
| value | Outcomes & evidence | Prove | How do we judge the result? |

## Step 1: Count the current mix

Run from the repo root and report the table:

```bash
python3 - <<'PY'
import yaml, glob, os, collections
w = yaml.safe_load(open('_data/writing.yml')); ov = w.get('overrides', {})
c = collections.Counter(); fb = 0
for f in sorted(glob.glob('_posts/*.md')):
    fm = yaml.safe_load(open(f).read().split('---')[1]); k = os.path.basename(f)[:-3]
    v = fm.get('reading_topics') or ov.get(k)
    if not v:
        fb += 1; tags = fm.get('tags') or []
        v = ['value'] if 'risk-intelligence' in tags or fm.get('position_tag') == 'risk-intelligence' else ['adoption']
    c[v[0]] += 1
print(dict(c), 'fallback-assigned:', fb)
PY
```

## Step 2: Classify by fit

Decide which reader question the article answers. Test the draft's thesis and its closing action against each topic:

- **opportunities**: names a place in the business where AI could change the work or the customer outcome, and ends with a small test to learn whether it is real.
- **investment**: weighs cost, alternatives (including doing nothing or a cheaper control) and stop rules. The core question is "should we fund this?"
- **adoption**: about people, skills, roles, decision rights, escalation, or how the work and ownership change.
- **value**: about measurement, metrics, attribution, reporting versus intelligence, or judging whether the result paid off.

Score each topic 0 to 3 for fit and quote the sentence from the draft that justifies the score. The highest score is the primary topic. Add a second topic only if it also scores 3; never more than two.

## Step 3: Apply the balance rule

Fit decides. Balance is a tie-breaker only: if two topics tie on fit, pick the one with fewer articles. If the article fits only an over-represented topic, say so plainly and, when it is easy, suggest the angle that would move it to an under-represented topic. Do not force a weak fit to fix the counts.

## Step 4: Check depth matches the site

Every current article follows the same template. Flag any gap:

- Body length 1,200 to 1,800 words (front matter excluded; the archive runs 1,230 to 1,420).
- 9 `##` sections.
- Front matter has `title`, `subtitle`, `share-title`, `share-description`, `excerpt`, `tldr`, `keywords`, `faq` (3 or 4 questions), `author`, `reading_topics`.
- Plain language for leaders; one idea per section; ends with a concrete next step.

## Output

Reply with:

1. **Topic**: id and label, plus confidence [Certain] / [Likely] / [Guessing].
2. **Why**: the fit scores with the quoted evidence.
3. **Mix after adding**: counts before and after.
4. **Depth check**: pass, or the list of gaps.
5. **Front matter line** to paste: `reading_topics:` with the chosen id(s).

Ask before editing the post file, committing or pushing.

## Works with

- `article-writer`: writes the article for a chosen topic; this skill confirms the fit and the depth.
