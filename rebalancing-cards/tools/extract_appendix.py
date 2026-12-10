"""Cut the remaining appendix figures and tables out of the PDF into images/.
Needs PyMuPDF (pip install pymupdf). Usage: python extract_appendix.py <paper.pdf> <images_dir>
Tables: from the top rule down to the last line of the table on that page.
Figures: hand-set boxes (PDF page, x0, y0, x1, y1) in PDF points."""
import sys, pymupdf
TABLES = {"tableD1": 62, "tableD2": 63, "tableD3": 64, "tableD4": 65, "tableD5": 66, "tableD6": 67,
          "tableD8": 69, "tableD9": 70, "tableD10": 71, "tableD11": 72, "tableD12": 73, "tableD13": 74}
FIGURES = {"figD1": (58, 175, 140, 430, 360), "figD2": (58, 175, 405, 430, 636), "figD4": (60, 72, 236, 545, 486)}
KEEP_PAGE_NUMBER = {"tableD8"}   # here the PDF prints the page number on top of a table value
TOP = {"tableD13": 183}          # start above the "Panel A" heading
doc = pymupdf.open(sys.argv[1]); out = sys.argv[2]
def save(name, page, rect):
    pix = page.get_pixmap(matrix=pymupdf.Matrix(2.6, 2.6), clip=rect)
    pix.save(f"{out}/{name}.png"); print(name, [round(v) for v in rect], pix.width, pix.height)
for name, pn in TABLES.items():
    p = doc[pn - 1]
    if name not in KEEP_PAGE_NUMBER:   # the PDF prints its page number inside some tables: take it out
        for w in p.get_text("words"):
            if w[4] == str(pn - 2) and w[1] > 690:   # printed page number = PDF page - 2
                p.add_redact_annot(pymupdf.Rect(w[:4]), fill=False)
        p.apply_redactions(images=0, graphics=0)
    rules = [d["rect"] for d in p.get_drawings()]
    top = min(r.y0 for r in rules)
    x0, x1 = min(r.x0 for r in rules), max(r.x1 for r in rules)
    blocks = [b for b in p.get_text("blocks") if b[1] >= top - 2 and not b[4].strip().isdigit()]
    bottom = max(max(b[3] for b in blocks), max(r.y1 for r in rules))
    x0, x1 = min([x0] + [b[0] for b in blocks]), max([x1] + [b[2] for b in blocks])
    save(name, p, pymupdf.Rect(x0 - 8, TOP.get(name, top - 6), x1 + 8, bottom + 6))
for name, (pn, x0, y0, x1, y1) in FIGURES.items():
    save(name, doc[pn - 1], pymupdf.Rect(x0, y0, x1, y1))
