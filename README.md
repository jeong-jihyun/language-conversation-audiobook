# LINGOBOOK STUDIO — 따라 말하며 배우는 회화 오디오북 (PRJ-0010)

**바로 쓰기:** https://lingobook-studio.vercel.app (폰 브라우저)
**실제 폰 점검 목록:** [docs/PHONE_CHECKLIST.md](docs/PHONE_CHECKLIST.md)

문장표(상황·문장·뜻·발음·화자)를 만들고, 원어민 AI 성우로 듣고 → 따라 말하고 → 점수로 확인하는 폰용 학습 앱입니다.
필요하면 같은 문장표로 듣기용 MP3·교재 PDF도 만듭니다.

## 화면 (탭 5개)
| 탭 | 하는 일 |
|---|---|
| 홈 | 오디오북 목록, 새로 만들기, 이어서 하기 |
| 문장표 | AI 대화문 만들기(Gemini) · CSV 가져오기/내보내기 · 직접 고치기 |
| 학습 | 🎧 듣고 따라 말하기(원어민 → 자동 녹음 → 비교 듣기) · 💭 뜻 보고 말하기 · 🎯 발음 점수 · AI 성우 선택·톤·속도 |
| 기록 | 오늘 연습 · 최근 7일 · 평균 최고점 · 어려운 문장(최고 70점 미만) 복습 · 문장별 기록 |
| 내보내기 | 1. 검수 → 2. MP3·PDF(AI 성우 / 원어민 녹음 파일 / 시험용 무음) · 3. 학습 기록 백업·복원 |

## 구조
```
web/      폰 화면 (Vite + React) — Vercel
  api/generate.js    AI 대화문 (Gemini 2.5 Flash, 무료 등급)
  api/tts.js         AI 성우 음성 (Microsoft 신경망 · msedge-tts, 비공식)
  api/transcribe.js  발음 점수용 AI 받아쓰기 (폰 받아쓰기가 멈추는 폰에서만)
server/   MP3·PDF 제작 서버 (FastAPI + ffmpeg) — Render 무료, 아래 엔진을 감쌈
audiobook_builder/  제작 엔진 (명령줄로도 사용 가능, 아래 설명)
docs/     기획·설계 문서, 실제 폰 점검 목록
```
- 저장: 오디오북·점수·기록은 폰 브라우저(localStorage), 녹음은 폰(IndexedDB). 서버는 결과 파일을 30분 뒤 지웁니다.
- 비밀 값: `GEMINI_API_KEY` 는 Vercel 환경 변수에만 둡니다.

## 웹 개발·배포
```
cd web && npm install && npm run dev     # 개발
npm run build                            # 빌드 확인
```
- Vercel 프로젝트 `lingobook-studio` (Root Directory = `web`) — `main` 반영 후 운영 배포
- 제작 서버: `server/Dockerfile` 로 Render 배포 (`main` 반영 시 자동)

## 주의 (꼭 읽기)
- **AI 성우(Microsoft 신경망)는 비공식 연결**입니다. 개인 학습용으로만 쓰고 판매·재배포하지 마세요. 판매용 MP3는 직접 녹음(원어민 녹음 파일)이나 약관이 명확한 음성을 쓰세요.
- 발음 점수는 **받아쓰기 일치율**이라 실제 발음 평가와 다를 수 있습니다. 번역·발음 품질은 자동으로 확인하지 않습니다.
- 마켓 자동 등록은 하지 않고, 다른 교재의 문장을 옮기지 않습니다.

---

# 제작 엔진 (audiobook_builder) — 명령줄

문장표 CSV 한 장으로 아래를 만들어 줍니다.

1. 문장표 점검 (빈 칸, 번호·문장 중복, 너무 긴 문장)
2. 문장별 음성 + 따라 말하기 무음 간격(기본 3초) → 상황(챕터)별 mp3
3. 목차 `toc.txt` (챕터·문장 시작 시각)
4. 교재 PDF (문장·뜻·발음)
5. 상품 설명·목차 초안

번역·문장 고르기는 사람이 합니다. 윌라·크몽 등록은 하지 않습니다.

## 준비
Python 3.10+, ffmpeg, `pip install -r requirements.txt`

## 실행
```
python -m audiobook_builder check --sheet sample/sentences.csv
python -m audiobook_builder build --sheet sample/sentences.csv --out ./book --provider silent --gap 3
python -m audiobook_builder build --sheet 문장표.csv --out ./book --provider folder --recordings ./내녹음
```
- 문장표 열: `no, situation, text, meaning, pronunciation(선택)` — 쉼표가 들어간 문장은 큰따옴표로 감싸세요.
- 음성 제공자(교체 가능):
  - `silent`: **시험용 무음** (글자 수에 비례한 길이). 판매용이 아닙니다.
  - `folder`: 직접 녹음한 파일 사용 (`1.wav`, `2.mp3` …, 번호와 같은 이름)
  - `edge-tts`: 선택 설치. **비공식 도구라 상업 이용·재판매 약관 위험이 있습니다.** 판매 전에 공식 약관 확인 필수.

## 테스트
`python -m pytest -q` → 16건 = 엔진 9건 (CSV 점검, 챕터 길이·간격 계산 ±0.02초, 시작 시각, 녹음 폴더 변환, 오류 케이스, PDF 쪽수, 명령 끝까지). 음성 생성부는 가짜(무음)로 대체해서 확인했습니다. + 제작 서버 7건 (점검·제작·삭제, 녹음 파일로 제작, 빠진 녹음 안내, AI 성우 파일 약관 주의).

## 알려진 한계 (솔직하게)
- 실제 발음 품질, 번역 정확성, 마켓 심사는 확인하지 못했습니다.
- `edge-tts` 는 이 환경에서 네트워크로 실행해 보지 못했습니다 (코드만 있고 시험하지 않음).
- 교재 PDF 글꼴은 기본 한글(CID) 글꼴입니다. 일본어·중국어 문장은 `config/settings.json` 의 `pdf_font` 를 바꿔야 하고 (예: HeiseiMin-W3, STSong-Light) 그 경우도 시험하지 않았습니다.
- mp3 길이는 인코딩 때문에 계산값과 0.3초 안쪽으로 다를 수 있습니다.
