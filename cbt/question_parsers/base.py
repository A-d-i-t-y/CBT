"""Plug-in contract for question-paper parsers.

To support a new PDF layout: drop a new .py file in this folder, subclass
BaseQuestionParser and decorate it with @register. Nothing else changes -
auto-detection will score it against the built-in parsers.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field, asdict

_REGISTRY = {}


@dataclass
class Question:
    number: int
    text: str
    options: list = field(default_factory=list)
    section: str = ""
    passage: str = ""   # shared "Directions (13-17)..." text

    def to_dict(self):
        return asdict(self)


@dataclass
class ParseResult:
    questions: list
    warnings: list = field(default_factory=list)

    @property
    def valid(self):
        return sum(1 for q in self.questions if len(q.options) >= 2 and q.text.strip())

    @property
    def score(self):
        n = len(self.questions)
        return self.valid - 0.35 * (n - self.valid)


class BaseQuestionParser(ABC):
    name = "base"
    label = "Base"
    fallback = False  # fallback parsers only win when no numbered parser does well

    @abstractmethod
    def parse(self, text: str) -> ParseResult:
        """text = whole document, pages separated by \\f."""


def register(cls):
    _REGISTRY[cls.name] = cls()
    return cls


def all_parsers():
    return dict(_REGISTRY)
