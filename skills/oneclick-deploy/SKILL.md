---
name: oneclick-deploy
description: KTS 원클릭을 autooneclick.com에 배포하는 절차 — main 브랜치·GitHub Pages·CNAME·캐시 판번호·sitemap 갱신·배포 후 HTTP 200 확인. 커밋·푸시 전, 배포가 안 붙었을 때, 도메인이 안 열릴 때 읽는다.
---

# oneclick-deploy — 배포 규격

## 0. 구조
- 저장소: `kim779944-max/oneclick` (공개)
- 배포: **`main` 브랜치 → GitHub Pages** (`CNAME` = `autooneclick.com`, `.nojekyll` 있음)
- 사이트 루트 = `work/area1128` 의 내용(저장소 루트에 그대로 있음)
- 주소: `https://autooneclick.com/<상품>/`

## 1. 배포 절차(그대로)
```bash
cd work/area1128
git pull --rebase origin main          # 다른 트랙 커밋 먼저 받는다
git status --short                     # 내가 고친 파일만 보이는지 확인
git add <내가 고친 파일만>               # 남의 파일을 함께 담지 않는다
git commit -m "<트랙> <번호>: 무엇을 왜 고쳤는지 한 줄"
git push origin main
```
- **다른 트랙이 같은 저장소에 동시에 커밋한다.** `git add -A` 금지. 경로를 하나씩 적는다.
- 충돌 시: `git pull --rebase` → 충돌 파일만 손으로 합친다(남의 변경을 지우지 않는다).

## 2. 배포 후 확인(5분 안에 끝난다)
```bash
for u in / /sitemap.xml /robots.txt /<상품>/; do
  printf '%s %s\n' "$(curl -sSL -o /dev/null -w '%{http_code}' https://autooneclick.com$u)" "$u"
done
```
- Pages 빌드: 저장소 → Actions/Deployments 에서 초록불 확인(보통 30~90초).
- 안 붙으면: ① 커밋이 정말 main 에 올라갔는지(`git log origin/main -1`) ② Pages 설정 Source=main/(root) ③ `CNAME` 파일 유지 ④ 5분 대기 후 재확인.

## 3. 캐시 판번호 규칙
- CSS·JS 링크: `?v=YYYYMMDDa` — 파일을 고친 날짜 + 그날 두 번째 수정부터 b, c…
- `sw.js` 내부 `CACHE='kts-pwa-YYYYMMDDx'` 도 같은 날 올린다.
- **HTML 만 고쳤으면 `?v=` 는 그대로여도 된다.** 공용 파일(`shared/*`)을 고쳤으면 반드시 올린다.

## 4. sitemap·robots
- 새 화면(공개)을 올렸으면 `sitemap.xml` 에 URL 추가 + `lastmod` 갱신.
- 생성기: `python3 output/트랙3_20261130/build_sitemap.py` (실제 파일이 있는 URL 만 넣고, lastmod 는 git 커밋 날짜로 채운다).
- 관리자·내부 화면(`admin.html`, `ops/`, `detail.html`, `tools/`)은 sitemap 에 넣지 않고 robots 에서 막는다.
- 검사: `python3 -c "import xml.etree.ElementTree as ET;ET.parse('sitemap.xml');print('XML OK')"`

## 5. 배포 금지선
- 손님 화면에 내부 메모·원가·관리 링크를 남긴 채 배포 금지.
- 시크릿·API 키를 파일에 넣고 배포 금지(공개 저장소다). 키는 GitHub Secrets 로만.
- `pay-config.js` 의 계좌 3칸 외 값(요금 규칙·계산식)은 배포 파일에서 바꾸지 않는다.
- 다른 트랙의 파일을 "정리" 명목으로 건드리지 않는다.

## 6. 되돌리기
```bash
git revert <해시>        # 이력 남기고 되돌리기(권장)
git log --oneline -10    # 되돌릴 해시 찾기
```
- 강제 푸시(`--force`) 금지 — 다른 트랙 커밋이 사라진다.
- `automation` 브랜치는 ③ 수집 워크플로우 전용. main 과 섞지 않는다.

## 7. 배포 체크리스트
- [ ] `git pull --rebase` 했다
- [ ] 내 파일만 add 했다
- [ ] 커밋 메시지에 트랙·번호가 있다
- [ ] 배포 후 `/`·`/sitemap.xml`·`/robots.txt` 200
- [ ] 새 화면은 sitemap 에 들어갔다
- [ ] 캐시 판번호 올렸다(공용 파일 수정 시)
