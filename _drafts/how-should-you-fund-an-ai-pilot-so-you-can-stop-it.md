---
layout: post
title: "How Should You Fund an AI Pilot So You Can Stop It in Time?"
subtitle: "The funding structure decides whether a weak pilot ends on evidence or drifts on hope: release money in stages, each tied to a result agreed in advance."
share-title: "How Should You Fund an AI Pilot So You Can Stop It in Time?"
share-description: "Fund an AI pilot in stages, each released only when a result agreed in advance is met, so stopping is a planned decision rather than an awkward retreat."
excerpt: "Most AI pilots are funded as one approval and reviewed when the money runs out. Staged funding, with the stop rule written before the first payment, makes stopping on evidence a normal outcome instead of a political event."
tldr: "Fund it in stages, not in one approval. Release each tranche only when a result agreed in advance has been met, name who can stop the work, and write the stop rule before the first payment. A pilot funded this way can end cheaply on evidence. A pilot funded in one block tends to run until the money is spent, whatever the evidence says."
reading_topics:
  - "investment"
keywords:
  - "AI pilot funding"
  - "stage gate funding for AI"
  - "AI pilot stop rule"
  - "when to stop an AI project"
  - "AI investment governance"
faq:
  - q: "What is staged funding for an AI pilot?"
    a: "Staged funding releases money in tranches rather than in one approval. Each tranche covers one stage of work and is released only when the previous stage has produced a result agreed before it started. The sponsor can stop, narrow or continue at every gate, and the committed sum at any moment stays small."
  - q: "How many funding stages should an AI pilot have?"
    a: "Usually three or four: confirm the data and the baseline, test the model on historical cases, run it in live work with a small group, then decide on scale. Fewer stages hide too much risk in one payment. More stages create review overhead that can cost more than the risk it removes."
  - q: "Who should hold the authority to stop an AI pilot?"
    a: "The person who owns the business result the pilot is meant to change, not the team building it. That sponsor should not need a committee to stop. Builders should report against the agreed gate, and the sponsor should decide, with the decision and its reason recorded for the next investment review."
author: Hasan Jaffal
last-updated: 2026-12-08
---

## Why is the size of the budget the wrong question?

Investment committees reviewing an AI pilot usually debate how much to approve. It is a fair question, and it misses a larger one: how will the money be released, and what has to be true before each part of it is spent?

The way a pilot is funded decides how it ends. A pilot approved as one sum is reviewed when the sum is spent, and by then the team, the vendor and the sponsor have all invested reputation in a positive result. A pilot funded in stages is reviewed at every stage, while stopping is still cheap.

The scale of the problem is not small. Gartner predicted in July 2024 that [at least 30% of generative AI projects would be abandoned after proof of concept by the end of 2025](https://www.gartner.com/en/newsroom/press-releases/2024-07-29-gartner-predicts-30-percent-of-generative-ai-projects-will-be-abandoned-after-proof-of-concept-by-end-of-2025), citing poor data quality, inadequate risk controls, escalating costs or unclear business value. Abandonment is not the failure. The failure is reaching it late, after the full budget has gone.

[HASAN: a pattern you have seen in how AI pilots are funded and reviewed, for example how often the stop decision comes only when the budget is spent]

## What does AI change about funding a pilot, and what does it not?

AI pilots differ from most IT projects in one respect that matters to funding: nobody knows at the start how well the model will perform on this organisation's data. A system integration can be scoped and estimated. A model cannot. Its accuracy on your cases, and whether people will act on its output, can only be learned by trying.

That uncertainty argues for paying for learning in small steps. It does not change the basic discipline of investment: an outcome worth reaching, a baseline to compare against, a fair alternative and a rule for stopping. A pilot that has none of these will not be rescued by a better funding structure.

## Find the value: what result would justify the next tranche?

Staged funding works only if each stage has a result that can be checked. Write the gates before the first payment, in the language of the business result rather than the technology.

| Stage | What the money buys | Gate to release the next tranche |
|---|---|---|
| 1. Data and baseline | Access to data, a measured baseline for the current process | The baseline is agreed and the data covers the cases that matter |
| 2. Historical test | The model run on past cases with known outcomes | Accuracy on those cases beats the current process by an agreed margin |
| 3. Live trial | A small group using the output in real work | The decision the model supports changes, and the business result moves |
| 4. Scale decision | Integration, training and support for wider use | The full cost per unit of result is below the agreed ceiling |

The first stage is the cheapest. It is also the easiest to skip when a deadline is close. Without a baseline, every later gate becomes a matter of opinion. I would rather lose a month confirming the baseline than spend a year arguing about whether the pilot worked.

**Decision for the sponsor:** what result, measured how, releases each tranche, and what is the most you will spend before the first real evidence arrives?

## Lead the change: who can stop the pilot without a committee?

A gate is only as strong as the person who can close it. In my judgement, the authority to stop should sit with the sponsor who owns the business result, not with the team building the system or the vendor supplying it. Builders have every reason to see promise in partial results, and that is not a criticism of them.

The research on escalation of commitment, starting with [Barry Staw's 1976 study](https://doi.org/10.1016/0030-5073(76)90005-2) in *Organizational Behavior and Human Performance*, suggested that people who made the original decision tend to commit more resources after bad news. Later attempts to replicate that finding have been mixed, so I treat it as a risk to design against rather than a law. The practical answer is the same either way: separate the decision to continue from the people whose credibility depends on continuing.

Make stopping ordinary. If the gate review is a scheduled meeting with a recorded decision, stopping is one of three normal outcomes, alongside continuing and narrowing. If stopping requires an escalation, it will rarely happen. The cost of unclear authority is set out in more detail in [what unclear ownership costs an AI investment](/2026-09-22-the-hidden-cost-of-deploying-ai-into-unclear-ownership/).

**Decision for the sponsor:** who holds the stop decision at each gate, and does that person own the result rather than the build?

## Prove the impact: what evidence closes each gate?

Each gate needs evidence that the next stage cannot reinterpret. The historical test should be run on cases the model has not seen, with the outcome known. The live trial should compare the group using the model with a comparable group that does not, over the same period, so that seasonality and volume do not take the credit.

Report against the gate, not against the plan. A pilot that is on schedule and on budget but has not moved the business result has not passed its gate. Equally, a pilot that is late but has moved the result may deserve the next tranche. The questions that decide whether a measure is worth keeping are covered in [which three questions decide whether a metric is worth keeping](/2026-11-12-if-a-metric-wont-change-your-next-move-cut-it-three-questions-that-make-numbers-intelligent/).

Write the stop rule in numbers: below this accuracy on historical cases, stop; if the live group's result is not better than the comparison group's by this margin, stop or narrow. Stopping on evidence is a result, not a failure, and it should be reported as one.

**Decision for the sponsor:** on the evidence at this gate, continue, narrow the scope, or stop?

## What does staged funding cost, and what is the simpler alternative?

Staged funding is not free. Each gate takes preparation and a review, and vendors may charge more for shorter commitments than for one large contract. Teams can also feel that the organisation does not trust them. These costs are real. In my judgement they are usually far smaller than the cost of a large pilot that runs to the end of its budget on weak evidence.

The simpler alternative is to approve the pilot in one sum with a single review at the end. That is reasonable when the total is small enough to lose without consequence, the data is already known to be good, and the result can be measured quickly. For anything larger, the comparison should also include not running the pilot at all, and fixing the process first, as argued in [whether you should fix the process before deploying an AI model](/2026-05-15-ai-wont-save-a-sloppy-process/).

## Questions to put to your team

1. What will the first tranche buy, and what result releases the second?
2. What is our baseline today, and who agreed it?
3. Who can stop this pilot, and do they own the business result?
4. What number, at which gate, would make us stop?
5. What would a process fix achieve for the same money?

## Frequently asked questions

### What is staged funding for an AI pilot?

Staged funding releases money in tranches rather than in one approval. Each tranche covers one stage of work and is released only when the previous stage has produced a result agreed before it started. The sponsor can stop, narrow or continue at every gate, and the committed sum at any moment stays small.

### How many funding stages should an AI pilot have?

Usually three or four: confirm the data and the baseline, test the model on historical cases, run it in live work with a small group, then decide on scale. Fewer stages hide too much risk in one payment. More stages create review overhead that can cost more than the risk it removes.

### Who should hold the authority to stop an AI pilot?

The person who owns the business result the pilot is meant to change, not the team building it. That sponsor should not need a committee to stop. Builders should report against the agreed gate, and the sponsor should decide, with the decision and its reason recorded for the next investment review.

## Sources

- Gartner, [Gartner Predicts 30% of Generative AI Projects Will Be Abandoned After Proof of Concept By End of 2025](https://www.gartner.com/en/newsroom/press-releases/2024-07-29-gartner-predicts-30-percent-of-generative-ai-projects-will-be-abandoned-after-proof-of-concept-by-end-of-2025), press release, 29 July 2024.
- Barry M. Staw, [Knee-deep in the big muddy: a study of escalating commitment to a chosen course of action](https://doi.org/10.1016/0030-5073(76)90005-2), *Organizational Behavior and Human Performance*, 16(1), 1976. Replication record: [FORRT replication atlas](https://forrt.org/flora-replication-atlas/doi/10.1016/0030-5073(76)90005-2/).

A pilot funded so that it can stop is more likely to be stopped for the right reasons, and more likely to be trusted when it continues. More on weighing such choices is in the [investment decisions](/topics/investment-decisions/) topic.
