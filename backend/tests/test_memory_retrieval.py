"""Regression tests for the BM25 memory-retrieval helpers.

Seeded by a TestForge Tier-2 run that flagged the memory/retrieval module as
untested, then written against the real functions in ``app.services.memory``.
Assertions are pinned to the current behavior of the live functions.

Covers the pure helpers only (no DB/async): ``_tokenize``, ``_bm25_score``
and ``_extract_preference_phrases``.
"""
import pytest

from app.services.memory import (
    _bm25_score,
    _extract_preference_phrases,
    _tokenize,
)

pytestmark = pytest.mark.unit


# --- _tokenize -------------------------------------------------------------

def test_tokenize_lowercases_and_drops_stopwords():
    assert _tokenize("The Quick Brown Fox") == ["quick", "brown", "fox"]


def test_tokenize_keeps_digits():
    assert _tokenize("I am testing 123") == ["am", "testing", "123"]


def test_tokenize_all_stopwords_is_empty():
    assert _tokenize("on the at to of") == []


def test_tokenize_empty_string():
    assert _tokenize("") == []


def test_tokenize_splits_on_punctuation():
    assert _tokenize("Hello, WORLD!") == ["hello", "world"]
    # An apostrophe is a non-[a-z0-9] char, so "agent's" splits into two tokens.
    assert _tokenize("agent's memory") == ["agent", "s", "memory"]


# --- _bm25_score -----------------------------------------------------------

def _avg(*docs):
    return sum(len(d) for d in docs) / len(docs)


def test_bm25_relevant_scores_higher_than_irrelevant():
    q = _tokenize("agent memory")
    relevant = _tokenize("agent memory agent memory recall")
    irrelevant = _tokenize("weather today sunny")
    avg = _avg(relevant, irrelevant)
    assert _bm25_score(q, relevant, avg) > _bm25_score(q, irrelevant, avg)


def test_bm25_irrelevant_doc_scores_zero():
    q = _tokenize("agent memory")
    irrelevant = _tokenize("weather today sunny")
    assert _bm25_score(q, irrelevant, _avg(irrelevant)) == 0.0


def test_bm25_empty_query_or_doc_is_zero():
    doc = _tokenize("agent memory recall")
    assert _bm25_score([], doc, _avg(doc)) == 0.0
    assert _bm25_score(_tokenize("agent"), [], 1.0) == 0.0


def test_bm25_score_magnitude_is_stable():
    q = _tokenize("agent memory")
    relevant = _tokenize("agent memory agent memory recall")
    irrelevant = _tokenize("weather today sunny")
    avg = _avg(relevant, irrelevant)
    assert _bm25_score(q, relevant, avg) == pytest.approx(2.6446, abs=1e-3)


# --- _extract_preference_phrases ------------------------------------------

def test_extract_preference_simple():
    assert _extract_preference_phrases(
        "I prefer dark mode and concise answers"
    ) == ["dark mode and concise answers"]


def test_extract_preference_multiple_patterns():
    # "I like ..." (pattern 0) is found before "Please always ..." (pattern 3).
    assert _extract_preference_phrases(
        "Please always use metric units. I like short replies."
    ) == ["short replies", "use metric units"]


def test_extract_preference_none_found():
    assert _extract_preference_phrases("no preferences here") == []
