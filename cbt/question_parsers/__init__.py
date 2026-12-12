"""Question parser registry + automatic format detection.

New formats: add a module here with a @register-ed BaseQuestionParser.
"""
import importlib
import pkgutil

from .base import BaseQuestionParser, ParseResult, Question, all_parsers, register  # noqa: F401

for _m in pkgutil.iter_modules(__path__):
    if _m.name != "base":
        importlib.import_module(f"{__name__}.{_m.name}")


def parse_questions(text: str, parser: str = None):
    """Parse with a named parser, or auto-detect the best one.
    Returns (ParseResult, chosen_name, candidates[list of dict])."""
    parsers = all_parsers()
    results = {}
    for name, p in parsers.items():
        try:
            results[name] = p.parse(text)
        except Exception as e:  # a broken plug-in must never break the app
            results[name] = ParseResult([], [f"Parser '{name}' failed: {e}"])
    cands = sorted(
        ({"name": n, "label": parsers[n].label, "questions": len(r.questions), "valid": r.valid, "score": round(r.score, 2)}
         for n, r in results.items()),
        key=lambda c: -c["score"])
    chosen = parser if parser in results else None
    if chosen is None:
        main = [c for c in cands if not parsers[c["name"]].fallback]
        fb = [c for c in cands if parsers[c["name"]].fallback]
        # prefer real numbered parsers; use a fallback only if they clearly fail
        if main and (not fb or main[0]["valid"] >= 0.5 * fb[0]["valid"] and main[0]["valid"] > 0):
            chosen = main[0]["name"]
        else:
            chosen = cands[0]["name"]
    res = results[chosen]
    if not res.questions:
        res.warnings.append("No questions were detected. Try another format, force OCR, or edit the raw text and re-parse.")
    return res, chosen, cands
