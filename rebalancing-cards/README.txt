PAPER CARDS: "The Unintended Consequences of Rebalancing"
(Harvey, Mazzoleni, Melone; working paper dated January 14, 2026)

PERSONAL USE ONLY. The paper carries no open licence, so do not share the
link, the card text or the figures with others. The paper's PDF and its
full text are kept off GitHub on purpose.

READ IT
  Double-click  site/index.html   (works offline, no server needed)
  On a phone: copy the whole "site" folder to the phone and open index.html,
  or on the same Wi-Fi run   python -m http.server 8931   inside "site"
  and open  http://<this-computer's-address>:8931  on the phone.

EDIT THE CARDS
  The cards are plain text files in  cards/  (one file per section).
  The format is explained at the top of  build.py.
  After editing, run:    python build.py
  cards/_glossary.txt holds the tap-for-meaning explanations of terms.
  Give every new card its own  id:  line and never reuse an id.
  It checks the files and rewrites  site/.

FOLDERS
  cards/        the card text (edit these)
  images/       figures and tables cut from the paper
  app/          the page design and behaviour (index.html, style.css, app.js)
  site/         the finished site (made by build.py; do not edit by hand)
  paper-text/   the paper's text, for searching (kept on this computer, not pushed)
  tools/        extract_figures.py and extract_appendix.py, which cut the figures
                and tables out of the PDF (needs: pip install pymupdf)

PAGE NUMBERS
  "p. 18" is the number printed on the paper's page.
  The PDF page is always that number + 2.
