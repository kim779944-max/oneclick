#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""② 라이브 404·에러 점검 — sitemap.xml + 고정 주소를 urls.txt 로 뽑고, 결과를 집계한다.
사용:  python3 qa_404.py urls  > urls.txt
       python3 qa_404.py report report.tsv   (실패 시 exit 1)
"""
import re
import sys

MODE = sys.argv[1] if len(sys.argv) > 1 else "urls"
OK_CODES = {"200", "301", "302", "304"}


def urls():
    xml = open("sitemap.xml", encoding="utf-8").read()
    locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml)
    extra = ["/robots.txt", "/sitemap.xml", "/manifest.webmanifest", "/404.html"]
    seen = []
    for u in locs + ["https://autooneclick.com" + e for e in extra]:
        if u not in seen:
            seen.append(u)
    print("\n".join(seen))


def report(path):
    rows = [l.rstrip("\n").split("\t") for l in open(path, encoding="utf-8") if l.strip()]
    bad = [r for r in rows if r[0] not in OK_CODES]
    lines = ["### ② 라이브 404·에러 점검", "",
             f"- 검사 {len(rows)}개 · 정상 {len(rows) - len(bad)}개 · 이상 **{len(bad)}개**", ""]
    if bad:
        lines += ["| 코드 | 주소 |", "|---|---|"]
        lines += [f"| {c} | {u} |" for c, u in bad]
    else:
        lines.append("모든 주소가 200 입니다.")
    sp = __import__("os").environ.get("GITHUB_STEP_SUMMARY")
    if sp:
        with open(sp, "a", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")
    else:
        print("\n".join(lines))
    for c, u in bad:
        print(f"::error::HTTP {c} — {u}")
    sys.exit(1 if bad else 0)


if MODE == "urls":
    urls()
else:
    report(sys.argv[2])
