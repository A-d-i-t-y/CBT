"""Plug-in contract for answer-key parsers (same idea as question parsers)."""
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from ..markers import value_index

_REGISTRY = {}
LETTERS = "ABCDE"
TOKEN = r"[A-Ea-e1-5१-५①②③④⑤❶❷❸❹❺कखगघङ]"


def answer_letter(tok: str):
    """'b' / '(2)' / '②' / 'ख' -> 'B' (None if not an answer token)."""
    tok = tok.strip("()[] .")
    if len(tok) != 1:
        return None
    kind, idx = value_index(tok)
    return LETTERS[idx] if kind else None


@dataclass
class KeyResult:
    answers: dict = field(default_factory=dict)  # {"1": "B", ...}
    warnings: list = field(default_factory=list)
    bonus: float = 0.0   # precise (line-anchored) parsers get a small bonus

    @property
    def score(self):
        n, run = len(self.answers), 0
        while str(run + 1) in self.answers:
            run += 1
        return run + 0.1 * n + (self.bonus if n >= 3 else 0)


class BaseKeyParser(ABC):
    name = "base"
    label = "Base"

    @abstractmethod
    def parse(self, text: str) -> KeyResult: ...


def register(cls):
    _REGISTRY[cls.name] = cls()
    return cls


def all_parsers():
    return dict(_REGISTRY)
