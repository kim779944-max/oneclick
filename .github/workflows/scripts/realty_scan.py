#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""③ 매물·반값토지·HUG 경매 수집 — 공개 API 를 소스별로 시도하고,
키가 없는 소스는 '건너뜀'으로 남긴다(부분 수집 허용).
환경변수: DATA_KEY, ONBID_KEY, MAXP(소스당 페이지)
"""
import datetime
import json
import os
import urllib.parse
import urllib.request

MAXP = int(os.environ.get("MAXP", "3") or 3)
OUT_DIR = "scan"
os.makedirs(OUT_DIR, exist_ok=True)

out = {"run_at": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00","") + "Z", "sources": [], "items": []}


def get(url, timeout=25):
    req = urllib.request.Request(url, headers={"User-Agent": "KTS-oneclick-scan/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


data_key = os.environ.get("DATA_KEY", "").strip()
onbid_key = os.environ.get("ONBID_KEY", "").strip()

# ── 국토부 실거래가 (아파트 매매) ─────────────────────────────
if data_key:
    months = [
        (datetime.date.today().replace(day=1) - datetime.timedelta(days=31 * i)).strftime("%Y%m")
        for i in range(2)
    ]
    got = 0
    for lawd in ("41135", "11680", "11170", "41390", "41287"):
        for ym in months:
            u = (
                "https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev"
                f"?serviceKey={urllib.parse.quote_plus(data_key)}&LAWD_CD={lawd}&DEAL_YMD={ym}"
                f"&pageNo=1&numOfRows=100&_type=json"
            )
            try:
                st, body = get(u)
                d = json.loads(body.decode("utf-8", "ignore"))
                items = ((d.get("response", {}) or {}).get("body", {}) or {}).get("items", {})
                items = items.get("item") if isinstance(items, dict) else items
                if isinstance(items, dict):
                    items = [items]
                items = items or []
                for it in items[:60]:
                    out["items"].append({
                        "src": "rtms", "lawd": lawd, "ym": ym,
                        "name": it.get("aptNm") or it.get("아파트"),
                        "amount": it.get("dealAmount"),
                        "area": it.get("excluUseAr"),
                        "floor": it.get("floor"),
                        "dealDate": f"{it.get('dealYear')}-{it.get('dealMonth')}-{it.get('dealDay')}",
                    })
                    got += 1
                out["sources"].append({"name": f"실거래가 {lawd} {ym}", "ok": st == 200, "n": len(items)})
            except Exception as e:  # noqa: BLE001
                out["sources"].append({"name": f"실거래가 {lawd} {ym}", "ok": False, "err": str(e)[:160]})
    print("실거래가 수집:", got)
else:
    out["sources"].append({"name": "실거래가", "skipped": "DATA_GO_KR_KEY 없음"})

# ── 온비드 공매 ────────────────────────────────────────────
if onbid_key:
    try:
        u = (
            "https://openapi.onbid.co.kr/openapi/services/OnbidRlstListSrvc/getOnbidRlstListSrvc"
            f"?serviceKey={urllib.parse.quote_plus(onbid_key)}&numOfRows=50&pageNo=1&resultType=json"
        )
        st, body = get(u)
        out["sources"].append({"name": "온비드 공매", "ok": st == 200, "n": len(body)})
        out["items"].append({"src": "onbid", "digest": str(abs(hash(body)) % 10**12)})
    except Exception as e:  # noqa: BLE001
        out["sources"].append({"name": "온비드 공매", "ok": False, "err": str(e)[:160]})
else:
    out["sources"].append({"name": "온비드 공매", "skipped": "ONBID_KEY 없음"})

# ── 공개 API 가 없는 소스 ──────────────────────────────────
out["sources"].append({
    "name": "HUG 대항력포기 경매",
    "skipped": "공개 API 없음 — 수동 큐(hug-queue.json)에 적립",
})
out["sources"].append({
    "name": "공시지가 50% 이하 토지",
    "skipped": "개별공시지가 API 는 DATA_GO_KR_KEY 로 확장 예정",
})

day = datetime.date.today().isoformat()
path = os.path.join(OUT_DIR, f"{day}.json")
json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

lines = [f"### ③ 매물·토지·경매 수집 — `{path}`", "", f"- 항목 **{len(out['items'])}건**", "",
         "| 소스 | 상태 | 건수/사유 |", "|---|---|---|"]
for s in out["sources"]:
    st = "정상" if s.get("ok") else ("건너뜀" if s.get("skipped") else "이상")
    note = s.get("n") or s.get("skipped") or s.get("err") or "-"
    lines.append(f"| {s['name']} | {st} | {note} |")

sp = os.environ.get("GITHUB_STEP_SUMMARY")
if sp:
    with open(sp, "a", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
else:
    print("\n".join(lines))
