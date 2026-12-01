#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""① 실거래가 API 정상화 감시 — 공공데이터포털 응답 상태를 JSON 으로 남긴다.
환경변수: KEY(DATA_GO_KR_KEY), LAWD(법정동 5자리), YM(거래년월, 없으면 지난달)
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import datetime

OUT = sys.argv[1] if len(sys.argv) > 1 else "api-watch/last.json"
os.makedirs(os.path.dirname(OUT) or ".", exist_ok=True)

key = os.environ.get("KEY", "").strip()
lawd = os.environ.get("LAWD", "41135").strip() or "41135"
ym = os.environ.get("YM", "").strip()
if not ym:
    ym = (datetime.date.today().replace(day=1) - datetime.timedelta(days=1)).strftime("%Y%m")

result = {"checked_at": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00","") + "Z", "sources": []}


def probe(name, url):
    code, body = "000", b""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "KTS-oneclick-watch/1.0"})
        with urllib.request.urlopen(req, timeout=25) as r:
            code, body = str(r.status), r.read()
    except urllib.error.HTTPError as e:
        code, body = str(e.code), e.read() or b""
    except Exception as e:  # noqa: BLE001
        result["sources"].append({"name": name, "http": code, "ok": False, "err": str(e)[:160]})
        return
    text = body.decode("utf-8", "ignore")
    m = re.search(r'"resultCode"\s*:\s*"?([0-9A-Z]+)', text)
    rcode = m.group(1) if m else ""
    ok = code == "200" and rcode in ("00", "000", "")
    result["sources"].append(
        {"name": name, "http": code, "resultCode": rcode or None, "bytes": len(body), "ok": ok}
    )


if not key:
    result["skipped"] = "DATA_GO_KR_KEY 시크릿 없음"
    print("::warning::DATA_GO_KR_KEY 시크릿이 없습니다 — 점검을 건너뜁니다.")
else:
    k = urllib.parse.quote_plus(key)
    probe(
        "아파트매매 실거래가",
        "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev"
        f"?serviceKey={k}&LAWD_CD={lawd}&DEAL_YMD={ym}&pageNo=1&numOfRows=5&_type=json",
    )
    probe(
        "아파트전월세 실거래가",
        "https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent"
        f"?serviceKey={k}&LAWD_CD={lawd}&DEAL_YMD={ym}&pageNo=1&numOfRows=5&_type=json",
    )
    probe(
        "토지특성정보",
        "https://apis.data.go.kr/1611000/nsdi/LadfrlService/attr/getLadfrlInfo"
        f"?serviceKey={k}&pnu=4113510300100010000&format=json&numOfRows=1&pageNo=1",
    )

json.dump(result, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# 요약문 + 실패 판정
lines = ["### ① 실거래가 API 감시", "", f"점검시각(UTC): {result['checked_at']}", ""]
if result.get("skipped"):
    lines += [f"> 건너뜀 — {result['skipped']}"]
    bad = 0
else:
    lines += ["| 소스 | HTTP | resultCode | 응답바이트 | 판정 |", "|---|---|---|---|---|"]
    bad = 0
    for s in result["sources"]:
        lines.append(
            f"| {s['name']} | {s['http']} | {s.get('resultCode') or '-'} | {s.get('bytes', 0)} | "
            f"{'정상' if s['ok'] else '이상'} |"
        )
        bad += 0 if s["ok"] else 1
    lines += ["", f"판정: **이상 {bad}건**"]

summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
if summary_path:
    with open(summary_path, "a", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
else:
    print("\n".join(lines))

sys.exit(1 if bad else 0)
