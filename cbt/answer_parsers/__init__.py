import importlib
import pkgutil

from .base import BaseKeyParser, KeyResult, all_parsers, register  # noqa: F401

for _m in pkgutil.iter_modules(__path__):
    if _m.name != "base":
        importlib.import_module(f"{__name__}.{_m.name}")


import re

_HEAD = re.compile(r"^\s*(?:answer\s*key|answers?|solutions?|उत्तर\s*(?:कुंजी|कुँजी|माला|तालिका))\s*:?\s*$", re.I | re.M)


def answer_section(text: str) -> str:
    """If the PDF also contains the questions, keep only what follows the LAST
    'Answer Key' / 'Solutions' heading so question text can't pollute the key."""
    last = None
    for m in _HEAD.finditer(text):
        last = m
    if last and len(text) - last.end() > 20:
        return text[last.end():]
    return text


def parse_answers(text: str, parser: str = None, total: int = 0):
    text = answer_section(text)
    parsers = all_parsers()
    results = {}
    for name, p in parsers.items():
        try:
            results[name] = p.parse(text)
            if total:  # ignore stray numbers beyond the paper's length
                results[name].answers = {k: v for k, v in results[name].answers.items() if int(k) <= total}
        except Exception as e:
            results[name] = KeyResult({}, [f"Parser '{name}' failed: {e}"])
    cands = sorted(
        ({"name": n, "label": parsers[n].label, "count": len(r.answers), "score": round(r.score, 2)}
         for n, r in results.items()), key=lambda c: -c["score"])
    chosen = parser if parser in results else cands[0]["name"]
    res = results[chosen]
    if not res.answers:
        res.warnings.append("No answers were detected. Try another format, force OCR, or edit the raw text and re-parse.")
    return res, chosen, cands
