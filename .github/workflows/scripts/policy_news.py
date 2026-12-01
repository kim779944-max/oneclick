#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""⑥ 프롭테크·정책자금 공고 스크랩 — 시크릿 없이 도는 소스만 쓴다.
- RSS 4종(연합 경제/산업, 매경 부동산, 한경 경제): 링크·날짜까지 그대로
- 목록 HTML 3종(기업마당 지원사업, 중기부 보도자료, 정책브리핑): 제목을 뽑아 목록 링크와 함께
환경변수: DAYS(최근 며칠, 기본 3)
"""
import datetime
import email.utils
import html
import os
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

FEEDS = [
    ("연합뉴스 경제", "https://www.yna.co.kr/rss/economy.xml"),
    ("연합뉴스 산업", "https://www.yna.co.kr/rss/industry.xml"),
    ("매일경제 부동산", "https://www.mk.co.kr/rss/30100041/"),
    ("한국경제 경제", "https://www.hankyung.com/feed/economy"),
]

LISTS = [
    ("기업마당 지원사업", "https://www.bizinfo.go.kr/web/lay1/bbs/S1T122C128/AS/74/list.do"),
    ("중소벤처기업부 보도자료", "https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=86"),
    ("정책브리핑 정책뉴스", "https://www.korea.kr/news/policyNewsList.do"),
]

KEY = ["정책자금", "소상공인", "특례보증", "지원사업", "지원 사업", "보증", "융자", "금리",
       "부동산", "재개발", "재건축", "공매", "경매", "청약", "임대", "분양", "대출",
       "프롭테크", "창업", "중소기업"]

DAYS = int(os.environ.get("DAYS", "3") or 3)
CUT = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None) - datetime.timedelta(days=DAYS)


def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; KTS-oneclick-news/1.0)",
        "Accept": "application/rss+xml, text/xml, text/html;q=0.9, */*;q=0.8",
    })
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


class Anchors(HTMLParser):
    """<a> 안의 글자와 href 를 모은다 — 사이트 개편에 강한 방식."""

    def __init__(self):
        super().__init__()
        self.cur = None
        self.buf = []
        self.out = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.cur = dict(attrs).get("href")
            self.buf = []

    def handle_data(self, data):
        if self.cur is not None:
            self.buf.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.cur is not None:
            text = re.sub(r"\s+", " ", "".join(self.buf)).strip()
            if len(text) >= 12:
                self.out.append((text, self.cur))
            self.cur = None


def scrape_list(name, url):
    st, body = fetch(url)
    p = Anchors()
    p.feed(body.decode("utf-8", "ignore"))
    hits, seen = [], set()
    for text, href in p.out:
        if not any(k in text for k in KEY):
            continue
        if text in seen:
            continue
        seen.add(text)
        link = urllib.parse.urljoin(url, href or url)
        hits.append((text, link))
    return st, hits[:20]


items, status = [], []

for name, url in FEEDS:
    try:
        st, raw = fetch(url)
        root = ET.fromstring(raw)
        n = 0
        for it in root.iter("item"):
            title = html.unescape((it.findtext("title") or "").strip())
            link = (it.findtext("link") or "").strip()
            pub = (it.findtext("pubDate") or "").strip()
            desc = html.unescape(re.sub(r"<[^>]+>", " ", it.findtext("description") or ""))
            desc = re.sub(r"\s+", " ", desc).strip()[:200]
            ts = None
            if pub:
                try:
                    ts = email.utils.parsedate_to_datetime(pub).replace(tzinfo=None)
                except Exception:  # noqa: BLE001
                    ts = None
            if ts and ts < CUT:
                continue
            if not any(k in title + desc for k in KEY):
                continue
            items.append({"src": name, "title": title, "link": link,
                          "date": ts.date().isoformat() if ts else "", "desc": desc})
            n += 1
        status.append((name, f"정상 {n}건" if st == 200 else f"HTTP {st}"))
    except Exception as e:  # noqa: BLE001
        status.append((name, "이상 — " + str(e)[:70]))

for name, url in LISTS:
    try:
        st, hits = scrape_list(name, url)
        for text, link in hits:
            items.append({"src": name, "title": text, "link": link, "date": "", "desc": ""})
        status.append((name, f"정상 {len(hits)}건" if st == 200 else f"HTTP {st}"))
    except Exception as e:  # noqa: BLE001
        status.append((name, "이상 — " + str(e)[:70]))

today = datetime.date.today().isoformat()
os.makedirs("news", exist_ok=True)
lines = [f"# 정책자금·프롭테크 공고 {today}", "",
         f"최근 {DAYS}일 · 모은 항목 {len(items)}건", ""]
for s in status:
    lines.append(f"- {s[0]}: {s[1]}")
lines.append("")

seen = set()
for o in items:
    k = (o["title"], o["link"])
    if k in seen:
        continue
    seen.add(k)
    lines.append(f"## [{o['src']}] {o['title']}")
    if o["date"]:
        lines.append(f"- 날짜: {o['date']}")
    if o["link"]:
        lines.append(f"- 링크: {o['link']}")
    if o["desc"]:
        lines.append(f"- 요약: {o['desc']}")
    lines.append("")

path = f"news/{today}.md"
open(path, "w", encoding="utf-8").write("\n".join(lines))
print(f"항목 {len(items)}건 → {path}")

sp = os.environ.get("GITHUB_STEP_SUMMARY")
if sp:
    with open(sp, "a", encoding="utf-8") as f:
        f.write("### ⑥ 프롭테크·정책자금 공고\n\n")
        f.write("\n".join(lines[:16]) + "\n")
