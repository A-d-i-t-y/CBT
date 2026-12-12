"""Numbered-question parser with automatic pattern detection.

Several 'profiles' (Q1. / 1. / 1) / (1) / Q.1 / प्रश्न 1 / [1] ...) are tried
by the auto-detector and the best-scoring one wins, so a new paper layout
rarely needs any code change.
"""
import re

from ..markers import find_options, iter_markers
from ..textutils import strip_page_furniture
from .base import BaseQuestionParser, ParseResult, Question, register

PREFIX = r"(?:Q(?:ue(?:s(?:tion)?)?)?|प्रश्न|प्र|सवाल)"
SECTION_RE = re.compile(
    r"^\s*(?:section|part|भाग|खण्ड|खंड|विषय|subject)\b[\s:.\-–]*(.{0,60})$", re.I)
STOP_RE = re.compile(r"^\s*(?:answer\s*key|answers?\s*:?\s*$|उत्तर\s*(?:कुंजी|कुँजी|माला|तालिका)|solutions?\s*$)", re.I)
DIRECTION_RE = re.compile(r"^\s*(?:Directions?|निर्देश)\b\s*(?:\(\s*(?:Q\.?\s*)?(\d+)\s*(?:[-–]|to)\s*(\d+)\s*\))?", re.I)
TIGHT_DECIMAL = re.compile(r"^\s*\d{1,3}\s*[.)]\d")
LISTISH = re.compile(r"^\s*(?:\(?[ivxIVX]{1,4}[.)]|\(?[a-eA-E][.)]|\(?[1-9][.)]|[-•*])\s")

PROFILES = {
    "prefixed": (rf"^\s*{PREFIX}\s*[.\-:]?\s*(?:No\.?\s*)?[\(\[]?(\d{{1,3}})[\)\]]?\s*[.:)\-–]?\s*(.*)$", True),
    "dot":      (r"^\s*(\d{1,3})\s*\.\s*(.*)$", False),
    "close":    (r"^\s*(\d{1,3})\s*\)\s*(.*)$", False),
    "paren":    (r"^\s*\(\s*(\d{1,3})\s*\)\s*(.*)$", False),
    "bracket":  (r"^\s*\[\s*(\d{1,3})\s*\]\s*(.*)$", False),
    "dash":     (r"^\s*(\d{1,3})\s*[-–:]\s+(.*)$", False),
}

_DIGIT_OPT = re.compile(r"^\s*(?:\(\s*[1-5१-५]\s*\)|[1-5१-५]\s*[.)])")


def _join(lines):
    out = ""
    for ln in lines:
        ln = ln.strip()
        if not ln:
            continue
        if not out:
            out = ln
        elif LISTISH.match(ln):
            out += "\n" + ln
        else:
            out += " " + ln
    return out


class _Engine:
    def __init__(self, start_re, explicit):
        self.start_re = re.compile(start_re, re.I)
        self.explicit = explicit

    def run(self, text) -> ParseResult:
        lines = strip_page_furniture(text).split("\n")
        qs, cur, section, expected, warnings = [], None, "", 1, []
        passage = None  # {"lines": [...], "end": int|None}

        def close():
            nonlocal cur
            if cur is None:
                return
            body = _join(cur["lines"])
            found = find_options(body)
            q, opts = (found if found else (body, []))
            qs.append(Question(cur["n"], " ".join(q.split()), [" ".join(o.split()) for o in opts], cur["section"], cur.get("passage", "")))
            cur = None

        for ln in lines:
            if qs or cur:
                if STOP_RE.match(ln):
                    break
            dm = DIRECTION_RE.match(ln)
            if dm and len(ln) < 400 and not (self.explicit and self.start_re.match(ln)):
                close()
                passage = {"lines": [ln.strip()], "start": int(dm.group(1)) if dm.group(1) else None,
                           "end": int(dm.group(2)) if dm.group(2) else None}
                continue
            sm = SECTION_RE.match(ln)
            if sm and len(ln) < 70 and not self.start_re.match(ln):
                close()
                section = ln.strip()
                continue
            m = self.start_re.match(ln)
            if m:
                n = int(m.group(1))
                accept = False
                if self.explicit:
                    accept = True
                else:
                    opt_lines = sum(1 for mk in iter_markers("\n".join(cur["lines"][1:])) if mk.style.startswith("digit")) if cur else 0
                    in_range = expected <= n <= expected + 3
                    clash = cur is not None and 1 <= opt_lines < 4 and n == opt_lines + 1
                    if n == 1 and expected > 1 and qs and all(not q.options for q in qs) and not clash:
                        # an instruction list "1. 2. 3." came first - restart
                        qs.clear(); cur = None; expected = 1
                        in_range = True
                    accept = in_range and not clash
                    if accept and TIGHT_DECIMAL.match(ln) and n != expected:
                        accept = False  # looks like a decimal such as "2.5 km"
                if accept:
                    close()
                    ptxt = ""
                    if passage and (passage["start"] or 0) <= n and (passage["end"] is None or n <= passage["end"]):
                        ptxt = " ".join(passage["lines"])
                        if passage["end"] is None or n >= passage["end"]:
                            passage = None
                    cur = {"n": n, "lines": [m.group(2)], "section": section, "passage": ptxt}
                    expected = n + 1
                    continue
            if cur is not None:
                cur["lines"].append(ln)
            elif passage is not None:
                passage["lines"].append(ln.strip())
        close()

        nums = [q.number for q in qs]
        if nums and any(b <= a for a, b in zip(nums, nums[1:])):
            warnings.append("Question numbers repeat or restart (e.g. sections); renumbered sequentially.")
            for i, q in enumerate(qs, 1):
                q.number = i
        else:
            for a, b in zip(nums, nums[1:]):
                if b != a + 1:
                    warnings.append(f"Numbering gap between Q{a} and Q{b} - a question may be missing.")
        return ParseResult(qs, warnings)


def _make(name, label, regex, explicit):
    engine = _Engine(regex, explicit)
    cls = type(f"Numbered_{name}", (BaseQuestionParser,),
               {"name": name, "label": label, "parse": lambda self, text: engine.run(text)})
    register(cls)


_make("prefixed", "Q1. / Q.1 / Question 1 / प्रश्न 1", *PROFILES["prefixed"])
_make("dot", "1.  2.  3.", *PROFILES["dot"])
_make("close", "1)  2)  3)", *PROFILES["close"])
_make("paren", "(1)  (2)  (3)", *PROFILES["paren"])
_make("bracket", "[1]  [2]  [3]", *PROFILES["bracket"])
_make("dash", "1-  2:  3-", *PROFILES["dash"])
