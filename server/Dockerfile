# LINGOBOOK STUDIO 엔진 서버 (Render 무료, Docker)
# 빌드 컨텍스트는 저장소 루트 — 기존 엔진(audiobook_builder/, config/)을 그대로 씀
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server/requirements.txt server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt
COPY audiobook_builder/ audiobook_builder/
COPY config/ config/
COPY server/app.py server/app.py
ENV PYTHONUNBUFFERED=1
CMD ["sh", "-c", "uvicorn server.app:app --host 0.0.0.0 --port ${PORT:-8000}"]
