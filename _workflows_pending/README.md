# .github/workflows/ 설치 안내 — 트랙3 329번 산출물

여기 있는 11개 파일이 원클릭 저장소에 들어갈 자동화입니다.

```
api-watch.yml     ① 실거래가 API 정상화 감시        (6시간마다)
qa-404.yml        ② 라이브 404·에러 점검             (매일 06:20 KST)
realty-scan.yml   ③ 매물·반값토지·HUG 경매 수집      (매일 03:40 KST)
backup.yml        ④ 데이터·시트 백업                 (매주 일 04:10 KST)
sns-draft.yml     ⑤ SNS·블로그 초안 자동 생성        (매주 월 07:30 KST)
policy-news.yml   ⑥ 프롭테크·정책자금 공고 스크랩    (매일 06:50 KST)
scripts/*.py      위 워크플로우가 부르는 파이썬 5개
```

## 왜 아직 저장소에 안 들어갔나
GitHub App(피클)에 **`workflows` 권한이 없어서** `.github/workflows/` 아래 파일은 푸시가 거부됩니다.
```
! [remote rejected] main -> main (refusing to allow a GitHub App to create or
  update workflow `.github/workflows/api-watch.yml` without `workflows` permission)
```
API 로도 같은 거부(`Resource not accessible by integration`, 403)입니다. 코드 문제가 아니라 **권한 문제**입니다.

## 넣는 길 3가지 (하나만 하면 됩니다)
1. **권한 주기** — 피클 GitHub 연결에서 Workflows 권한을 켜고, 다음 회차에 그대로 `git push` 하면 끝.
2. **PC 클로드 코드(DESKTOP-02)** 에서 이 폴더를 `work/area1128/.github/workflows/` 로 복사해 커밋·푸시.
3. **손으로 올리기** — github.com → 저장소 → Add file → Create new file →
   파일 이름 칸에 `.github/workflows/api-watch.yml` 처럼 **슬래시까지 그대로** 입력 → 내용 붙여넣기 → Commit.
   6개 YAML 만 올리면 되고, `scripts/*.py` 는 `.github/workflows/scripts/` 경로로 5개 더 올립니다.

## 넣은 뒤 확인
- 저장소 **Actions** 탭에 6개 워크플로우가 보이면 성공.
- 각 워크플로우 → **Run workflow** 로 한 번씩 손으로 돌려 초록불 확인.
- 시크릿(선택, 없어도 '건너뜀'으로 돕니다):
  `DATA_GO_KR_KEY`(공공데이터포털 인증키), `ONBID_KEY`(온비드), `BACKUP_SHEET_ID`·`BACKUP_SA_JSON`(구글시트 사본)

## 무료 한도 계산(비공개 저장소 월 2,000분 기준)
| 워크플로우 | 실행 | 회당 | 월 |
|---|---|---|---|
| ① api-watch | 하루 4회 | ~1분 | ~120분 |
| ② qa-404 | 하루 1회 | ~2분 | ~60분 |
| ③ realty-scan | 하루 1회 | ~2분 | ~60분 |
| ④ backup | 주 1회 | ~1분 | ~4분 |
| ⑤ sns-draft | 주 1회 | ~1분 | ~4분 |
| ⑥ policy-news | 하루 1회 | ~1분 | ~30분 |
| **합계** | | | **약 280분/월 (한도의 14%)** |

※ 이 저장소는 공개(public)라 실제로는 Actions 분이 과금되지 않습니다. 계산은 비공개로 옮겨도 여유가 있음을 보이기 위한 것입니다.

## 문법·동작 검증(이미 한 것)
- 6개 YAML 모두 파서 통과(`yaml.safe_load`) — `on:`/`jobs:`/`steps:` 구조 확인
- `scripts/api_watch.py` 키 없이 실행 → `건너뜀` 기록, exit 0
- `scripts/qa_404.py urls` → 71개 주소 생성 / 실제 71개 전부 HTTP 200
- `scripts/realty_scan.py` 키 없이 실행 → 4소스 모두 `건너뜀`, exit 0
- `scripts/sns_draft.py` → live 상품 23개로 초안 생성
- `scripts/policy_news.py` → RSS 4종 + 정부 목록 3종에서 46~52건 수집
- `backup.yml` 의 tar 묶기 로직을 같은 명령으로 실행 → 12개 파일 157KB 묶음 생성
