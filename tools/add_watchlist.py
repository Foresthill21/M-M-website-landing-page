#!/usr/bin/env python3
"""Adds or refreshes one weekly news digest in this branch (brief-data).

    python3 tools/add_watchlist.py <digest.html> "<artifact title>"

Titles: "Watchlist Digest <Mon D>" or "REB News Digest <Mon D>" (or the first
one, "Watchlist Brief Oct 20") go in watchlist/ and are shown on the site as
"REB News Digest"; "Watchlist II Digest <Mon D>" or "ALL News Digest <Mon D>"
go in watchlist-2/ and are shown as "ALL News Digest".

The digests cover private portfolios, so the artifact page is NOT stored as
it is. tools/public_digest.js (run with node) makes the public version: no
ticker list, price tape, per-company sections, company table or coverage
notes, only company-specific news and sector pass-through. That version is
stored as <folder>/YYYY-MM-DD.html (the date in the title, the week's Monday)
and <folder>/status.json is rewritten; machinesandmoney.xyz/watchlist,
/watchlist-2 and /dashboards read it. A digest is republished to the same
artifact every day of its week, so the same file is replaced each time. Every
week is kept. Prints "unchanged" and exits 3 when the stored copy is identical.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}


def main():
    src, title = sys.argv[1], sys.argv[2].strip()
    html = open(src, encoding="utf-8").read()
    m = re.match(r"^(Watchlist II|Watchlist|REB News|ALL News) (?:Digest|Brief)\s+([A-Z][a-z]{2})\s+(\d{1,2})\s*$", title)
    if not m or m.group(2) not in MON:
        sys.exit("title is not 'Watchlist [II] Digest <Mon D>' or 'REB/ALL News Digest <Mon D>'; nothing written")
    if not re.search(r"<title>(Watchlist|REB News|ALL News)", html) or len(html) < 20000:
        sys.exit("not a complete digest page; nothing written")
    second = m.group(1) in ("Watchlist II", "ALL News")
    folder = "watchlist-2" if second else "watchlist"
    mon_d = f"{m.group(2)} {int(m.group(3))}"
    try:
        r = subprocess.run(["node", os.path.join(ROOT, "tools", "public_digest.js"), src,
                            "ALL News Digest" if second else "REB News Digest", mon_d],
                           capture_output=True, text=True, encoding="utf-8", timeout=120)
    except (OSError, subprocess.TimeoutExpired) as e:
        sys.exit(f"could not run node tools/public_digest.js ({e}); nothing written")
    if r.returncode != 0 or len(r.stdout) < 10000 or "</html>" not in r.stdout[-200:]:
        sys.exit("public version could not be made: " + (r.stderr.strip() or "empty output") + "; nothing written")
    html = r.stdout
    today = dt.date.today()
    day = dt.date(today.year, MON[m.group(2)], int(m.group(3)))
    if day > today + dt.timedelta(days=7):           # a December digest read in January
        day = day.replace(year=today.year - 1)
    name = day.isoformat() + ".html"
    os.makedirs(os.path.join(ROOT, folder), exist_ok=True)
    dest = os.path.join(ROOT, folder, name)
    sp = os.path.join(ROOT, folder, "status.json")
    st = json.load(open(sp)) if os.path.isfile(sp) else {}
    if os.path.isfile(dest) and open(dest, encoding="utf-8", newline="").read() == html:
        print("unchanged")
        sys.exit(3)
    with open(dest, "w", encoding="utf-8", newline="") as f:
        f.write(html)
    eds = [e for e in st.get("editions", []) if e.get("file") != name]
    eds.append({"label": f"Week of {mon_d}", "file": name})
    eds.sort(key=lambda e: e["file"], reverse=True)
    st = {"updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
          "edition": eds[0]["label"], "editions": eds}
    with open(sp, "w", encoding="utf-8") as f:
        json.dump(st, f, indent=1)
        f.write("\n")
    print(f"{folder}/{name} saved ({len(html) / 1e6:.2f} MB); newest is {eds[0]['label']}; {len(eds)} week(s) kept")


if __name__ == "__main__":
    main()
