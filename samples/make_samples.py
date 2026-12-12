"""Generate sample PDFs: text paper, scanned (image-only) paper, answer key."""
import pathlib
try:
    import pymupdf as fitz
except ImportError:
    import fitz
out = pathlib.Path(__file__).parent

def text_pdf(path, lines):
    doc = fitz.open()
    page = doc.new_page(); y = 60
    for ln in lines:
        if y > 780: page = doc.new_page(); y = 60
        page.insert_text((50, y), ln, fontsize=11); y += 17
    doc.save(path)

paper = ["General Knowledge Mock Test", "Instructions", "1. Read all questions carefully", "2. Each question carries 1 mark", "Section A"]
data = [("Capital of India?", ["Mumbai", "New Delhi", "Kolkata", "Chennai"]),
        ("Which planet is the Red Planet?", ["Venus", "Jupiter", "Mars", "Saturn"]),
        ("Chemical symbol of water?", ["H2O", "CO2", "NaCl", "O2"]),
        ("Largest ocean on Earth?", ["Atlantic", "Pacific", "Indian", "Arctic"]),
        ("Who wrote the Ramayana?", ["Valmiki", "Vyasa", "Kalidasa", "Tulsidas"])]
for i, (q, o) in enumerate(data, 1):
    paper.append(f"Q{i}. {q}")
    paper.append("   " + "   ".join(f"({'ABCD'[k]}) {t}" for k, t in enumerate(o)) if i % 2 else "")
    if i % 2 == 0: paper += [f"{'ABCD'[k]}) {t}" for k, t in enumerate(o)]
text_pdf(out / "sample_paper.pdf", [l for l in paper if l != ""])
text_pdf(out / "sample_key.pdf", ["Answer Key", "1-B  2-C  3-A  4-B  5-A"])

# scanned versions: render to image, embed as image-only PDF
for name in ("sample_paper", "sample_key"):
    src = fitz.open(out / f"{name}.pdf"); dst = fitz.open()
    for p in src:
        pix = p.get_pixmap(dpi=200)
        np_ = dst.new_page(width=p.rect.width, height=p.rect.height)
        np_.insert_image(np_.rect, pixmap=pix)
    dst.save(out / f"{name}_scanned.pdf")
print("samples written")
