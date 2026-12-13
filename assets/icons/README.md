# assets/icons — 홈 화면(바로가기) 아이콘 한 곳

폰 홈 화면에 페이지를 추가할 때 보이는 아이콘이 **페이지마다 다르게** 나오도록 모아 둔 곳입니다.
(예전에는 `shared/pwa/*.webmanifest` 39개가 전부 `/shared/pwa/icon-192.png` 하나를 가리켜서,
어떤 페이지든 홈 화면에는 똑같은 번개 아이콘만 떴습니다. 2026-12-13 지시서큐 026 / 510번에서 고침.)

```
assets/icons/
  keys.json                  ← key · 이름 · 색 · 시작 주소 (아이콘 대상 목록)
  src/<key>.png              ← (선택) 원본 그림. 있으면 이것을 쓴다
  <key>-512.png              ← 홈 화면 아이콘 (안드로이드)
  <key>-192.png
  <key>-180.png              ← 애플터치 (아이폰·아이패드)
  <key>-maskable-512.png     ← 안드로이드 마스커블(원·물방울로 잘려도 안전)
  <key>-32.png               ← 파비콘
```

- 원본(`src/<key>.png`)이 없으면 `keys.json`의 이름·색으로 **모노그램 아이콘**(딥네이비 + 오렌지 점 + 흰 글자)을 만듭니다. 그래서 57개가 서로 다르게 보입니다.
- 군단 5인(`jini`·`jenny`·`sunny`·`code`·`tiffany`)은 `assets/avatars/src` 사진에서 **얼굴 + 이름표**로 만들어집니다.

## 다시 만드는 법

```bash
python3 tools/icons.py all        # 전부 (아바타 + 아이콘)
python3 tools/icons.py icons      # 아이콘만
python3 tools/icons.py one slope  # 하나만
```

필요: `python3 -m pip install --user pillow`

## 아이콘을 어디에 거는가

| 위치 | 무엇 |
|---|---|
| `shared/pwa/<key>.webmanifest` | `icons` 를 `/<assets 경로>/<key>-192.png`·`-512.png`·`-maskable-512.png` 로 (안드로이드 크롬이 홈 화면 아이콘으로 씀) |
| 각 페이지 `<head>` | `<link rel="icon" href="/assets/icons/<key>-32.png">` + `<link rel="apple-touch-icon" href="/assets/icons/<key>-180.png">` (아이폰·삼성 인터넷·북마크) |

이미 폰에 깔아 둔 바로가기는 아이콘이 **자동으로 바뀌지 않습니다** — 지우고 다시 추가해야 새 아이콘이 붙습니다.
