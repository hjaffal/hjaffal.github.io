---
layout: post
title: "Will Your AI Still Pay for Itself at Full Scale?"
subtitle: "Leaders ask what an AI programme will cost to build and launch. The better question is what one unit of work will cost to run at full volume, and whether its value stays above that cost as use grows."
share-title: "Will Your AI Still Pay for Itself at Full Scale?"
share-description: "AI costs grow with every case it handles. Before you scale, compare the cost to run one unit of work with the value it creates, and set a cost ceiling."
excerpt: "AI business cases are usually approved on the cost to build. The cost that decides whether they pay is the cost to run one unit of work at full volume, and few organisations measure it."
tldr: "Only if the value of each unit of work stays above its full running cost as volume grows. AI charges for every case it handles, and agents make many calls for each task, so a pilot that pays at small volume can lose money at scale. Before you approve the scale-up, price one unit of work, compare it with the value it creates, and agree a cost ceiling."
reading_topics:
  - "investment"
keywords:
  - "AI unit economics"
  - "AI running costs"
  - "AI cost per transaction"
  - "AI inference costs budget"
  - "scaling AI business case"
faq:
  - q: "What is the unit cost of AI?"
    a: "It is the full cost of using AI to handle one unit of work, such as one claim, one invoice or one customer query. It includes model and computing charges, the people who review outputs, monitoring, data upkeep and support. Dividing the total running cost by the volume handled gives a figure the business can compare with value."
  - q: "Why can AI cost more at scale when model prices are falling?"
    a: "Prices per call have fallen, but the number of calls per task has risen. Agents plan, check and retry, so one task can trigger many model calls. Gartner said in August 2026 that sending a task to an agentic reasoning model costs at least five times more than a basic chatbot interaction."
  - q: "What is an AI cost ceiling?"
    a: "A cost ceiling is the highest running cost per unit of work at which the use case still creates value, agreed before the scale-up is approved. If the measured unit cost rises above it, the owner must act: redesign the workflow, use a cheaper model for simple cases, or pause the expansion."
  - q: "Who should own the running cost of an AI use case?"
    a: "The business owner whose result the AI is meant to improve, not only the technology team. The owner decides how much each unit of work is worth, so the same person should see what each unit costs to run. Finance can supply the method, but the trade-off between cost and value belongs to the business."
author: Hasan Jaffal
last-updated: 2026-12-16
---

## Why is the cost to build the wrong number to approve an AI programme on?

Most AI investment decisions are made on the cost to build: the licences, the integration work, the project team and the pilot. The question leaders bring to the approval meeting is how much the programme will cost to get live. It is a fair question, and it misses a larger one: what will one unit of work cost to run once everyone uses it, and will the value of that unit stay above the cost?

[HASAN 1: a pattern you have seen in how AI business cases treat running costs, for example a pilot approved on build cost alone]

The evidence suggests that few organisations can answer it. PwC's November 2026 findings for the Gulf Cooperation Council (GCC), drawn from its EMEA CIO Survey, show that [93% of technology leaders with sight of their AI budgets expect spending to rise, yet just 5% manage AI costs in direct relation to the value they create](https://www.pwc.com/m1/en/media-centre/2026/gcc-ai-investment-enterprise-transformation.html). In that sample, spending is growing and almost no one is pricing it against the result.

## What does AI change about running costs, and what does it not?

AI changes the shape of the cost. Most business software costs roughly the same whether it is used a little or a lot: a licence, a server, a support contract. AI charges for every case it handles, because each request to a model is paid for in computing time. The bill therefore grows with use, which is exactly what a successful programme produces.

Agents make that sharper. An AI agent plans a task, calls a model, checks the answer, looks something up and calls the model again. Gartner said in August 2026 that [routing a task to an agentic reasoning model raises inference costs by at least five times compared with a basic chatbot interaction](https://www.gartner.com/en/newsroom/press-releases/2026-08-17-gartner-predicts-ai-inference-costs-per-agentic-workflow-will-increase-more-than-fivefold-through-2028), and predicted that inference costs per agentic workflow will rise more than fivefold through 2028. Prices per call fall; calls per task rise faster.

What AI does not change is the arithmetic of a sound investment. A use case pays when the value of each unit of work is higher than the full cost of producing it. That was true of every process before AI, and it remains true now. The difference is that the cost side used to be stable enough to ignore after approval, and with AI it is not.

## Find the value: what is one unit of work worth, and what does it cost to run?

The unit cost of AI is the full cost of using AI to handle one unit of work: one claim, one invoice, one customer query, one contract reviewed. It includes the model and computing charges, the people who review the outputs, monitoring, data upkeep and support, divided by the volume handled.

To take an illustrative example, a claims team might find in a pilot that AI handles a straightforward claim for a few euros of computing and review time, against a much higher cost for the same claim handled by hand. At pilot volume the gap looks wide. At full volume, with an agent added to chase missing documents and a second model checking for fraud, the cost of each claim can climb while the value of handling it stays the same.

So the value side needs the same discipline. A unit of work is worth what changes because AI handled it: staff time released and actually used, a faster payment that keeps a customer, an error avoided. In my judgement, value per unit is rarely spread evenly: it sits in some cases and is absent in others, and the simple cases are often where AI is cheapest and least needed.

**Decision for the sponsor:** what is one unit of work worth to the business, what does it cost to run at the volume you plan, and in which cases does the gap stay positive?

## Lead the change: who owns the cost of each unit of work?

The running cost of AI usually lands in the technology budget, while the value lands in a business unit. That split is where cost control breaks down. The team that sees the bill cannot judge whether a case was worth handling, and the team that gets the value never sees the bill.

In my judgement, the owner of the business result should also own the unit cost. The head of claims, not the head of technology, should know what each claim costs to run with AI, because only that person can decide whether a costly case deserves the expensive route or a cheaper one. Finance can design the method; the trade-off belongs to the business.

The agreement to settle before scale-up is a cost ceiling: the highest unit cost at which the use case still pays, with an agreed response when the measured cost crosses it. The response might be to redesign the workflow, to send simple cases to a cheaper model, or to pause the expansion. Agreeing that before the numbers arrive prevents the argument from becoming a defence of sunk cost. A similar logic for stopping a pilot is in [how to fund an AI pilot so you can stop it in time](/2026-12-09-how-should-you-fund-an-ai-pilot-so-you-can-stop-it/), and the cost of leaving decisions without an owner is set out in [what unclear ownership costs an AI investment](/2026-09-22-the-hidden-cost-of-deploying-ai-into-unclear-ownership/).

**Decision for the sponsor:** who owns the unit cost of this use case, what ceiling has that person agreed, and what happens when the cost crosses it?

## Prove the impact: how will you know the AI still pays as it grows?

The proof is a unit cost and a unit value measured on the same cases, month by month, as volume rises. A total spend figure cannot show this, because total spend should rise when a programme succeeds. What matters is whether the cost of each unit rises faster than its value.

Few organisations measure it yet. Deloitte's European CFO Survey of autumn 2026 cites its own State of AI in the Enterprise research: [71% of organisations track total AI spend, but only 44% track the cost of inference per unit](https://www.deloitte.com/emea/en/our-thinking/european-cfo-survey-autumn-2026.html). The national results point the same way: in Deloitte's autumn 2026 survey, only 11% of German CFOs said they could link AI costs to the value they created, and 40% of Swiss CFOs reported AI costs above the original budget.

A second check is the comparison with the alternative. A unit cost that looks low against the manual process may look high against a simpler fix, such as clearer forms that remove the cases that need reading at all. The question raised in [whether to fix the process before deploying an AI model](/2026-05-15-ai-wont-save-a-sloppy-process/) applies to running costs as much as to build costs.

**Decision for the sponsor:** which unit cost and unit value will you report each month, and at what level would you slow or stop the expansion?

## What does this cost, and what is the simpler alternative?

Measuring unit cost takes work. Model and computing charges have to be traced to use cases, review time has to be counted, and volume has to be recorded on the same basis. It means new reporting between technology, finance and the business, and some months before the numbers are trusted.

The simpler alternative is to set a total AI budget and manage within it. That is reasonable while the programme is small, the use cases are few and the spend is a minor line. It becomes risky once AI handles a large share of a core process, because a fixed budget then forces one of two bad choices: cut the service when the budget runs out, or overspend and explain it later. Doing nothing is also a fair option for a use case whose value per unit is small: if the cheapest version still costs more than the work is worth, the right answer is not to scale it.

## Questions to put to your team

1. What does one unit of work cost to run with AI today, including review time, and what will it cost at full volume?
2. What is that unit worth to the business, and in which cases is the value highest?
3. Who owns the unit cost, and what ceiling have they agreed?
4. Which cases could use a cheaper model or a simpler fix without losing value?
5. What will we report each month to show that the value per unit stays above the cost?

## Frequently asked questions

### What is the unit cost of AI?

It is the full cost of using AI to handle one unit of work, such as one claim, one invoice or one customer query. It includes model and computing charges, the people who review outputs, monitoring, data upkeep and support. Dividing the total running cost by the volume handled gives a figure the business can compare with value.

### Why can AI cost more at scale when model prices are falling?

Prices per call have fallen, but the number of calls per task has risen. Agents plan, check and retry, so one task can trigger many model calls. Gartner said in August 2026 that sending a task to an agentic reasoning model costs at least five times more than a basic chatbot interaction.

### What is an AI cost ceiling?

A cost ceiling is the highest running cost per unit of work at which the use case still creates value, agreed before the scale-up is approved. If the measured unit cost rises above it, the owner must act: redesign the workflow, use a cheaper model for simple cases, or pause the expansion.

### Who should own the running cost of an AI use case?

The business owner whose result the AI is meant to improve, not only the technology team. The owner decides how much each unit of work is worth, so the same person should see what each unit costs to run. Finance can supply the method, but the trade-off between cost and value belongs to the business.

## Sources

- PwC Middle East, [GCC's AI investment surge outpaces enterprise transformation, new report finds](https://www.pwc.com/m1/en/media-centre/2026/gcc-ai-investment-enterprise-transformation.html), press release, 11 November 2026, drawing on PwC's EMEA CIO Survey.
- Deloitte, [European CFO Survey, Autumn 2026](https://www.deloitte.com/emea/en/our-thinking/european-cfo-survey-autumn-2026.html), fieldwork September and October 2026, 1,170 CFOs in 12 countries; includes figures from Deloitte's State of AI in the Enterprise.
- Gartner, [Gartner Predicts AI Inference Costs Per Agentic Workflow Will Increase More Than Fivefold Through 2028](https://www.gartner.com/en/newsroom/press-releases/2026-08-17-gartner-predicts-ai-inference-costs-per-agentic-workflow-will-increase-more-than-fivefold-through-2028), press release, 17 August 2026.

An AI programme that succeeds will be used more, and a business case should be built for that success rather than for the pilot. More on weighing such choices is in the [investment decisions](/topics/investment-decisions/) topic.
