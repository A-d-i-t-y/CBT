"""Option-marker detection.

Recognises  A)  (A)  A.  [A]  a)  (a)  1)  (1)  1.  ①  ❶  क)  (क)  ...
and finds the chain of markers (A,B,C,D / 1,2,3,4 / क,ख,ग,घ) that forms the
options of a question - also when all options are written on one line.
"""
import re
from collections import defaultdict
from dataclasses import dataclass

LABELS = "ABCDE"

_VAL = "A-Ea-e1-5१-५कखगघङ"
MARK_RE = re.compile(
    rf"""(?:(?<=\s)|^)(?:
        (?P<paren>\(\s*(?P<pv>[{_VAL}])\s*\))
      | (?P<br>\[\s*(?P<bv>[{_VAL}])\s*\])
      | (?P<close>(?P<cv>[{_VAL}])\s*\))
      | (?P<dot>(?P<dv>[{_VAL}])\s*[.:](?=\s))
      | (?P<circ>[①②③④⑤❶❷❸❹❺⓵⓶⓷⓸])
    )""",
    re.X | re.M,
)

_CIRC = {c: i for i, c in enumerate("①②③④⑤")}
_CIRC.update({c: i for i, c in enumerate("❶❷❸❹❺")})
_CIRC.update({c: i for i, c in enumerate("⓵⓶⓷⓸")})
_HI = {c: i for i, c in enumerate("कखगघङ")}


def value_index(ch: str):
    """Map a marker character to (kind, 0-based index)."""
    if ch in _HI:
        return "hindi", _HI[ch]
    if ch in _CIRC:
        return "circled", _CIRC[ch]
    if ch.isdigit():
        v = int(ch)
        return ("digit", v - 1) if 1 <= v <= 5 else (None, -1)
    if ch in "ABCDE":
        return "upper", "ABCDE".index(ch)
    if ch in "abcde":
        return "lower", "abcde".index(ch)
    return None, -1


@dataclass
class Marker:
    start: int
    end: int
    style: str
    idx: int


def iter_markers(text: str):
    for m in MARK_RE.finditer(text):
        form = m.lastgroup if m.lastgroup in ("paren", "br", "close", "dot", "circ") else None
        for g in ("paren", "br", "close", "dot", "circ"):
            if m.group(g):
                form = g
        ch = (m.group("pv") or m.group("bv") or m.group("cv") or m.group("dv") or m.group("circ"))
        kind, idx = value_index(ch)
        if kind is None:
            continue
        yield Marker(m.start(), m.end(), f"{kind}:{form}", idx)


def find_options(text: str, min_opts: int = 2):
    """Return (question_text, [options]) or None if no option chain found."""
    markers = list(iter_markers(text))
    by_style = defaultdict(list)
    for mk in markers:
        by_style[mk.style].append(mk)
    best = None
    for lst in by_style.values():
        chains, cur = [], []
        for mk in lst:
            if cur and mk.idx == cur[-1].idx + 1:
                cur.append(mk)
            elif mk.idx == 0:
                if cur:
                    chains.append(cur)
                cur = [mk]
        if cur:
            chains.append(cur)
        for ch in chains:
            if len(ch) >= min_opts and (best is None or ch[0].start >= best[0].start):
                best = ch
    if not best:
        return None
    q = text[: best[0].start]
    opts = []
    for i, mk in enumerate(best):
        end = best[i + 1].start if i + 1 < len(best) else len(text)
        opts.append(text[mk.end:end])
    return q, opts
