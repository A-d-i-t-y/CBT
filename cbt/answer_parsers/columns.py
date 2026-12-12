"""Table text where all question numbers come first, then all answers:
    1 2 3 4 5 ...   then   A C B D A ...   (or each on its own line)."""
import re

from .base import BaseKeyParser, KeyResult, answer_letter, register


@register
class ColumnsParser(BaseKeyParser):
    name = "columns"
    label = "Table columns (numbers row, then answers row)"

    def parse(self, text: str) -> KeyResult:
        toks = re.findall(r"\S+", text.replace("\f", " "))
        res, i = KeyResult(), 0
        while i < len(toks):
            if not toks[i].isdigit():
                i += 1
                continue
            j, start = i, int(toks[i])
            while j + 1 < len(toks) and toks[j + 1].isdigit() and int(toks[j + 1]) == int(toks[j]) + 1:
                j += 1
            run = j - i + 1
            if run >= 3:
                k = j + 1
                skipped = 0
                while k < len(toks) and answer_letter(toks[k]) is None and skipped < 3:
                    k += 1; skipped += 1
                ans = [answer_letter(t) for t in toks[k:k + run]]
                if len(ans) == run and all(ans):
                    for n, a in zip(range(start, start + run), ans):
                        res.answers.setdefault(str(n), a)
                    i = k + run
                    continue
            i = j + 1
        return res
