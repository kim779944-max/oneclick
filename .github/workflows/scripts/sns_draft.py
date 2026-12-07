#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""⑤ SNS·블로그 초안 생성 — products.js 에서 live 상품을 읽고,
최근 커밋에서 바뀐 상품을 우선해 채널별 초안을 만든다.
환경변수: CHANNEL(blog/insta/sms/all), SINCE(일)
"""
import datetime
import json
import os
import subprocess

CHANNEL = os.environ.get("CHANNEL", "all") or "all"
SINCE = int(os.environ.get("SINCE", "7") or 7)


def load_products():
    src = open("products.js", encoding="utf-8").read()
    s = src.index("[")
    depth = 0
    end = len(src)
    for i in range(s, len(src)):
        if src[i] == "[":
            depth += 1
        elif src[i] == "]":
            depth -= 1
            if depth == 0:
                end = i + 1
                break
    return json.loads(src[s:end])


def changed_files():
    try:
        out = subprocess.check_output(
            ["git", "log", f"--since={SINCE} days ago", "--name-only", "--pretty=format:"],
            text=True, stderr=subprocess.DEVNULL)
    except Exception:  # noqa: BLE001
        return set()
    return {l.strip() for l in out.splitlines() if l.strip()}


products = [p for p in load_products() if p.get("status") == "live" and p.get("link")]
changed = changed_files()
hot = [p for p in products if any(p["link"].rstrip("/") in c for c in changed)] or products[:4]

today = datetime.date.today().isoformat()
os.makedirs("drafts", exist_ok=True)
blocks = []

for p in hot[:5]:
    nm = p["nm"]
    line = p.get("line", "")
    blurb = p.get("blurb", "")
    link = "https://autooneclick.com/" + p["link"].lstrip("/")

    if CHANNEL in ("all", "blog"):
        blocks.append(f"""## [블로그] {nm}
**제목 후보**
1. {nm} — {line}
2. {nm}, 폰에서 3분이면 끝납니다
3. 설치·로그인 없이 바로 쓰는 {nm}

**본문**
{blurb}

- 링크: {link}
- 맺음: 필요할 때 바로 꺼내 쓰세요. 값은 무료입니다.

""")
    if CHANNEL in ("all", "insta"):
        blocks.append(f"""## [인스타] {nm}
{nm} · {line}
{blurb[:90]}…
👉 프로필 링크 → {link}
#KTS원클릭 #부동산업무 #계약서 #매물관리 #폰업무

""")
    if CHANNEL in ("all", "sms"):
        blocks.append(f"""## [문자] {nm}
[KTS 원클릭] {nm} — {line}
설치·로그인 없이 폰에서 바로: {link}

""")

body = "\n".join(blocks) if blocks else "이번 주 새로 바뀐 상품이 없습니다.\n"
path = f"drafts/{today}-sns.md"
open(path, "w", encoding="utf-8").write(
    f"# SNS·블로그 초안 {today}\n\n대상 상품 {len(hot)}개 · 채널 {CHANNEL}\n\n" + body)
print(f"초안 {len(hot)}개 상품 → {path}")

sp = os.environ.get("GITHUB_STEP_SUMMARY")
if sp:
    with open(sp, "a", encoding="utf-8") as f:
        f.write(f"### ⑤ SNS·블로그 초안\n\n파일: `{path}`\n\n"
                "발행은 사람이 검토한 뒤 손으로 합니다(자동 발행 없음).\n")
