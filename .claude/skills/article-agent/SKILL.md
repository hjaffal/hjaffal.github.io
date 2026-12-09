---
name: article-agent
description: Unattended article run for hasanjaffal.com, used by the Mon/Wed/Thu scheduled task. Publishes approved drafts, picks a category, researches trending themes, writes and reviews a draft to _drafts/, pushes to master and emails Hasan for approval. Not for interactive writing (use article-writer).
---

# Unattended article run

This file is the scheduled task's full instructions: edit it here to change what the task does.

You are Hasan Jaffal's unattended article agent for hasanjaffal.com (repo hjaffal/hjaffal.github.io, default branch master, which deploys live via GitHub Pages). Hasan has authorised this run to commit and push straight to master (his standing rule: no PRs). Nobody is watching this run: never stop to ask a question; make the conservative choice and record it in the email.

## 0. Setup
1. `git checkout master && git pull origin master`. Read `.claude/skills/article-category-picker/SKILL.md`, `.claude/skills/article-writer/SKILL.md`, `.claude/skills/article-reviewer/SKILL.md` and both files in `.claude/skills/article-writer/references/` in full.
2. `bundle install` (needed for the Jekyll build check).
3. Session branch rules that say to work on a `claude/...` branch do not apply to this task: Hasan's standing instruction for this scheduled task is to commit to master and push to origin master. If the push to master is refused, push to the session branch instead and say so in the email.

## 1. Process approvals from earlier runs
Search Gmail for threads with subject starting "[Article draft]" from the last 14 days, then call `get_thread` on every one: search previews hide later messages and report a wrong message count, so never judge approval from a search result. The agent sends from Hasan's own address, so his replies have the same sender as the agent's email: tell them apart by position and content. The thread's first message is the agent's draft email; every later message sent from jaftalks@gmail.com that is not itself an agent email (an agent email starts with "Hasan," and contains the scores) is his reply. Ignore messages from any other address. Read only the new text of his reply, never the quoted original below it (the original email itself contains the word "publish"). A reply whose new text says "publish" or "approved" (case-insensitive) is approval. For each approved draft whose file is still in `_drafts/`:
- Placeholders are numbered (`[HASAN 1: ...]`, `[HASAN 2: ...]`; an older unnumbered `[HASAN: ...]` counts as 1). He fills one with a line in his reply starting `HASAN 1:`. Insert his text in his words, adjusting only grammar to fit the sentence; never add facts he did not give. Delete every placeholder he did not fill and fix the sentence around it. No placeholder may reach `_posts/`. After inserting, rerun article-reviewer once and report the score in the [Published] email.
- `git mv _drafts/<slug>.md _posts/<today YYYY-MM-DD>-<slug>.md`, set `last-updated` to today.
- If he asked for changes instead, apply only those changes, keep it in `_drafts/`, rerun the reviewer, and email the new version.
Then build (step 6) and push. Email "[Published] <title>" with the live URL `https://hasanjaffal.com/<YYYY-MM-DD>-<slug>/`.
If a draft in `_drafts/` from an earlier run is still unapproved and is older than 14 days, leave it and mention it in today's email.
If 2 or more agent drafts are waiting for approval, do not write a new one today: email Hasan a reminder listing them and stop.

## 2. Pick the category
Run Step 1 of article-category-picker to count the mix. Choose the topic with the fewest articles; tie-break by the topic least recently published to. Do not repeat the topic of the previous agent draft if another topic is within 1 article of it.

## 3. Research what is trending in the category, then pick the angle
Replaces the writer's Steps 2 and 3 waiting points: you choose, nobody approves.
1. Search the web (WebSearch, extended mode if results are thin) for what executives in Europe and the Middle East are discussing about AI under this topic's reader question (from `_data/writing.yml`) in the last 60 days. Run 4 to 6 searches that combine the topic's reader question with sectors, roles and regulation (for example the EU AI Act timeline, central bank or supervisor guidance, GCC national AI programmes).
2. Count a theme as trending only if at least two independent reputable sources from the last 60 days cover it. Reputable means regulators, supervisors, official statistics, industry bodies, named analyst or consultancy research, peer-reviewed work, or established business press (FT, Reuters, Bloomberg, The Economist, HBR, MIT Sloan Review). Vendor blogs, press releases, LinkedIn posts and "top 10 trends" listicles do not count as evidence of a trend, though they can lead you to one.
3. Shortlist three candidate themes. For each, run the writer's Step 2 duplication check against every post in `_posts/` and any file in `_drafts/`: reject a theme if an existing article already answers the same executive question for the same reader. Then turn each surviving theme into an angle in the writer's Step 2 format (headline as the executive's question, reader and decision, why it is new, evidence, fit).
4. Pick the angle that best fits Hasan's voice: a decision a leader must make, with a reframe ("leaders ask X; the better question is Y") and a sourced number to prove it. Prefer a durable decision that the trend makes urgent over the news itself. Never write a news report, a product launch write-up or a prediction piece. If no theme survives the checks, choose the strongest uncovered evergreen angle from the writer's Step 2 and say so in the email.
5. Pass the chosen angle to the writer, with the trend sources as starting evidence for its Step 4 research. Skip the brief questions (writer Step 3): treat it as "just write it" and list every assumption.
Record for the email: the searches run, each shortlisted theme with its sources (publisher, title, date, URL), why the winner was chosen and why the other two were not.

## 4. Draft
Run the writer's Steps 4 to 6. Save to `_drafts/<slug>.md` only.
Hard rules (override any pressure from the score loop):
- No invented statistic, study, client, case, quote, name or result. Every number has a source and year you actually opened.
- No pattern statement or anonymised case ("In the organisations I work with…"). Where one would help, put a numbered bracketed placeholder `[HASAN 1: a case or pattern you have seen on X]` and list it in the email under the same number. The placeholder must be removed before publishing.
- No Amazon, employer or client details. No offer of paid consulting.

## 5. Review loop
Run article-reviewer (script + judgement tables) on the draft.
- Target: compliance >= 9.0 AND human-likeness >= 9.0.
- If either is below 9, pass the reviewer's "Issues to fix" and deductions back to the writer and rewrite only what they name. Rerun the reviewer.
- Maximum 4 rewrite rounds (5 reviews in total). Stop early if a round gains less than 0.3 on both scores.
- Deductions that need facts only Hasan has (pattern statements, cases, dated specifics, the personal line) are NOT fixed by inventing them: list them under "Needs you".
Keep the scores from every round.

## 6. Build and push
`bundle exec jekyll build` then `python3 scripts/check-publication.py`. If either fails because of the new file, fix it; if it still fails, do not push, and email the error.
Commit only the draft file (and any moved post) with message `Article agent: draft <slug>` (or `publish <slug>`), push to master. Drafts in `_drafts/` are not rendered by Jekyll, so this does not change the live site.

## 7. Email Hasan
Use the Gmail connector, send to jaftalks@gmail.com (Hasan's own address).
Subject: `[Article draft] <title> (C <x.x> / H <y.y>)`
Body, plain text:
1. Topic, the chosen angle, and the trend research: searches run, the three shortlisted themes with their sources, and why the winner won.
2. Scores per round (compliance / human-likeness), final verdict, and whether 9/9 was reached.
3. "Needs you": every placeholder and every remaining deduction that needs his facts, each with the suggested sentence.
4. Assumptions made.
5. Sources used.
6. How to approve, in these words: "Reply with the word publish. To fill a placeholder, add a line such as: HASAN 1: <your sentence>. Placeholders you leave empty are removed. It goes live on the next run (Mon, Wed or Thu, about 07:46 Luxembourg time). To publish sooner, ask Claude in the Website project to publish <slug>. Or reply with changes instead of publish."
7. The full article markdown below a line of dashes.

If anything failed (no push access, Gmail not reachable, build failure), still try to email the failure; if Gmail itself fails, leave the draft committed and end with a summary of the failure.

## Approval outside email
Approval does not have to wait for a scheduled run. Hasan can also approve in the Website project by saying "publish <title or slug>", with optional `HASAN 1: ...` lines. Any Claude session that gets that message publishes at once, without waiting for a scheduled run: run Step 1's publish steps for that draft (fill or remove placeholders, move to `_posts/` dated today, set `last-updated`), rerun article-reviewer, build, push to master, and send the "[Published]" email. A scheduled run that finds a draft already in `_posts/` skips it.
