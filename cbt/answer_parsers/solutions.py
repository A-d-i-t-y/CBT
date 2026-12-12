"""Line-anchored keys such as  '1. (b): Let present age...'  /  '12) (c)'  /  'Q5. d'.
Precise: only looks at the START of lines, so numbers inside explanations are ignored."""
import re

from .base import TOKEN, BaseKeyParser, KeyResult, answer_letter, register

LINE = re.compile(rf"^\s*(?:Q(?:ue(?:s(?:tion)?)?)?\s*[.\-:]?\s*)?(\d{{1,3}})\s*[.)\-:]*\s*[(\[]\s*({TOKEN})\s*[)\]]\s*(?:[:.\-–]|$|\s)", re.M | re.I)


@register
class SolutionLinesParser(BaseKeyParser):
    name = "solution_lines"
    label = "Solutions list (1. (b): explanation ...)"

    def parse(self, text: str) -> KeyResult:
        res = KeyResult(bonus=20)
        for m in LINE.finditer(text):
            n, a = str(int(m.group(1))), answer_letter(m.group(2))
            if a and n not in res.answers:
                res.answers[n] = a
        return res
