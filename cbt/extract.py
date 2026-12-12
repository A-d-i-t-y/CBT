"""PDF -> text. Uses the PDF text layer and automatically falls back to OCR
(Tesseract, Hindi + English) for scanned / image-only / garbled pages."""
import io
import os
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field

try:
    import pymupdf as fitz  # PyMuPDF >= 1.24.3
except ImportError:  # older releases
    import fitz

from .textutils import looks_garbled, normalize

MIN_TEXT_CHARS = 25  # pages with less text than this are treated as scanned


@dataclass
class Extracted:
    pages: list = field(default_factory=list)       # native PDF reading order (best for multi-column)
    pages_alt: list = field(default_factory=list)   # top-to-bottom sorted order (best for odd PDFs)
    ocr_pages: list = field(default_factory=list)   # 1-based page numbers
    warnings: list = field(default_factory=list)
    ocr_lang: str = ""


_TESS_PATHS = [r"C:\Program Files\Tesseract-OCR\tesseract.exe", r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
               os.path.expandvars(r"%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe"),
               "/opt/homebrew/bin/tesseract", "/usr/local/bin/tesseract", "/usr/bin/tesseract"]


def _locate_tesseract():
    """Works even when Tesseract is installed but not on PATH (common on Windows).
    Override with the TESSERACT_CMD environment variable."""
    import shutil
    import pytesseract
    cmd = os.environ.get("TESSERACT_CMD")
    if not cmd and not shutil.which("tesseract"):
        cmd = next((p for p in _TESS_PATHS if os.path.isfile(p)), None)
    if cmd:
        pytesseract.pytesseract.tesseract_cmd = cmd


def ocr_status():
    """Report whether OCR is usable and which languages are installed."""
    try:
        import pytesseract
        _locate_tesseract()
        langs = pytesseract.get_languages(config="")
        return {"available": True, "languages": langs, "hindi": "hin" in langs}
    except Exception as e:  # tesseract missing
        return {"available": False, "languages": [], "hindi": False, "error": str(e)}


def _pick_lang(requested: str, status: dict, warnings: list) -> str:
    wanted = [l for l in requested.split("+") if l]
    have = [l for l in wanted if l in status["languages"]]
    if len(have) < len(wanted):
        missing = sorted(set(wanted) - set(have))
        warnings.append(
            f"OCR language pack(s) missing: {', '.join(missing)}. "
            f"Install e.g. 'tesseract-ocr-hin' for Hindi. Using: {'+'.join(have) or 'eng'}."
        )
    return "+".join(have) or "eng"


def _ocr_image(args):
    import pytesseract
    _locate_tesseract()
    img, lang = args
    return pytesseract.image_to_string(img, lang=lang, config="--oem 1 --psm 3")


def extract_pdf(data: bytes, force_ocr: bool = False, ocr_lang: str = "hin+eng", dpi: int = 220) -> Extracted:
    from PIL import Image, ImageOps

    res = Extracted()
    doc = fitz.open(stream=data, filetype="pdf")
    if doc.needs_pass:
        raise ValueError("PDF is password protected.")
    texts, alts, need_ocr = [], [], []
    for i, page in enumerate(doc):
        t = page.get_text("text") or ""
        texts.append(t)
        alts.append(page.get_text("text", sort=True) or "")
        if force_ocr or len(t.strip()) < MIN_TEXT_CHARS or looks_garbled(t):
            need_ocr.append(i)

    if need_ocr:
        st = ocr_status()
        if not st["available"]:
            res.warnings.append(
                "Some pages look scanned but Tesseract OCR is not installed. "
                "Install Tesseract (see README) to enable automatic OCR."
            )
        else:
            lang = _pick_lang(ocr_lang, st, res.warnings)
            res.ocr_lang = lang
            jobs = []
            for i in need_ocr:  # render sequentially (PyMuPDF is not thread-safe)
                pix = doc[i].get_pixmap(dpi=dpi, colorspace=fitz.csGRAY)
                img = Image.frombytes("L", (pix.width, pix.height), pix.samples)
                jobs.append((ImageOps.autocontrast(img), lang))
            workers = max(1, min(len(jobs), os.cpu_count() or 2))
            with ThreadPoolExecutor(max_workers=workers) as ex:
                for i, out in zip(need_ocr, ex.map(_ocr_image, jobs)):
                    texts[i] = alts[i] = out
                    res.ocr_pages.append(i + 1)
    res.pages = [normalize(t) for t in texts]
    res.pages_alt = [normalize(t) for t in alts]
    if not any(p.strip() for p in res.pages):
        res.warnings.append("No text could be extracted from this PDF.")
    return res
