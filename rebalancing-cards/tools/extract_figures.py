"""One-time helper: cut the paper's figures and tables out of the PDF into images/.
Needs PyMuPDF (pip install pymupdf). Usage: python extract_figures.py <paper.pdf> <images_dir>
Each entry: name: (PDF page, x0, y0, x1, y1) in PDF points."""
import sys, pymupdf
CROPS = {
 "fig1":     (9, 80, 205, 515, 395),
 "fig2":     (13, 170, 245, 450, 475),
 "fig3":     (15, 170, 145, 450, 378),
 "table1":   (19, 110, 250, 500, 700),
 "fig4":     (24, 72, 225, 540, 462),
 "fig5":     (28, 150, 245, 490, 462),
 "table2":   (32, 100, 195, 505, 682),
 "table3":   (34, 105, 262, 505, 616),
 "table4":   (36, 140, 282, 470, 645),
 "table5":   (38, 135, 322, 475, 490),
 "table6":   (40, 72, 405, 545, 660),
 "fig6":     (42, 150, 105, 470, 352),
 "figC1":    (56, 72, 165, 540, 388),
 "tableC1":  (56, 130, 500, 480, 555),
 "figD3":    (59, 150, 108, 470, 380),
 "figD5":    (61, 150, 148, 480, 440),
 "tableC2":  (57, 105, 180, 690, 316),
 "tableD7":  (68, 140, 192, 470, 535),
 "tableD14": (76, 105, 255, 505, 698),
}
doc = pymupdf.open(sys.argv[1]); out = sys.argv[2]
for name, (pn, x0, y0, x1, y1) in CROPS.items():
    pix = doc[pn-1].get_pixmap(matrix=pymupdf.Matrix(2.6, 2.6), clip=pymupdf.Rect(x0, y0, x1, y1))
    pix.save(f"{out}/{name}.png"); print(name, pix.width, pix.height)
