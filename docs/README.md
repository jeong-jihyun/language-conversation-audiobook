# 설계 요약 (PRJ-0010)
설계 문서 원본: https://docs.google.com/document/d/16Q26JlD0RvWm_jpaBmBAN8s4Gh3FdlfWCMRoQjOzXPg/edit
- 스택: Python + ffmpeg + reportlab, 음성 제공자는 교체 가능(silent/folder/edge-tts)
- 맡는 일: 문장표 점검, 음성+간격, 챕터 mp3, 목차, 교재 PDF, 상품 설명 초안
- 맡지 않는 일: 번역·문장 선정, 마켓 자동 등록
- 정책: TTS 상업 이용 약관은 서비스마다 다름 → 직접 녹음 또는 약관이 명확한 음성 권장

## 웹앱 (LINGOBOOK STUDIO)
- 사용법·구조·주의: 저장소 맨 위 README.md
- 실제 폰 점검 목록: [PHONE_CHECKLIST.md](PHONE_CHECKLIST.md)
- 방향 변경(2026-12-01): 판매용 제작 도구 → 학습자가 따라 말하고 연습하는 앱 (제작 기능은 내보내기 탭에 유지)
