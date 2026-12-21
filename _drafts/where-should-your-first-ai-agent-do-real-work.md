---
layout: post
title: "Where Should Your First AI Agent Do Real Work?"
subtitle: "Leaders ask which tasks an AI agent can do. The better question is which piece of work waits between people and systems, and where an agent's mistakes can be seen and undone before they cost much."
share-title: "Where Should Your First AI Agent Do Real Work?"
share-description: "Most firms keep AI agents on low-risk internal tasks. How to choose the first process where an agent can change a result, and how to test it fairly."
excerpt: "Most organisations using AI agents keep them on knowledge search and summaries, while a minority already let them approve material decisions. The first real use of an agent deserves a more deliberate choice than either."
tldr: "In work that waits between people and systems, where each step can be checked against a record and a wrong action can be undone cheaply. That usually means a high-volume service or back-office process with one owner, not a material decision and not a summary tool. Start there, set written limits on what the agent may do alone, and test it against cases handled the usual way."
reading_topics:
  - "opportunities"
keywords:
  - "AI agent use cases"
  - "where to use AI agents"
  - "agentic AI in business"
  - "first AI agent"
  - "AI agents for business processes"
faq:
  - q: "What is an AI agent in business?"
    a: "An AI agent is software that uses a language model to plan and carry out a sequence of steps across systems, such as reading a request, looking up records, drafting a reply and updating a case. Unlike a chat assistant, it acts on systems, so its mistakes can change records, payments or customer outcomes."
  - q: "Where do most organisations use AI agents today?"
    a: "Mostly on internal, lower-risk tasks. In an EY survey of 1,754 senior leaders published in December 2026, 83% of organisations using agents applied them to tasks such as knowledge search and document summaries, 60% to customer-facing tasks, and 41% let agents make or approve material business decisions."
  - q: "What makes a good first process for an AI agent?"
    a: "Work that waits at hand-offs between people and systems, in high volume, where each step can be checked against a record and a wrong action can be reversed at low cost. It should have one owner and a result already measured, such as time to resolve a case, so the effect of the agent can be compared."
author: Hasan Jaffal
last-updated: 2026-12-21
---

## Why is the usual first question about AI agents the wrong one?

Most conversations about AI agents start with capability: which tasks can an agent now do on its own? It is a fair question, and it misses a larger one. Where in the business does work wait between people and systems, and where could an agent's mistakes be seen and undone before they cost anything that matters?

An AI agent, in the sense used here, is software that uses a language model to plan and carry out a sequence of steps across systems: reading a request, looking up records, drafting a reply and updating a case. That ability to act is what makes the choice of where to put the first one a business decision rather than a technical one.

The early pattern is uneven. In an [EY survey published in December 2026](https://www.prnewswire.co.uk/news-releases/ey-survey-organizations-with-connected-ai-agent-controls-more-likely-to-report-greater-savings-and-to-reinvest-in-growth-302957206.html), 83% of organisations using agents applied them to lower-risk internal tasks such as knowledge search and document summaries, yet 41% already let agents make or approve material business decisions. In the same 2026 survey, 99% reported at least one agent issue or near miss in the previous 12 months.

[HASAN 1: a pattern you have seen in where organisations point their first AI agent, for example a summary tool or a high-profile decision]

I read those 2026 figures as two ends of one mistake. One end keeps agents where they cannot change a result; the other hands them decisions before anyone knows how they fail.

## What does an AI agent change about where the opportunities sit?

An agent changes the cost of moving a case from one step to the next. In my judgement, much of the delay in service and back-office work is not the work itself but the waiting: a request sits in a shared inbox until someone gathers three records from three systems, and then it waits again for a reply to be written and checked.

That is where an agent differs from a chat assistant, which helps one person do one task faster. An agent can carry the case across the hand-offs, so the gain shows up as shorter waits and fewer stalled cases, not as a few minutes saved per person.

An agent does not change whether the steps are clear. If nobody can say what a correct outcome looks like for a case, an agent will produce confident outcomes nobody can check. It also does not remove the need for someone to own the result.

## Find the value: which work is held back by hand-offs?

Look for processes where cases wait, not where people type. Three features mark a strong candidate, in my judgement. The work arrives in volume and waits at hand-offs between teams or systems. Each step can be checked against a record, such as an order, a contract or a payment. A wrong action can be reversed at low cost, because nothing leaves the organisation until a person or a rule has confirmed it.

To illustrate with a hypothetical example: a supplier asks why an invoice has not been paid. The answer needs the purchase order, the goods receipt and the payment run, held in different systems. Today the question waits in a shared inbox for days. An agent could gather the records, find the mismatch and draft the reply, while a person approves what is sent. Every step is checkable, and nothing irreversible happens without a person.

The value pool is the waiting removed, multiplied by volume, and what the wait costs: late fees, supplier goodwill, repeat contacts or customers who leave. Size it as a range from your own case data, and write down which part of the delay the agent can remove and which part is a rule or an approval it cannot touch.

Material decisions belong later. A credit limit, a claim payment or a contract term may be where the money is, but they are the wrong place to learn how an agent fails. Earlier articles look at [where AI opportunities sit beyond cost](/2026-12-21-should-your-search-for-ai-opportunities-start-with-cost/) and at [who should be allowed to act on an AI signal](/2026-08-20-assign-decision-rights-now-how-to-turn-ai-signals-into-fast-authorized-actions/).

**Decision for the sponsor:** which one process has volume, waiting at hand-offs, checkable steps and reversible actions, and how large is the waiting it could remove?

## Lead the change: who owns what the agent does?

An agent needs an owner for the result, not for the technology. The head of the process the agent works in should own its outcomes in the same way as the work of their team, including its mistakes.

Write down, before the agent goes live, what it may do on its own, what it may only propose, and what it must hand to a person. Set limits in the terms the business already uses: amounts, customer types, case categories. Agree who can stop it. In the same EY survey of December 2026, 65% of organisations said they could immediately halt an agent or revoke its access, which leaves a third that could not.

The people who handled the cases change role. They review what the agent proposes, deal with the cases it hands back and tell the owner when its judgement drifts. Their knowledge of the exceptions is what makes the agent safe, so involve them from the start.

**Decision for the sponsor:** who owns the agent's results, what may it do alone, and who can stop it within minutes?

## Prove the impact: how do you know the agent changed a result?

Separate two questions. First, does the agent do each step correctly, judged against a sample of cases your own experts have checked? Second, did the process change: are cases resolved faster, are fewer reopened, did the backlog fall? The first can be shown within weeks. The second needs a comparison with cases handled the usual way over the same period.

Track the failures as carefully as the gains. Count the actions reversed, the cases handed back and the near misses found in review. A falling reversal rate is evidence that the limits can widen; a rising one is a reason to narrow them.

Write the stop rule before the test starts: the error rate or the result below which the agent goes back to proposing only, or is withdrawn. Staged funding makes that rule easier to keep, as set out in [how to fund an AI pilot so you can stop it in time](/2026-12-09-how-should-you-fund-an-ai-pilot-so-you-can-stop-it/).

**Decision for the sponsor:** on the evidence against a comparison, should the agent act alone on more cases, stay as it is, or step back to proposing only?

## What does it cost, and what is the simpler alternative?

I would not expect the model to be the largest cost. The larger costs are usually connecting the agent to the systems it must read and update, setting the access rights it needs and no more, expert time to review its work, and the running cost of each case it handles. [Gartner reported in December 2026](https://www.gartner.com/en/newsroom/press-releases/2026-12-08-gartner-says-35-percent-of-organizations-remain-locked-in-the-ai-pilot-phase) that 31% of infrastructure and operations leaders it surveyed named the inability to show measurable business value as the main barrier to scaling AI.

The simpler alternative deserves a fair comparison. If the steps never vary, a fixed rule or a scripted automation is cheaper and more predictable than an agent. If cases wait because one person approves every one of them, a new approval limit may remove more delay than any software. My view is that an agent earns its place where the cases vary too much for a rule and too little to need a specialist.

## Questions to put to your team

1. Where do our cases wait longest between people and systems, and how many are waiting today?
2. Which steps in that process can be checked against a record?
3. Which actions could an agent take that we could not undo?
4. Who would own the agent's results, and who could stop it?
5. Would a rule, a script or a new approval limit remove the same delay?

## Frequently asked questions

### What is an AI agent in business?

An AI agent is software that uses a language model to plan and carry out a sequence of steps across systems, such as reading a request, looking up records, drafting a reply and updating a case. Unlike a chat assistant, it acts on systems, so its mistakes can change records, payments or customer outcomes.

### Where do most organisations use AI agents today?

Mostly on internal, lower-risk tasks. In an EY survey of 1,754 senior leaders published in December 2026, 83% of organisations using agents applied them to tasks such as knowledge search and document summaries, 60% to customer-facing tasks, and 41% let agents make or approve material business decisions.

### What makes a good first process for an AI agent?

Work that waits at hand-offs between people and systems, in high volume, where each step can be checked against a record and a wrong action can be reversed at low cost. It should have one owner and a result already measured, such as time to resolve a case, so the effect of the agent can be compared.

## Sources

- EY, [survey of senior leaders on AI agent controls, savings and reinvestment](https://www.prnewswire.co.uk/news-releases/ey-survey-organizations-with-connected-ai-agent-controls-more-likely-to-report-greater-savings-and-to-reinvest-in-growth-302957206.html), December 2026. Survey of 1,754 senior leaders in 25 countries, fieldwork July to August 2026.
- Gartner, [press release on the share of firms still in the AI pilot phase](https://www.gartner.com/en/newsroom/press-releases/2026-12-08-gartner-says-35-percent-of-organizations-remain-locked-in-the-ai-pilot-phase), December 2026. Survey of 298 infrastructure and operations leaders, June to August 2026.

The first agent is worth more for what it teaches about how agents fail than for what it shows they can do, so put it where those lessons are cheap. More on this question in the [opportunities](/topics/opportunities/) topic.
