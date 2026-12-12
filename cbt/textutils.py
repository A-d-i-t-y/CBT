"""Shared text helpers (Hindi + English aware)."""
import re
import unicodedata
from collections import Counter

_PAGE_NO = re.compile(r"^\s*(?:[-–—]\s*)?(?:page\s*)?\d{1,3}\s*(?:/|of)\s*\d{1,3}\s*(?:[-–—])?\s*$|^\s*[-–—]\s*\d{1,3}\s*[-–—]\s*$", re.I)


def normalize(text: str) -> str:
    """Unicode-normalise and strip invisible junk, keep Devanagari intact."""
    text = unicodedata.normalize("NFC", text or "")
    for ch in ("\u00a0", "\u200b", "\u200c", "\u200d", "\ufeff", "\u00ad"):
        text = text.replace(ch, " " if ch == "\u00a0" else "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    return text


def strip_page_furniture(text: str) -> str:
    """Remove page numbers and headers/footers repeated on many pages.
    Pages are separated by form-feed (\\f)."""
    pages = text.split("\f")
    repeated = set()
    if len(pages) >= 3:
        counts = Counter()
        for p in pages:
            ls = [l.strip() for l in p.split("\n") if l.strip()]
            for ln in set(ls[:2] + ls[-2:]):  # only header/footer positions
                if len(ln) < 90:
                    counts[ln] += 1
        thresh = max(3, int(len(pages) * 0.5))
        repeated = {l for l, c in counts.items() if c >= thresh and not re.match(r"^[\(\[]?[A-Ea-e1-5][\)\].]?\s", l + " ")}
    out = []
    for p in pages:
        for ln in p.split("\n"):
            s = ln.strip()
            if s in repeated or _PAGE_NO.match(s):
                continue
            out.append(ln)
        out.append("")  # keep a soft break between pages
    return "\n".join(out)


def looks_garbled(text: str) -> bool:
    """True when extracted text is junk (legacy Hindi fonts, missing ToUnicode)."""
    if not text:
        return False
    n = len(text)
    bad = text.count("\ufffd") + text.count("(cid:") * 6
    bad += sum(1 for c in text if unicodedata.category(c) in ("Co", "Cn", "Cs"))
    return n > 40 and bad / n > 0.04


def to_int(s: str) -> int:
    return int(s)  # int() understands Devanagari digits too
