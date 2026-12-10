"""Advisory word coverage from the MIT-licensed ATS Screener, run locally.

Python port of the exact branch of matchKeywords and its line-local n-gram matching adapter.
Source: https://github.com/sunnypatell/ats-screener/blob/f0b41569fa7f4a0b88d0a2ceba2dfd6823e09039/src/lib/engine/scorer/keyword-matcher.ts
Copyright (c) 2026 Sunny Patel. See ats_match.LICENSE.

The job supplies confirmed skill phrases, so they stay intact and retain their display spelling.
Unicode tokenization supports Vietnamese and technical names. A hit means the words occur
together on an eligible line. Absence of usable evidence leaves coverage unknown.
"""

from __future__ import annotations

import re
from typing import TypedDict
from unicodedata import normalize

METHOD = "ats-screener.exact.v1"
# Preserve C++, C#, .NET and Node.js. A slash, comma or other separator starts another word.
TOKEN = re.compile(r"\.?[^\W_]+(?:[.-][^\W_]+)*(?:\+\+|#)?")
MASK = re.compile(r"\[(?:NAME|EMAIL|PHONE|ID|LINK|ADDRESS|BIRTH DATE|PAY|EMPLOYER(?::[^\]]*)?)\]")


class AtsMatch(TypedDict):
    matched: list[str]
    missing: list[str]
    coverage_pct: int | None
    method: str


def _tokens(text: str) -> tuple[str, ...]:
    return tuple(TOKEN.findall(normalize("NFC", text).casefold()))


def match_profile(terms: list[str], evidence: list[str]) -> AtsMatch:
    """Compare confirmed job terms to already masked, allowed CV lines without returning CV text."""
    wanted = {}
    for term in terms:
        phrase = _tokens(term)
        if phrase:
            wanted.setdefault(phrase, term.strip())

    source_terms = set()
    has_evidence = False
    lengths = {len(phrase) for phrase in wanted}
    for line in evidence:
        # A masked span cannot supply a keyword or join two halves of a phrase.
        for segment in MASK.split(line):
            words = _tokens(segment)
            if words:
                has_evidence = True
            for length in lengths:
                for start in range(len(words) - length + 1):
                    phrase = words[start:start + length]
                    if phrase in wanted:
                        source_terms.add(phrase)

    if not wanted or not has_evidence:
        return {"matched": [], "missing": [], "coverage_pct": None, "method": METHOD}

    matched, missing = [], []
    for phrase, label in wanted.items():
        if phrase in source_terms:
            matched.append(label)
        else:
            missing.append(label)

    # Math.round for nonnegative integer ratios, as in upstream matchKeywords.
    coverage = (200 * len(matched) + len(wanted)) // (2 * len(wanted))
    return {"matched": matched, "missing": missing, "coverage_pct": coverage, "method": METHOD}
