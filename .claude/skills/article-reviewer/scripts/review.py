#!/usr/bin/env python3
"""Measurable checks for a hasanjaffal.com article.

Usage: python3 .claude/skills/article-reviewer/scripts/review.py <article.md> [--json]

Prints every mechanical finding and the deductions it carries under the two
rubrics in SKILL.md (compliance, human-likeness). Same input, same output.
Judgement checks (receipts quality, unconfirmed pattern statements, executive
framing) are scored by the reviewer on top of this, using the fixed deductions
in SKILL.md.
"""
import json
import re
import statistics
import sys

try:
    import yaml
except ImportError:  # minimal fallback so the script runs without PyYAML
    yaml = None

BANNED = [
    "revolutionary", "game-changing", "game changer", "unlock", "unleash", "harness",
    "leverage", "leveraging", "leveraged", "journey", "transformative", "cutting-edge",
    "seamless", "robust", "supercharge", "landscape", "dive in", "let's dive",
    "fast-paced", "it's important to note", "it is important to note",
    "here's the thing", "pick your side", "strong teams vs", "strong teams versus",
]
JARGON = ["gold set", "adjudication", "taxonomy", "PII", "SKU"]
US_SPELLING = [
    "organization", "organizations", "organizational", "program", "programs", "color", "behavior",
    "optimize", "optimized", "optimizing", "analyze", "analyzed", "analyzing", "prioritize",
    "prioritized", "recognize", "recognized", "center", "favor", "labor", "modeling", "labeled",
    "utilize", "realize", "realized", "minimize", "maximize", "standardize", "categorize",
]
# Stock phrases that over-index in machine-generated prose. Heuristic, not proof.
AI_STOCK = [
    "delve", "tapestry", "in today's", "in an era", "ever-evolving", "ever-changing",
    "navigate the complexities", "navigating the complexities", "it's worth noting",
    "it is worth noting", "crucial", "pivotal", "realm", "moreover", "furthermore",
    "additionally,", "in conclusion", "ultimately,", "foster", "holistic", "multifaceted",
    "nuanced", "paramount", "testament to", "plays a vital role", "plays a key role",
    "a key role", "in the world of", "when it comes to", "whether you're", "embark",
    "elevate", "empower", "streamline", "synergy", "myriad", "plethora", "underscore",
    "underscores", "showcase", "intricate", "notably,", "importantly,", "overall,",
    "at the end of the day", "the bottom line",
]
HEDGES = [
    "may potentially", "could potentially", "can potentially", "might potentially",
    "can help to", "may help to", "it could be argued", "to some extent", "in many ways",
    "generally speaking", "arguably",
]
NOT_X_Y = re.compile(r"\b(?:it'?s|is|was|are) not (?:just |only |simply |merely )?[^.;:]{1,60}?[,;:] (?:it'?s|but)\b", re.I)
NOT_JUST = re.compile(r"\bnot (?:just|only|merely) [^.]{1,60}? but (?:also )?", re.I)
WORD = re.compile(r"[A-Za-z0-9][A-Za-z0-9'’\-]*")
NUMBER = re.compile(r"(?<![\w/])(?:[$€£]\s?)?\d[\d,.]*\s?(?:%|percent|bn|billion|million|m\b|k\b)?")
YEAR = re.compile(r"\b(19|20)\d{2}\b")


def split_front_matter(text):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.S)
    if not m:
        return {}, text
    raw, body = m.group(1), m.group(2)
    if yaml:
        try:
            return (yaml.safe_load(raw) or {}), body
        except Exception:
            pass
    fm = {}
    for line in raw.splitlines():
        mm = re.match(r"^([\w-]+):\s*(.*)$", line)
        if mm:
            fm[mm.group(1)] = mm.group(2).strip().strip('"\'')
    fm["faq"] = [None] * len(re.findall(r"^\s*-\s*q:", raw, re.M))
    return fm, body


def words(s):
    return WORD.findall(s)


def strip_md(s):
    s = re.sub(r"`[^`]*`", " ", s)
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", s)
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[*_>#]", " ", s)
    return s


def prose_paragraphs(body):
    paras = []
    for block in re.split(r"\n\s*\n", body):
        b = block.strip()
        if not b or b.startswith("#") or re.match(r"^(\d+\.|[-*])\s", b) or b.startswith("|") or b.startswith("<"):
            continue
        paras.append(strip_md(b))
    return paras


def sentences(paras):
    out = []
    for p in paras:
        for s in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"“(])", p.replace("\n", " ")):
            n = len(words(s))
            if n >= 2:
                out.append((s.strip(), n))
    return out


def section_map(body):
    secs, cur = [], None
    for line in body.splitlines():
        if line.startswith("## "):
            cur = {"h": line[3:].strip(), "lines": []}
            secs.append(cur)
        elif cur is not None:
            cur["lines"].append(line)
    return secs


def count_terms(text, terms, word_boundary=True):
    low = text.lower()
    hits = {}
    for t in terms:
        pat = (r"\b" + re.escape(t.lower()) + (r"\b" if t[-1].isalnum() else "")) if word_boundary else re.escape(t.lower())
        n = len(re.findall(pat, low))
        if n:
            hits[t] = n
    return hits


def cap(x, c):
    return round(min(x, c), 2)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    text = open(path, encoding="utf-8").read()
    fm, body = split_front_matter(text)
    # The article body ends at the text, not at Sources: include it all for counts.
    plain = strip_md(body)
    wc = len(words(plain))
    secs = section_map(body)
    heads = [s["h"] for s in secs]
    paras = prose_paragraphs(body)
    sents = sentences(paras)
    C, H = [], []  # (check, finding, deduction)

    # ---------------- Compliance: structure ----------------
    title = str(fm.get("title", ""))
    if not title:
        C.append(("title", "missing", 0.5))
    else:
        if len(title) > 70:
            C.append(("title", f"{len(title)} characters (limit 70)", 0.25))
        if not title.rstrip().endswith("?"):
            C.append(("title", "not phrased as the executive question", 0.25))
    tldr = str(fm.get("tldr", "") or "")
    tw = len(words(tldr))
    if not tldr:
        C.append(("short answer", "no tldr", 1.0))
    elif not 50 <= tw <= 70:
        C.append(("short answer", f"tldr is {tw} words (50 to 70)", 0.5))
    nh = len(heads)
    if nh != 9:
        C.append(("sections", f"{nh} ## sections (9)", 0.5))
    if not 1200 <= wc <= 1800:
        off = 1200 - wc if wc < 1200 else wc - 1800
        C.append(("length", f"{wc} words (1,200 to 1,800)", 1.0 if off > 300 else 0.5))
    stages = {"find": "Find the value", "lead": "Lead the change", "prove": "Prove the impact"}
    for k, label in stages.items():
        sec = next((s for s in secs if s["h"].lower().startswith(label.lower())), None)
        if not sec:
            C.append(("find/lead/prove", f"no '{label}: …?' section", 1.0))
            continue
        if "?" not in sec["h"]:
            C.append(("find/lead/prove", f"'{sec['h']}' heading is not a question", 0.25))
        txt = "\n".join(sec["lines"])
        if not re.search(r"\*\*Decision for (the sponsor|you)", txt):
            C.append(("find/lead/prove", f"'{label}' has no Decision for the sponsor", 0.5))
    if not any(re.search(r"cost|alternative", h, re.I) for h in heads):
        C.append(("costs", "no costs and alternative section", 0.5))
    q = next((s for s in secs if re.match(r"questions to (put to your team|ask yourself)", s["h"], re.I)), None)
    if not q:
        C.append(("team questions", "no 'Questions to put to your team' section", 0.5))
    else:
        nq = len([l for l in q["lines"] if re.match(r"^\d+\.\s", l)])
        if not 3 <= nq <= 5:
            C.append(("team questions", f"{nq} numbered questions (3 to 5)", 0.25))
    faq_fm = fm.get("faq") or []
    faq_sec = next((s for s in secs if s["h"].lower().startswith("frequently asked")), None)
    faq_body = len([l for l in (faq_sec["lines"] if faq_sec else []) if l.startswith("### ")])
    if not 3 <= len(faq_fm) <= 4:
        C.append(("faq", f"{len(faq_fm)} faq entries in front matter (3 to 4)", 0.5))
    if not faq_sec:
        C.append(("faq", "no FAQ section in the body", 0.5))
    elif faq_body != len(faq_fm):
        C.append(("faq", f"body has {faq_body} questions, front matter {len(faq_fm)}", 0.25))
    if not any(h.lower().startswith("sources") for h in heads):
        C.append(("sources", "no Sources section", 0.5))

    # ---------------- Compliance: front matter ----------------
    sd = str(fm.get("share-description", "") or "")
    if not 140 <= len(sd) <= 155:
        C.append(("meta description", f"share-description {len(sd)} characters (140 to 155)", 0.25))
    if str(fm.get("author", "")) != "Hasan Jaffal":
        C.append(("author", f"author is '{fm.get('author', '')}' (Hasan Jaffal)", 0.25))
    if not fm.get("reading_topics"):
        slug = re.sub(r"\.md$", "", path.rsplit("/", 1)[-1])
        try:
            ov = (yaml.safe_load(open("_data/writing.yml")) or {}).get("overrides", {}) if yaml else {}
        except OSError:
            ov = {}
        if slug in ov:
            fm["reading_topics"] = ov[slug]
    for k in ("subtitle", "excerpt", "keywords", "last-updated", "reading_topics"):
        if not fm.get(k):
            C.append(("front matter", f"missing {k}", 0.25))
    internal = set(re.findall(r"\]\((/[^)\s#]*)", body))
    if not 2 <= len(internal) <= 4:
        C.append(("internal links", f"{len(internal)} distinct internal links (2 to 4)", 0.5 if len(internal) < 2 else 0.25))

    # ---------------- Compliance: language ----------------
    b = count_terms(plain, BANNED)
    if b:
        C.append(("banned words", ", ".join(f"{k} x{v}" for k, v in b.items()), cap(0.25 * sum(b.values()), 1.0)))
    prose = " ".join(paras)
    dashes = len(re.findall(r"\s[—–-]\s|—", prose))
    if dashes:
        C.append(("dashes", f"{dashes} dashes used as punctuation", cap(0.25 * dashes, 1.0)))
    # lowercase only: capitalised forms are usually proper nouns (Bureau of Labor Statistics)
    us = {t: n for t in US_SPELLING if (n := len(re.findall(r"\b" + t + r"\b", plain)))}
    if us:
        C.append(("British English", ", ".join(f"{k} x{v}" for k, v in us.items()), cap(0.25 * sum(us.values()), 1.0)))
    jg = count_terms(plain, JARGON)
    if jg:
        C.append(("jargon", "check each is explained: " + ", ".join(jg), 0.0))
    sell = re.findall(r"work with me|hire me|book a call|my services|contact me to|let me help", plain, re.I)
    if sell:
        C.append(("no selling", f"{len(sell)} selling phrase(s)", 1.0))
    weak = [s["h"] for s in secs if s["lines"] and re.match(r"^\s*(This|It|These|As mentioned|That)\b", next((l for l in s["lines"] if l.strip()), ""))]
    if weak:
        C.append(("stand-alone sections", f"{len(weak)} section(s) open with This/It/That", cap(0.25 * len(weak), 0.5)))
    nx = len(NOT_X_Y.findall(plain)) + len(NOT_JUST.findall(plain))
    if nx > 1:
        C.append(("'not X, it's Y'", f"{nx} uses (max 1)", cap(0.25 * (nx - 1), 0.5)))
    one_word = [s for s, n in sents if n <= 2]
    if one_word:
        C.append(("fragments", f"{len(one_word)} one- or two-word sentences: " + " | ".join(one_word), cap(0.25 * len(one_word), 0.5)))

    # ---------------- Human-likeness (stylistic heuristic) ----------------
    lens = [n for _, n in sents]
    if len(lens) >= 10:
        mean = statistics.mean(lens)
        cv = statistics.pstdev(lens) / mean
        if cv < 0.35:
            H.append(("sentence rhythm", f"length variation {cv:.2f} (uniform; human prose is usually >= 0.45)", 2.0))
        elif cv < 0.45:
            H.append(("sentence rhythm", f"length variation {cv:.2f} (somewhat uniform)", 1.0))
        H.append(("info", f"{len(lens)} sentences, mean {mean:.1f} words, variation {cv:.2f}", 0.0))
    plen = [len(words(p)) for p in paras if len(words(p)) >= 8]
    if len(plen) >= 8:
        pcv = statistics.pstdev(plen) / statistics.mean(plen)
        if pcv < 0.30:
            H.append(("paragraph rhythm", f"paragraph length variation {pcv:.2f} (very even)", 1.0))
    st = count_terms(plain, AI_STOCK)
    if st:
        H.append(("stock phrases", ", ".join(f"{k} x{v}" for k, v in st.items()), cap(0.5 * len(st), 3.0)))
    hd = count_terms(plain, HEDGES)
    if sum(hd.values()) > 2:
        H.append(("hedge stacking", ", ".join(f"{k} x{v}" for k, v in hd.items()), 0.5))
    if nx > 1:
        H.append(("formula contrasts", f"{nx} 'not X, it's Y' constructions", cap(0.5 * (nx - 1), 1.0)))
    triads = len(re.findall(r"\b\w+(?: \w+)?, \w+(?: \w+)?,? and \w+", " ".join(paras)))
    per_k = triads / max(wc, 1) * 1000
    if per_k > 8:
        H.append(("lists of three", f"{triads} triads, {per_k:.1f} per 1,000 words (reflex triads)", 1.0))
    elif per_k > 5:
        H.append(("lists of three", f"{triads} triads, {per_k:.1f} per 1,000 words", 0.5))
    em = len(re.findall(r"—", body))
    if em:
        H.append(("em dashes", f"{em} em dashes", 1.0 if em > 5 else 0.5))
    # The template requires the team questions and Sources as lists: leave them out.
    lines = [l for sec in secs if not re.match(r"(questions to|sources)", sec["h"], re.I)
             for l in sec["lines"] if l.strip() and not l.startswith("#")]
    listy = [l for l in lines if re.match(r"^\s*(\d+\.|[-*])\s", l)]
    if lines and len(listy) / len(lines) > 0.30:
        H.append(("list overuse", f"{len(listy)} of {len(lines)} body lines are list items", 1.0))
    boldlead = len(re.findall(r"^\s*(?:[-*]|\d+\.)\s+\*\*[^*]+:\*\*", body, re.M))
    if boldlead > 6:
        H.append(("bold-label bullets", f"{boldlead} bullets start with a bold label", 0.5))
    first_person = len(re.findall(r"\b(I|I'd|I've|I'm|my|me)\b", " ".join(paras)))
    if first_person == 0:
        H.append(("authorial presence", "no first-person judgement anywhere", 1.0))
    specifics = len(YEAR.findall(plain)) + len(re.findall(r"\b[A-Z][a-z]+(?: [A-Z][a-z]+)+\b", " ".join(paras)))
    if specifics < 5:
        H.append(("specificity", f"{specifics} dated or named specifics (few)", 1.0))

    # ---------------- Receipts: numbers without a year nearby ----------------
    unsourced = []
    for s, _ in sents:
        nums = [n for n in NUMBER.findall(s) if not YEAR.fullmatch(n.strip()) and re.search(r"\d", n)]
        nums = [n for n in nums if not re.fullmatch(r"\d", n.strip())]  # skip single digits like '3 questions'
        if nums and not YEAR.search(s):
            unsourced.append(s[:120])
    C.append(("receipts (check)", f"{len(unsourced)} sentence(s) with a figure and no year in the same sentence; reviewer confirms each", 0.0))

    comp = max(0.0, round(10 - sum(d for _, _, d in C), 1))
    hum = max(0.0, round(10 - sum(d for _, _, d in H), 1))
    out = {
        "file": path, "words": wc, "sections": nh,
        "compliance_mechanical": comp, "human_mechanical": hum,
        "compliance_findings": C, "human_findings": H, "figures_without_year": unsourced,
    }
    if "--json" in sys.argv:
        print(json.dumps(out, indent=2, ensure_ascii=False))
        return
    print(f"{path}\n{wc} words, {nh} sections\n")
    print(f"Compliance (mechanical part): {comp}/10")
    for c, f, d in C:
        print(f"  -{d:<4} {c}: {f}")
    print(f"\nHuman-likeness (mechanical part): {hum}/10")
    for c, f, d in H:
        print(f"  -{d:<4} {c}: {f}")
    if unsourced:
        print("\nFigures without a year in the same sentence:")
        for s in unsourced:
            print("  - " + s)


if __name__ == "__main__":
    main()
