# ExamForge (CBT Maker) — PDF → Computer Based Test

Upload a question-paper PDF (text **or scanned**, Hindi / English / mixed), verify and edit the parsed
questions, upload the answer-key PDF, verify it, take the timed exam and get an evaluated result.

## Quick start
```bash
./run.sh            # Linux/macOS   (Windows: run.bat)
# open http://localhost:5000
```
Or with Docker (includes Tesseract + Hindi): `docker build -t cbt . && docker run -p 5000:5000 cbt`

### OCR setup (only needed for scanned PDFs)
| OS | Command |
|----|---------|
| Ubuntu/Debian | `sudo apt install tesseract-ocr tesseract-ocr-hin` |
| macOS | `brew install tesseract tesseract-lang` |
| Windows | Install from https://github.com/UB-Mannheim/tesseract/wiki (tick **Hindi**) and add it to PATH |

OCR switches on **automatically per page** when a page has no text layer, or garbled text (legacy Hindi fonts).
The top-right badge shows OCR status. Tesseract is also found automatically in its default install folder (e.g. `C:\\Program Files\\Tesseract-OCR`) or via the `TESSERACT_CMD` environment variable – no PATH editing needed. Tick *Force OCR* to OCR every page.

## The application
| Screen | What it does |
|--------|--------------|
| **Dashboard** | Stats, score trend, recent attempts, resume running test |
| **Create Test** (4-step wizard) | 1 Upload PDF / paste text (auto-OCR) → 2 **Review & edit** (question navigator, editor, live candidate preview, original-PDF viewer, undo, merge/insert/duplicate/delete, raw-text re-parse, format switch) → 3 **Answer key** (upload / paste / manual OMR grid, validation) → 4 Publish (marking, shuffle, instructions, checklist) |
| **My Tests** | Library with search, edit, duplicate, export/import JSON, add answer key later |
| **Instructions** | Official-style instruction page, marking table, candidate name + declaration |
| **Exam** | Timer, section tabs, question palette (answered / not answered / marked / answered+marked), calculator, font size, fullscreen, keyboard shortcuts, tab-switch log, auto-submit, resume after refresh |
| **Result analysis** | Score ring, grade, donut, section-wise table, time-per-question chart, question map, filtered review (wrong / marked / slow), CSV + print/PDF |
| **Settings** | Theme (auto/light/dark), text size, defaults, OCR status, backup/restore |

## Option formats detected
`A)` `(A)` `A.` `[A]` `a)` `(a)` `1)` `(1)` `1.` `①②③④` `❶❷❸❹` `क)` `(क)` `(ख)` — each on its own line **or all inline**.
Numeric options under numeric question numbers (`1.` question with `1.`–`4.` options) are disambiguated automatically.
Answer keys: `1.A` `1-B` `Q1 (c)` `1) 2` `1 ②` `1.क`, and tables (numbers row, then answers row).

## Adding support for a new PDF format (modular design)
```
cbt/
  extract.py              PDF text + automatic OCR
  markers.py              option-marker detection
  question_parsers/       <- drop a new .py file here
      base.py             BaseQuestionParser / @register contract
      numbered.py         Q1. / 1. / 1) / (1) / ... profiles
      paragraph.py        unnumbered fallback
  answer_parsers/         <- drop a new .py file here
      pairs.py  columns.py
```
```python
# cbt/question_parsers/my_board_exam.py
from .base import BaseQuestionParser, ParseResult, Question, register

@register
class MyBoard(BaseQuestionParser):
    name, label = "myboard", "My Board layout"
    def parse(self, text):            # text = whole PDF, pages split by \f
        ...
        return ParseResult([Question(1, "text", ["a", "b", "c", "d"])], warnings=[])
```
Modules in those folders are auto-imported; every parser is scored on each upload and the best wins
(users can also pick another one from the *Detected format* dropdown). A crashing plug-in never breaks the app.
Answer-key parsers work the same way (`BaseKeyParser` → `KeyResult`).

## API
`POST /api/parse/questions` · `POST /api/parse/answers` (multipart: `file`, `force_ocr`, `lang`, `parser`) ·
`POST /api/reparse` (`{kind, text, parser}`) · `GET /api/health`

## Tests
`pip install -r requirements.txt && pytest -q`   (`python samples/make_samples.py` regenerates sample PDFs)

## Known limitations
Single-answer MCQs only; diagrams/charts inside questions are not extracted (add them as text in the editor); maths formulas come out as plain text and may need a quick fix in the review screen; two-column layouts rely on
PyMuPDF/Tesseract reading order — use the preview screen to fix anything misread.
