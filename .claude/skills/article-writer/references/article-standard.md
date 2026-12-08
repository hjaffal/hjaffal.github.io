source: claude

# Article standard: voice, search and agents

*Draft 1, 26 November 2026. How every article on hasanjaffal.com is built so that it reads as me (`references/voice.md`), ranks in search, and is understood, quoted and cited correctly by AI answer engines and agents (ChatGPT, Claude, Perplexity, Google AI Overviews).*

## The principle

Search engines and AI agents reward the same things executives do: a clear question, a direct answer, a visible structure, named sources and an identifiable expert. The voice and the optimisation point the same way. Nothing here asks for keyword stuffing or a lower register.

Two things are new compared with how the voice guide alone would write:

1. **Answer first.** The headline asks the executive question; the first visible paragraph answers it in 50 to 70 words. Agents quote that paragraph; executives read only that paragraph before deciding to continue.
2. **Every section can stand alone.** Agents lift passages, not pages. Each section opens with a sentence that makes sense without the rest of the article.

## Anatomy of an article

| Part | What it does | Rule |
|---|---|---|
| Title (H1) | The executive question | Phrased as people search and ask: "Should you invest in AI to…", "How do you measure…". Under 70 characters where possible. Main phrase near the front. |
| Subtitle | The reframe and the method | One sentence. |
| The short answer | Direct answer to the title | Visible, 50 to 70 words, starts with the answer ("Only if…", "Yes, when…"), names the conditions. Same text as `tldr`. |
| Opening | Pattern from experience, the usual view, the reframe, one sourced number | 3 short paragraphs. |
| Position | What AI changes and what it does not | One H2 phrased as a question. |
| Find, Lead, Prove | The framework | One H2 each, written "Find the value: which returns are worth understanding?" so the heading carries both the framework and the searchable question. Each ends with **Decision for the sponsor**. |
| Costs and alternatives | Real costs and the cheaper option | H2 as a question. |
| Questions for your team | 3 to 5 questions for the investment meeting | Numbered list. |
| Frequently asked questions | 3 to 4 questions people actually ask | Each answer 40 to 60 words, self-contained, no "as mentioned above". Mirrored in FAQ structured data. |
| Sources | Every number and external claim | Linked, with publisher and year. |
| Closing | Measured closing thought and the invitation | From the voice guide. |

Length: 1,200 to 1,800 words of body text, nine `##` sections (the published archive runs 1,230 to 1,420, Dec 2026). Long enough to be the best answer, short enough to be read.

## Writing rules for search and agents

- **One question per article.** If an article answers two questions, split it.
- **Name things fully the first time:** "the National Retail Federation (NRF)", "Find, Lead, Prove, my three-stage approach to AI value". Agents need the entity, not the pronoun.
- **Define terms in one sentence** where they first appear ("A fixable return is one caused by something the business controls…"). Definitions are the passages most often quoted.
- **Numbers with their source and year in the same sentence.** "US retail returns reached an estimated $890bn in 2024 (NRF and Happy Returns)". A number separated from its source is not citable.
- **Label claims** as experience, data or judgement (voice guide). Agents and readers trust labelled claims more.
- **Headings are descriptive questions or statements**, never clever. "Prove the impact: how do you know it paid?" not "The moment of truth".
- **Use lists and tables where content is a list or a comparison.** They are parsed reliably. Prose stays prose.
- **Link internally** to two to four related articles and the relevant topic page, with descriptive link text (never "here").
- **Link out** to the original source, not a summary of it.
- **Images:** descriptive alt text stating what the image shows and its point; no text that exists only in an image.
- **Dates:** set `last-updated` whenever the substance changes. Freshness is a ranking and citation signal.
- **Never** hide the answer in a collapsed element, an image or a script.

## Keywords

- One **primary phrase**: how the executive question is searched ("AI product returns analysis").
- Three to five **related phrases**: variants and the problem in plain words ("reduce product returns", "return reason codes", "returns root cause analysis").
- Use them where they belong naturally: title, short answer, one or two headings, alt text, meta description. Never more than reads naturally.

## Front matter template

```yaml
---
layout: post
title: "Should You Invest in AI to …?"           # the executive question, < 70 chars
subtitle: "The reframe, plus the method."
share-title: "Same as title or a shorter variant"
share-description: "Meta description: the answer and the method, 140 to 155 characters."
excerpt: "Two sentences for listings and feeds."
tldr: "The short answer, 50 to 70 words. Identical to the visible short answer."
reading_topics:
  - "investment"                                    # opportunities, investment, adoption, value
keywords:
  - "primary phrase"
  - "related phrase"
faq:                                                # 3 to 4, mirrored in the article body
  - q: "Question as people ask it?"
    a: "Self-contained answer, 40 to 60 words."
author: Hasan Jaffal                                # always the full name
last-updated: 2026-11-26
---
```

## Checklist before publishing

- [ ] Title is the executive question and matches how it is searched
- [ ] Short answer visible at the top, 50 to 70 words, identical to `tldr`
- [ ] Find, Lead, Prove headings carry the searchable question
- [ ] Every number has source and year in the same sentence, linked
- [ ] Each section's first sentence stands alone
- [ ] Terms defined on first use; entities named in full
- [ ] 3 to 4 FAQs, in the body and in `faq`
- [ ] 2 to 4 internal links with descriptive text
- [ ] Meta description 140 to 155 characters
- [ ] `author: Hasan Jaffal`, `last-updated` set
- [ ] Reads as me: run it against `references/voice.md`

## Site changes this standard needs (hasanjaffal.com)

Recommended; not yet made.

1. **Show the short answer.** The `tldr` is currently inside a collapsed "The argument in brief" box. Show it open at the top of the article.
2. **Full FAQ structured data.** `faq-schema.html` currently builds one question from the title and the share description. Build it from the `faq` front matter list instead, falling back to the current behaviour.
3. **Stronger author entity.** Extend the Person data in `article-schema.html` and on the About page: job title, LinkedIn and other profiles (`sameAs`), areas of expertise (`knowsAbout`), and Proofline Partners where appropriate. This is how engines connect the articles to an identifiable expert.
4. **A clean text version for agents.** Publish each article's Markdown alongside the page (or an `llms-full.txt` with the full text of key articles) so agents can read it without navigation and scripts.
5. **Consistent author name.** Some older posts use "Hasan J."; use "Hasan Jaffal" everywhere.
6. **Citations in the Article data:** add the sources as `citation` entries.
