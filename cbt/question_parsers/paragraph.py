"""Fallback for papers with NO question numbers: every option chain
(A-D / 1-4 / क-घ) closes one question; text before it is the stem."""
import re

from ..markers import iter_markers
from ..textutils import strip_page_furniture
from .base import BaseQuestionParser, ParseResult, Question, register


@register
class ParagraphParser(BaseQuestionParser):
    name = "chain"
    label = "Unnumbered (split by option groups)"
    fallback = True

    def parse(self, text: str) -> ParseResult:
        body = strip_page_furniture(text)
        from .numbered import STOP_RE
        lines = body.split("\n")
        for i, ln in enumerate(lines):
            if i > 5 and STOP_RE.match(ln):  # ignore anything after 'Answer Key' / 'Solutions'
                body = "\n".join(lines[:i]); break
        mk = list(iter_markers(body))
        # group by style, pick the style with most complete chains
        chains_by_style = {}
        for style in {m.style for m in mk}:
            lst = [m for m in mk if m.style == style]
            chains, cur = [], []
            for m in lst:
                if cur and m.idx == cur[-1].idx + 1:
                    cur.append(m)
                elif m.idx == 0:
                    if len(cur) >= 2:
                        chains.append(cur)
                    cur = [m]
            if len(cur) >= 2:
                chains.append(cur)
            chains_by_style[style] = chains
        if not chains_by_style:
            return ParseResult([], ["No options found."])
        chains = max(chains_by_style.values(), key=len)
        qs, prev_end = [], 0
        for n, ch in enumerate(chains, 1):
            stem = body[prev_end:ch[0].start]
            opts = []
            for i, m in enumerate(ch):
                end = ch[i + 1].start if i + 1 < len(ch) else None
                if end is None:  # last option = its first line only
                    seg = body[m.end:].split("\n", 1)
                    opts.append(seg[0])
                    prev_end = m.end + len(seg[0])
                else:
                    opts.append(body[m.end:end])
            stem = re.sub(r"^\s*(?:Q\S*\s*)?\d{0,3}\s*[.):\-]\s*", "", " ".join(stem.split()))
            qs.append(Question(n, stem, [" ".join(o.split()) for o in opts]))
        return ParseResult(qs, ["No question numbers detected; questions were split by option groups."])
