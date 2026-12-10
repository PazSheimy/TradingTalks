"""Build the card site.

    python build.py

Reads   cards/_paper-info.txt   (title, authors, date of the paper)
        cards/_glossary.txt     (tap-for-meaning explanations of terms; format explained in the file)
        cards/NN-name.txt       (the cards, plain text, in reading order)
        images/                 (figures and tables cut from the paper)
        app/                    (index.html, style.css, app.js, icons, manifest, sw.js)
Writes  site/                   (open site/index.html in a browser)

Card file format
----------------
First line of each file:   section: Name of the section
Then cards, each starting with a line that is exactly  ===

    ===
    id: 03-07                               (optional but recommended: a fixed name for the card,
                                             so Saved / To implement / My questions keep pointing
                                             at it when cards are added or removed; never reuse one)
    title: Short title                      (required)
    where: Section 1.2, Figure 2            (required: where in the paper)
    page: 11-12                             (printed page number in the paper)
    pdfpage: 2                              (use instead of page for unnumbered pages)
    type: idea | compare | number           (optional, default idea)
    number: 17 bps                          (the big number, for type: number)
    a: Label | text                         (left side, for type: compare)
    b: Label | text                         (right side, for type: compare)
    image: fig2.png                         (optional, a file in images/)
    caption: Figure 2: ...                  (optional, shown under the image)
    note: plain-language explanation        (optional, shown as "not from the paper")
    tags: limitation, future, question      (optional)

    Body text. One sentence per line reads best.

Only the Python standard library is needed.
"""
import hashlib, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CARDS, IMAGES, APP, SITE = ROOT / "cards", ROOT / "images", ROOT / "app", ROOT / "site"
PDF_PAGE_OFFSET = 2          # PDF page = printed page + 2 in this paper
KEYS = {"id", "title", "where", "page", "pdfpage", "type", "number", "a", "b",
        "image", "caption", "note", "tags"}
TYPES = {"idea", "compare", "number"}
errors = []


def key_values(lines, name):
    out = {}
    for line in lines:
        if not line.strip():
            continue
        m = re.match(r"^([a-z]+):\s*(.*)$", line)  # field name, then its value
        if not m:
            errors.append(f"{name}: cannot read line: {line!r}")
            continue
        out[m.group(1)] = m.group(2).strip()
    return out


def source_text(card):
    if card.get("pdfpage"):
        return f"{card['where']} · PDF p. {card['pdfpage']}"
    pdf = re.sub(r"\d+", lambda m: str(int(m.group()) + PDF_PAGE_OFFSET), card["page"])
    return f"{card['where']} · p. {card['page']} (PDF p. {pdf})"


def side(text, name):
    if "|" not in text:
        errors.append(f"{name}: a/b must look like  Label | text")
        return {"label": text, "text": ""}
    label, body = text.split("|", 1)
    return {"label": label.strip(), "text": body.strip()}


def read_file(path, file_no):
    blocks = path.read_text(encoding="utf-8").split("\n===\n")
    section = key_values(blocks[0].splitlines(), path.name).get("section")
    if not section:
        errors.append(f"{path.name}: first line must be  section: Name")
    cards = []
    for n, block in enumerate(blocks[1:], 1):
        name = f"{path.name} card {n}"
        head, _, body = block.strip("\n").partition("\n\n")
        f = key_values(head.splitlines(), name)
        for k in f:
            if k not in KEYS:
                errors.append(f"{name}: unknown field '{k}'")
        kind = f.get("type", "idea")
        if kind not in TYPES:
            errors.append(f"{name}: type must be one of {sorted(TYPES)}")
        for need in ("title", "where"):
            if not f.get(need):
                errors.append(f"{name}: missing '{need}'")
        if not (f.get("page") or f.get("pdfpage")):
            errors.append(f"{name}: needs 'page' or 'pdfpage'")
        if kind == "number" and not f.get("number"):
            errors.append(f"{name}: type number needs 'number'")
        if kind == "compare" and not (f.get("a") and f.get("b")):
            errors.append(f"{name}: type compare needs 'a' and 'b'")
        if f.get("image") and not (IMAGES / f["image"]).exists():
            errors.append(f"{name}: image not found: images/{f['image']}")
        lines = [l.strip() for l in body.splitlines() if l.strip()]
        if not lines:
            errors.append(f"{name}: no body text")
        card = {
            "id": f.get("id") or f"{file_no:02d}-" + hashlib.sha1(f.get("title", "").encode("utf-8")).hexdigest()[:6],
            "section": section,
            "type": kind,
            "title": f.get("title", ""),
            "lines": lines,
            "source": source_text(f) if f.get("where") and (f.get("page") or f.get("pdfpage")) else "",
            "tags": [t.strip() for t in f.get("tags", "").split(",") if t.strip()],
        }
        for k in ("number", "image", "caption", "note"):
            if f.get(k):
                card[k] = f[k]
        if kind == "compare" and f.get("a") and f.get("b"):
            card["a"], card["b"] = side(f["a"], name), side(f["b"], name)
        cards.append(card)
    return cards


def read_glossary():
    path, out, seen = CARDS / "_glossary.txt", [], {}
    if not path.exists():
        return out
    for no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if " = " not in line:
            errors.append(f"_glossary.txt line {no}: must look like  term; other form = explanation")
            continue
        left, text = line.split(" = ", 1)
        terms = [t.strip() for t in left.split(";") if t.strip()]
        for t in terms:
            if t in seen:
                errors.append(f"_glossary.txt line {no}: '{t}' is already on line {seen[t]}")
            seen[t] = no
        out.append({"t": terms, "d": text.strip()})
    return out


def main():
    info = key_values((CARDS / "_paper-info.txt").read_text(encoding="utf-8").splitlines(), "_paper-info.txt")
    glossary = read_glossary()
    cards = []
    files = sorted(p for p in CARDS.glob("*.txt") if not p.name.startswith("_"))
    for i, path in enumerate(files, 1):
        cards += read_file(path, i)
    seen = {}
    for c in cards:
        if c["id"] in seen:
            errors.append(f"two cards share the id {c['id']}: '{seen[c['id']]}' and '{c['title']}'")
        seen[c["id"]] = c["title"]
    if errors:
        print("Not built. Please fix:")
        for e in errors:
            print("  -", e)
        sys.exit(1)

    SITE.mkdir(exist_ok=True)
    for name in ("index.html", "style.css", "app.js"):
        shutil.copy2(APP / name, SITE / name)
    if (SITE / "images").exists():
        shutil.rmtree(SITE / "images")
    (SITE / "images").mkdir()
    for img in sorted({c["image"] for c in cards if c.get("image")}):
        shutil.copy2(IMAGES / img, SITE / "images" / img)
    shutil.copy2(APP / "manifest.webmanifest", SITE / "manifest.webmanifest")
    if (SITE / "icons").exists():
        shutil.rmtree(SITE / "icons")
    shutil.copytree(APP / "icons", SITE / "icons")
    data = "window.PAPER = " + json.dumps(info, ensure_ascii=False, indent=1) + ";\n"
    data += "window.CARDS = " + json.dumps(cards, ensure_ascii=False, indent=1) + ";\n"
    data += "window.GLOSSARY = " + json.dumps(glossary, ensure_ascii=False, indent=0) + ";\n"
    (SITE / "cards.js").write_text(data, encoding="utf-8")

    # offline file list for the service worker
    files = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*") if p.is_file() and p.name != "sw.js")
    digest = hashlib.sha1()
    for f in files:
        digest.update((SITE / f).read_bytes())
    sw = (APP / "sw.js").read_text(encoding="utf-8")
    sw = sw.replace("__VERSION__", "cards-" + digest.hexdigest()[:10])
    sw = sw.replace("__FILES__", json.dumps(["./"] + ["./" + f for f in files]))
    (SITE / "sw.js").write_text(sw, encoding="utf-8")

    by_section = {}
    for c in cards:
        by_section[c["section"]] = by_section.get(c["section"], 0) + 1
    print(f"Built {len(cards)} cards into {SITE}")
    for s, n in by_section.items():
        print(f"  {n:3d}  {s}")
    print("Open site/index.html in your browser.")


if __name__ == "__main__":
    main()
