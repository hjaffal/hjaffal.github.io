---
layout: post
title: "What Would It Cost to Change Your AI Provider Later?"
subtitle: "Leaders compare AI providers on quality and price at signing. The better question is what it would cost to leave, and for which uses that freedom is worth paying for in advance."
share-title: "What Would It Cost to Change Your AI Provider Later?"
share-description: "Before you approve an AI contract, estimate what leaving would cost. How to price the option to change AI provider, and when dependence is acceptable."
excerpt: "AI providers are compared on quality and price on the day of signing. The cost of leaving deserves the same scrutiny, because it decides how much bargaining power remains at renewal."
tldr: "Usually far more than the contract suggests, because the main cost is repeating the work around the model: tests, instructions, integrations and training. Estimate that cost before you sign, for each use case, and compare it with the price of staying free to move. Pay for that freedom where a price rise, an outage or a withdrawn model would stop important work, and accept dependence elsewhere."
reading_topics:
  - "investment"
keywords:
  - "AI vendor lock-in"
  - "cost of switching AI provider"
  - "change AI provider"
  - "AI provider dependency"
  - "AI contract exit plan"
faq:
  - q: "What is AI vendor lock-in?"
    a: "AI vendor lock-in is the point at which leaving an AI provider costs more than staying, even when a better or cheaper option exists. The cost comes from rewritten instructions, rebuilt integrations, repeated testing, staff retraining and contract terms. It builds up gradually with use, so it is rarely visible on the day the contract is signed."
  - q: "Does the EU Data Act make it free to change AI provider?"
    a: "No. From 12 January 2027 the Data Act removes switching charges, including data egress charges, for the data processing services it covers. It does not pay for retesting, rebuilding integrations or retraining staff, and early termination terms may still apply. Whether a particular AI contract is covered is a question for your legal team."
  - q: "Is it better to use several AI providers or one?"
    a: "One provider is usually cheaper to run and easier to control, and it suits low-stakes uses. A second is worth paying for where an outage, a price rise or a withdrawn model would stop an important process. The test is whether the second provider has been proven on your own cases, not whether a contract exists."
author: Hasan Jaffal
last-updated: 2026-12-23
---

## Why is "which AI provider is best?" only half of the investment question?

An AI investment paper normally compares providers on quality, security and price. Those comparisons are fair. They also describe a single day, the day of signing, while the larger question concerns every day after it. What would it cost to leave, and who will hold the bargaining power when the contract comes up for renewal?

[HASAN 1: a pattern you have seen in how AI business cases treat the cost of leaving a provider, for example an exit plan that was never priced]

Supervisors have started to ask about this. The European Banking Authority (EBA) reported in December 2026 that [more than 72% of the 86 financial institutions it surveyed use models from the same developer](https://www.eba.europa.eu/sites/default/files/2026-12/32cc4974-3358-4712-b2ff-2b6b46565e48/EBA%20innovation%20trends%20factsheet.pdf). The European Central Bank (ECB) estimated in November 2026 that [Amazon Web Services, Microsoft, Google and OpenAI together held 90% of generative AI services in the EU in 2025](https://www.ecb.europa.eu/press/financial-stability-publications/fsr/special/html/ecb.fsrart202611_01~dd6e15a84a.en.html), and warned that such concentration could raise switching costs. Banks are the best documented case, but I see no reason to think the arithmetic differs for a retailer, an insurer or a ministry.

## What does AI change about depending on a supplier, and what does it not?

Dependence on a supplier is an old problem, and AI adds an unusual form of it. With most business software, the difficulty lies in moving the data. With a language model, the data may be the easy part. Two models given the same instruction can answer differently, so a change of model means proving again that the work is still done correctly.

The product can also change while you stay where you are. Providers update models, retire old versions and revise prices on their own timetable, which means a company may face much of the cost of a move, including a full round of testing, without ever having decided to make one.

AI does not change the purpose of the investment. Being tied to a provider that delivers a measured result at a fair price can be a sound choice. The mistake, in my judgement, is to make that choice without knowing its size.

## Find the value: which AI uses are worth keeping portable?

The switching cost of an AI use case is everything you would spend to reach the same measured result with another provider. I would estimate it under five headings:

- **Proof:** repeating the tests that show the output is good enough.
- **Instructions:** rewriting the prompts, rules and examples tuned to one model.
- **Connections:** rebuilding the links to your own systems and data.
- **People:** retraining staff and running both services during the change.
- **Contract:** notice periods, minimum commitments and termination terms.

Next to that estimate, put what dependence could cost: a price rise you cannot refuse, an outage, or a model withdrawn at a bad moment. The gap between the two figures shows how much it is worth paying to stay free to move.

The answer will differ by use. As an illustration, take an insurer with two AI uses. One summarises internal meetings, and if it stopped tomorrow, staff would write their own notes. The other reads incoming claims, decides which handler should see each one and passes on the documents, so a failure would delay customers within hours. Portability is worth little in the first case. In the second it may be worth a good deal.

**Decision for the sponsor:** for which uses would losing the provider stop important work, and what would it cost to move each of them?

## Lead the change: who owns the decision to stay or leave?

An exit plan is easily left to procurement or technology, as a clause or a document. Neither function can say how good an answer has to be for a claim, a credit file or a customer letter. The owner of the business result can. In my view that person should therefore own the decision to stay or leave, with procurement supplying the contract terms, technology supplying the estimate, and both of them present when the renewal is discussed. The wider price of leaving such decisions unassigned is covered in [what unclear ownership costs an AI investment](/2026-09-22-the-hidden-cost-of-deploying-ai-into-unclear-ownership/).

The asset to protect is the reference set: a collection of your own real cases with the right answers agreed by the people who do the work. It lets you judge any model against your standard, not the provider's. If the reference set, the instructions and the record of corrections belong to you and are stored outside the provider's product, a move becomes a project. If they do not, it becomes a fresh start.

Contracts deserve the same attention before signing, while you still have a choice. Ask for notice of model retirements, a cap on price rises at renewal, and the right to export everything your staff have created.

**Decision for the sponsor:** who can decide to leave, and does the organisation own what it would need to take with it?

## Prove the impact: how do you know you could really move?

An exit plan is a claim until somebody tests it. The most useful evidence is a rehearsal, in which you run the reference set through a second provider, record how many cases still meet the standard your own experts agreed, and count the working days it took to get there. The result is a measured switching cost in place of an opinion.

Expect the opinion to be optimistic or vague. In an [IBM study of 1,000 senior executives, fielded from February to April 2026](https://newsroom.ibm.com/2026-06-17-ibm-study-limited-control-and-rising-dependencies-leave-enterprises-exposed-in-the-age-of-ai), 71% said that switching their primary AI vendor or model would be difficult. Among [UAE executives in the same 2026 study](https://mea.newsroom.ibm.com/IBV-IBM-Study-UAE), 80% said that moving core AI systems to another vendor would take at least six months. IBM sells services in this field, so I read these figures as a signal of concern and not as a neutral measurement.

Repeat the rehearsal before each renewal and after any major model change. Two numbers are enough for the sponsor: the share of cases that pass with the alternative, and the time a move would take. If the second keeps growing, dependence is deepening whether or not anyone has approved it.

**Decision for the sponsor:** given the last rehearsal, do we renew, renegotiate, or start to move?

## What does portability cost, and what is the simpler alternative?

Keeping the option to move has a price. Someone must maintain the reference set, the connections need a layer that is not tied to one product, and a second provider brings its own security review and contract. You may also give up features that work only inside one provider's service. For a small use case, all this can cost more than the risk it removes.

The simpler alternative is to accept one provider, on a short contract, and review it at each renewal. For low-stakes uses I would choose that without hesitation. Spending in stages limits the exposure too, as described in [how to fund an AI pilot so you can stop it in time](/2026-12-09-how-should-you-fund-an-ai-pilot-so-you-can-stop-it/).

Regulation will help with one part of the bill. Under the EU Data Act, [providers of data processing services can no longer charge for switching or data egress from 12 January 2027](https://digital-strategy.ec.europa.eu/en/factpages/data-act-explained). Ask your legal team whether your AI contracts are covered, since changes to the Act are under discussion. Even where they are, the rule removes a fee. The testing and retraining remain yours.

## Questions to put to your team

1. If our main AI provider doubled its price at renewal, what would we do, and by when?
2. Which of our AI uses would stop important work if the provider failed for a week?
3. Do we own the test cases, instructions and corrections our people have created?
4. When did we last run our own cases through a second provider, and what share passed?

## Frequently asked questions

### What is AI vendor lock-in?

AI vendor lock-in is the point at which leaving an AI provider costs more than staying, even when a better or cheaper option exists. The cost comes from rewritten instructions, rebuilt integrations, repeated testing, staff retraining and contract terms. It builds up gradually with use, so it is rarely visible on the day the contract is signed.

### Does the EU Data Act make it free to change AI provider?

No. From 12 January 2027 the Data Act removes switching charges, including data egress charges, for the data processing services it covers. It does not pay for retesting, rebuilding integrations or retraining staff, and early termination terms may still apply. Whether a particular AI contract is covered is a question for your legal team.

### Is it better to use several AI providers or one?

One provider is usually cheaper to run and easier to control, and it suits low-stakes uses. A second is worth paying for where an outage, a price rise or a withdrawn model would stop an important process. The test is whether the second provider has been proven on your own cases, not whether a contract exists.

## Sources

- European Banking Authority, [Innovation Trends Factsheet 2026](https://www.eba.europa.eu/sites/default/files/2026-12/32cc4974-3358-4712-b2ff-2b6b46565e48/EBA%20innovation%20trends%20factsheet.pdf), 3 December 2026. The provider figures come from an EBA survey of 86 financial institutions, which the EBA describes as indicative.
- European Central Bank, [Financial stability implications of AI adoption in the financial industry and the real economy](https://www.ecb.europa.eu/press/financial-stability-publications/fsr/special/html/ecb.fsrart202611_01~dd6e15a84a.en.html), Financial Stability Review, 18 November 2026. The market shares are estimates for 2025.
- IBM Institute for Business Value, [global findings on control and dependence in enterprise AI](https://newsroom.ibm.com/2026-06-17-ibm-study-limited-control-and-rising-dependencies-leave-enterprises-exposed-in-the-age-of-ai), 17 June 2026, and [UAE findings](https://mea.newsroom.ibm.com/IBV-IBM-Study-UAE), 14 July 2026.
- European Commission, [Data Act explained](https://digital-strategy.ec.europa.eu/en/factpages/data-act-explained), updated 27 November 2026.

The right time to price an exit is while nobody wants one. More on weighing such choices is in the [investment decisions](/topics/investment-decisions/) topic.
