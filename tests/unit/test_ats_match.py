from unicodedata import normalize

from app.ai.ats_match import METHOD, match_profile


def test_exact_coverage_deduplicates_job_terms_and_preserves_order():
    # Equivalent to upstream exact matching for plain terms, including its half-up rounding.
    terms = ["Python", "SQL", "AWS", "Agile", "Java", "Linux", "Ruby", "Swift", "python"]
    hit = match_profile(terms, ["Python, Python", "JavaScript and MySQL"])
    assert hit == {"method": METHOD, "matched": ["Python"], "missing": terms[1:8], "coverage_pct": 13}


def test_vietnamese_compounds_technical_names_and_word_boundaries():
    terms = ["Quản trị", "C++", "C#", ".NET", "Node.js", "SQL", "Java"]
    result = match_profile(terms, [normalize("NFD", "QUẢN TRỊ rủi ro"), "C++/C# · .NET, Node.js", "MySQL JavaScript"])
    assert result["matched"] == terms[:5]
    assert result["missing"] == ["SQL", "Java"]
    assert result["coverage_pct"] == 71


def test_separate_evidence_lines_and_masks_do_not_manufacture_a_phrase():
    result = match_profile(["Credit risk", "Email"], ["Credit", "Risk", "credit [NAME] risk", "[EMAIL]"])
    assert result["matched"] == []
    assert result["coverage_pct"] == 0


def test_no_evidence_or_requirements_gives_unknown_without_candidate_text():
    for terms, lines in [([], ["private"]), (["SQL"], []), (["SQL"], ["  ", "[EMAIL]"])]:
        assert match_profile(terms, lines) == {"matched": [], "missing": [], "coverage_pct": None, "method": METHOD}
