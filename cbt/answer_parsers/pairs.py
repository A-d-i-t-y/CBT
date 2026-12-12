"""'1. A'  '1-B'  'Q.3 (c)'  '4) 2'  '5 : ख'  'Ans: ①' ... in running text."""
import re

from .base import TOKEN, BaseKeyParser, KeyResult, answer_letter, register

PAIR = re.compile(
    rf"""(?<![\w.])(?:(?:Q(?:ue(?:s(?:tion)?)?)?|प्रश्न|प्र)\s*[.\-:]?\s*(?:No\.?)?\s*)?
        (\d{{1,3}})\s*[.)\]:\-–—=→>]*\s*
        (?:(?:Ans(?:wer)?|उत्तर|Option|विकल्प)\s*[:\-.]?\s*)?
        [(\[]?\s*({TOKEN})\s*[)\]]?(?![\w\u0900-\u097F])""",
    re.X | re.I,
)


@register
class PairsParser(BaseKeyParser):
    name = "pairs"
    label = "Number-answer pairs (1. A, 2-B, 3 (c) ...)"

    def parse(self, text: str) -> KeyResult:
        res = KeyResult()
        for m in PAIR.finditer(text):
            n, a = str(int(m.group(1))), answer_letter(m.group(2))
            if not a:
                continue
            if n in res.answers:
                if res.answers[n] != a:
                    res.bonus -= 2
                    res.warnings.append(f"Q{n} appears twice with different answers ({res.answers[n]} / {a}); kept first.")
                continue
            res.answers[n] = a
        return res
