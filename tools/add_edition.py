#!/usr/bin/env python3
"""Adds one Market Brief edition to this branch (brief-data).

    python3 tools/add_edition.py <brief.html> "<artifact title, e.g. Market Brief Dec 11 AM>"

Copies the page in as YYYY-MM-DD-am.html / -pm.html (date and AM/PM come from
the page's own brief-index block, or from the title for early editions that
have none), keeps every edition (KEEP = 0; set a number to keep only the
newest N) and rewrites status.json, which machinesandmoney.xyz/brief and
/dashboards read.
Prints "unchanged" and exits 3 when that exact edition is already here."""
import hashlib, json, os, re, sys, time

KEEP = 0
YEAR = 2026          # for titles like "Market Brief Oct 7 AM" (first edition: Oct 7, 2026)
MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    src, title = sys.argv[1], sys.argv[2]
    html = open(src, encoding="utf-8").read()
    if "<title>Market Brief" not in html or len(html) < 20000 or "</html>" not in html[-400:] \
            and "</script>" not in html[-400:]:
        sys.exit("not a complete Market Brief page; nothing written")
    t = re.match(r"^Market Brief\s+([A-Z][a-z]{2})\s+(\d{1,2})\s+(AM|PM)\s*$", title.strip())
    m = re.search(r'id="brief-index">\s*\{\s*"edition":\s*"(\d{4}-\d{2}-\d{2}) (AM|PM)"', html)
    if t and t.group(1) in MON:              # the title is what the reader sees: go by it
        year = int(m.group(1)[:4]) if m else YEAR
        day, half = f"{year}-{MON[t.group(1)]:02d}-{int(t.group(2)):02d}", t.group(3)
    elif m:
        day, half = m.group(1), m.group(2)
    else:
        sys.exit("cannot tell this edition's date from its title or brief-index; nothing written")
    name = f"{day}-{half.lower()}.html"
    label = re.sub(r"^Market Brief\s*", "", title).strip() or f"{day} {half}"
    dest = os.path.join(ROOT, name)
    sp = os.path.join(ROOT, "status.json")
    st = json.load(open(sp)) if os.path.isfile(sp) else {}
    if os.path.isfile(dest) and hashlib.sha1(open(dest, "rb").read()).digest() == \
            hashlib.sha1(html.encode("utf-8")).digest() and st.get("editions", [{}])[0].get("file") == name:
        print("unchanged")
        sys.exit(3)
    with open(dest, "w", encoding="utf-8", newline="") as f:
        f.write(html)
    eds = [e for e in st.get("editions", []) if e.get("file") != name]
    eds.append({"label": label, "file": name})
    eds.sort(key=lambda e: e["file"].replace("-am.", "-0.").replace("-pm.", "-1."), reverse=True)
    if KEEP:
        for e in eds[KEEP:]:
            try:
                os.remove(os.path.join(ROOT, e["file"]))
            except OSError:
                pass
        eds = eds[:KEEP]
    st = {"updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
          "edition": eds[0]["label"], "editions": eds}
    with open(sp, "w", encoding="utf-8") as f:
        json.dump(st, f, indent=1)
        f.write("\n")
    print(f"added {name} ({len(html) / 1e6:.2f} MB); newest is {eds[0]['label']}; {len(eds)} kept")


if __name__ == "__main__":
    main()
