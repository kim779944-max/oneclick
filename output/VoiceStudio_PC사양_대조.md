# VoiceStudio — PC 사양 대조 · 설치 지시서 (429 · 2026-12-08)

> 이번 회차에는 **설치·모델 다운로드·결제를 하지 않았습니다.** 아래는 대표님 승인용 자료입니다.

## 1. 저장소 확인 결과 — 지시서 주소가 지금은 없습니다
- 지시서의 `github.com/debpalash/VoiceStudio` 는 **현재 404**입니다(계정 `debpalash` 자체가 GitHub API에서 Not Found, 2026-12-08 01:4x 확인).
- 같은 이름 저장소 중 근거가 있는 것:

| 저장소 | 성격 | 판단 |
|---|---|---|
| `VoiceStudio-Labs/VoiceStudio` | 소개문에 **"VoiceStudio Official Mirror. Until @debpalash/VoiceStudio back"** · ★182 · 2026-12-07 갱신 · AGPL-3.0 | **이것을 기준으로 대조함** (공식 미러라고 스스로 밝힘) |
| `Boltdiaqueduct/VoiceStudio-Local` | "Unofficial fork — not affiliated" · 미리 빌드된 exe 배포 | **쓰지 말 것** — 비공식 실행 파일은 안을 검증할 수 없음 |
| 그 밖의 `voicestudio-zh`·`hyqskevin/VoiceStudio` 등 | 이름만 같은 다른 프로젝트 | 해당 없음 |

➡ **대표님 확인 필요 ①**: 기준 저장소를 `VoiceStudio-Labs/VoiceStudio`(공식 미러)로 해도 되는지.

## 2. 요구 사항 (공식 미러 README·docs 기준)

| 항목 | README에 적힌 내용 | 비고 |
|---|---|---|
| 운영체제 | Windows 10/11 x64 · NVIDIA CUDA · AMD ROCm(선택) · CPU | Windows 설치 파일(EXE) 또는 PowerShell 설치 스크립트 |
| GPU / VRAM | NVIDIA CUDA 지원. 엔진마다 필요한 VRAM을 앱이 선언하고, 모자라면 시스템 RAM으로 넘쳐 **CPU급으로 느려짐**. 동시 작업은 여유 VRAM 5GB당 1개 | 엔진별 정확한 VRAM 수치는 README에 없음 → 앱의 Model Manager가 다운로드 전에 표시 |
| CPU만 | "No GPU? fully usable on the CPU, just slower" | |
| RAM | 32GB 이상이면 여러 엔진을 동시에 띄워 둘 수 있다고 안내(`OMNIVOICE_SINGLE_ENGINE_RESIDENT=0`) | 최소 RAM 수치는 명시 없음 |
| 디스크 | 모델 크기는 카탈로그에 표시, **다운로드 크기 + 2GB 여유** 필요 | |
| 파이썬 | 설치본에 백엔드 포함(사용자 설치 불필요). 개발용은 `bun run setup:api` 로 파이썬 환경 생성 | 정확한 파이썬 버전은 README에 없음(미확인) |
| 라이선스 | 앱 코드 **AGPL-3.0**(상업 사용 가능, 단 AGPL 조건). 별도 유료 상업 라이선스 있음 | **기본 모델(OmniVoice) 가중치는 CC-BY-NC = 비상업용** — 손님 작업·광고에 쓰려면 모델마다 라이선스 확인 필수 |

## 3. 이 PC 실측 (2026-12-08)

| 항목 | 실측값 | 측정 방법 |
|---|---|---|
| OS | Windows 10 Pro 10.0.19045 | ComputerInfo |
| CPU | Intel Core i5-9400F @ 2.90GHz · 6코어/6스레드 | 레지스트리 |
| RAM | 32.0GB (사용 가능 20.8GB) | ComputerInfo |
| GPU | **NVIDIA GeForce RTX 2060 · VRAM 6GB** · 드라이버 560.94 · CUDA 12.6 | `nvidia-smi` |
| 디스크 | C: 여유 295.2GB / 전체 476.3GB | DriveInfo |
| 파이썬 | 3.12.10 (설치본 사용 시 불필요) | `python --version` |
| CUDA 툴킷(nvcc) | 없음 — 설치본은 런타임을 포함하므로 보통 불필요 | |

> 참고: 이 PC는 WMI(`systeminfo`·`wmic`)가 "잘못된 클래스" 오류로 막혀 있어 다른 방법으로 쟀습니다.

## 4. 대조 결과

| 항목 | 판정 | 설명 |
|---|---|---|
| OS | ✅ 맞음 | Windows 10 x64 지원 |
| GPU | ⚠ 돌아가지만 빠듯함 | RTX 2060 6GB: 가벼운 엔진은 GPU로 가능. 큰 엔진은 VRAM이 모자라 RAM으로 넘쳐 느려질 수 있음. 동시 작업 1개만(자동) |
| RAM | ✅ 넉넉함 | 32GB — 엔진 여러 개를 띄워 둘 수 있는 수준 |
| 디스크 | ✅ 넉넉함 | 295GB 여유. 모델 몇 개(수 GB~수십 GB)는 충분 |
| 라이선스 | ⚠ 주의 | 기본 모델은 **비상업용** — 상품·광고 음성에 쓰기 전 모델별 확인 |

## 5. 설치 지시서 (대표님 승인 후 실행)
1. 공식 미러의 **Releases 최신판 Windows 설치 파일**을 받는다(비공식 포크 exe 금지). PowerShell 한 줄 설치(`irm … | iex`)는 스크립트를 먼저 열어 내용을 확인한 뒤에만 쓴다.
2. 첫 실행 때 Model Manager에서 **표시된 VRAM이 6GB 이하인 모델**부터 1개만 받는다(다운로드 크기 + 2GB 여유 확인).
3. 설정 → Performance & Device 에서 "생성 후 RAM으로 내리기(Offload)"를 켜 VRAM 부족 충돌을 줄인다.
4. 상업적으로 쓸 음성은 **모델 라이선스가 상업 허용인지** Model Manager에서 확인하고 기록한다.
5. 설치 뒤 시험: 한국어 문장 1개 생성 → 시간·VRAM 사용량을 적어 이 문서 6장에 추가.

## 6. 대표님 확인 필요
- ① 기준 저장소를 공식 미러(`VoiceStudio-Labs/VoiceStudio`)로 할지
- ② 설치·모델 다운로드 진행 승인(무료, 디스크 수~수십 GB 사용)
