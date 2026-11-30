"""LINGOBOOK STUDIO 엔진 API — 기존 audiobook_builder 엔진을 그대로 불러 쓴다.

- 결과 파일은 폰이 받아 가면 DELETE 로 바로 지움 (남는 것도 30분 뒤 자동 삭제)
- silent 는 시험용 무음, edge-tts 는 약관 위험 → 응답에 항상 경고를 담음
- 마켓 자동 등록은 하지 않음
"""
import json
import os
import shutil
import tempfile
import threading
import time
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from audiobook_builder import audio, listing, sheet, textbook, tts
from audiobook_builder.cli import load_cfg

app = FastAPI(title="LINGOBOOK STUDIO engine", version="0.5.0")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https://lingobook-studio[a-z0-9-]*\.vercel\.app|http://localhost:\d+",
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

TTL_SEC = 30 * 60
MAX_ROWS = 2000
JOBS = {}            # id -> dict(status, progress, step, dir, files, chapters, error, created)
LOCK = threading.Lock()
WARN = {
    "silent": "silent 는 시험용 무음입니다. 판매용 음성이 아닙니다.",
    "edge-tts": "edge-tts 는 비공식 도구입니다. 판매 전 약관을 직접 확인하세요.",
}


class Row(BaseModel):
    no: str = ""
    situation: str = ""
    text: str = ""
    meaning: str = ""
    pronunciation: str = ""
    speaker: str = ""


class CheckIn(BaseModel):
    rows: list[Row] = Field(max_length=MAX_ROWS)


class JobIn(CheckIn):
    title: str = Field(default="상황별 회화 오디오북", max_length=60)
    provider: str = "silent"
    gap_sec: float = Field(default=3.0, ge=0.5, le=10)


def clean_rows(rows):
    return [{k: (v or "").strip() for k, v in r.model_dump().items()} for r in rows]


def problems_of(rows, cfg):
    return [{"line": ln, "msg": m} for ln, m in sheet.check_rows(rows, cfg["max_text_len"])]


def sweep():
    """오래된 작업 폴더 정리 (서버에 결과를 오래 두지 않음)."""
    now = time.time()
    with LOCK:
        old = [k for k, j in JOBS.items() if now - j["created"] > TTL_SEC]
        for k in old:
            shutil.rmtree(JOBS.pop(k)["dir"], ignore_errors=True)


@app.get("/health")
def health():
    return {"ok": True, "ffmpeg": bool(shutil.which("ffmpeg")), "jobs": len(JOBS)}


@app.post("/api/v1/check")
def check(body: CheckIn):
    cfg = load_cfg()
    rows = clean_rows(body.rows)
    if not rows:
        raise HTTPException(400, {"code": "EMPTY", "message": "문장이 한 줄도 없어요."})
    return {"count": len(rows), "problems": problems_of(rows, cfg)}


def run_job(jid, rows, title, provider_name, gap):
    j = JOBS[jid]
    try:
        cfg = load_cfg()
        cfg["gap_sec"], cfg["book_title"] = gap, title
        provider = tts.get_provider(provider_name, cfg)
        out = os.path.join(j["dir"], "out")
        os.makedirs(out)
        chaps = list(sheet.chapters(rows).items())
        total = len(chaps) + 2            # 챕터들 + 교재 PDF + 목차/상품 설명
        info = []
        with tempfile.TemporaryDirectory() as work:
            for i, (name, crows) in enumerate(chaps, start=1):
                j.update(step=f"{i}/{len(chaps)} 챕터 '{name}' MP3 만드는 중", progress=round((i - 1) / total * 100))
                info.append((name, crows, audio.build_chapter(i, name, crows, provider, cfg, work, out)))
        j.update(step="교재 PDF 만드는 중", progress=round(len(chaps) / total * 100))
        pages = textbook.build_pdf(os.path.join(out, "textbook.pdf"), title, [(n, r) for n, r, _ in info], cfg["pdf_font"])
        j.update(step="목차·상품 설명 만드는 중", progress=round((len(chaps) + 1) / total * 100))
        with open(os.path.join(out, "toc.txt"), "w", encoding="utf-8") as f:
            f.write(audio.toc_text(info))
        with open(os.path.join(out, "listing_draft.txt"), "w", encoding="utf-8") as f:
            f.write(listing.draft(title, info, provider_name))
        chapters = [{"name": n, "file": os.path.basename(x["mp3"]), "seconds": x["seconds"], "starts": x["starts"],
                     "nos": [r["no"] for r in rs]} for n, rs, x in info]
        files = [{"name": fn, "bytes": os.path.getsize(os.path.join(out, fn))} for fn in sorted(os.listdir(out))]
        j.update(status="completed", progress=100, step="완료", chapters=chapters, files=files, pages=pages)
    except Exception as e:  # noqa: BLE001 — 사용자에게 한국어로 알려 줌
        j.update(status="failed", step="실패", error=str(e)[:300])


@app.post("/api/v1/jobs", status_code=202)
def create_job(body: JobIn):
    sweep()
    cfg = load_cfg()
    rows = clean_rows(body.rows)
    if not rows:
        raise HTTPException(400, {"code": "EMPTY", "message": "문장이 한 줄도 없어요."})
    probs = problems_of(rows, cfg)
    if probs:
        raise HTTPException(422, {"code": "CHECK_FAILED", "message": f"검수 오류 {len(probs)}건이 있어 만들지 않았어요.", "problems": probs})
    if body.provider not in ("silent",):   # 녹음(folder)은 6단계, edge-tts 는 9단계에서 연결
        raise HTTPException(400, {"code": "PROVIDER", "message": "지금은 시험용 무음(silent)만 쓸 수 있어요."})
    with LOCK:
        if sum(1 for x in JOBS.values() if x["status"] == "running") >= 2:
            raise HTTPException(429, {"code": "BUSY", "message": "다른 제작이 진행 중이에요. 잠시 후 다시 눌러 주세요."})
        jid = uuid.uuid4().hex[:12]
        JOBS[jid] = {"status": "running", "progress": 0, "step": "준비 중", "dir": tempfile.mkdtemp(prefix="job_"),
                     "files": [], "chapters": [], "error": "", "created": time.time()}
    threading.Thread(target=run_job, args=(jid, rows, body.title, body.provider, body.gap_sec), daemon=True).start()
    return {"id": jid, "warning": WARN.get(body.provider, "")}


def get_job(jid):
    j = JOBS.get(jid)
    if not j:
        raise HTTPException(404, {"code": "NOT_FOUND", "message": "작업을 찾을 수 없어요. 서버가 재시작됐을 수 있어요. 다시 제작해 주세요."})
    return j


@app.get("/api/v1/jobs/{jid}")
def job_status(jid: str):
    j = get_job(jid)
    return {k: j[k] for k in ("status", "progress", "step", "files", "chapters", "error")} | {"pages": j.get("pages")}


@app.get("/api/v1/jobs/{jid}/files/{name}")
def job_file(jid: str, name: str, dl: int = 0):
    """기본은 바로 열기(미리듣기·미리보기), ?dl=1 이면 내려받기."""
    j = get_job(jid)
    if name not in {f["name"] for f in j["files"]}:
        raise HTTPException(404, {"code": "NO_FILE", "message": "파일이 없어요."})
    return FileResponse(os.path.join(j["dir"], "out", name), filename=name,
                        content_disposition_type="attachment" if dl else "inline")


@app.delete("/api/v1/jobs/{jid}")
def delete_job(jid: str):
    with LOCK:
        j = JOBS.pop(jid, None)
    if j:
        shutil.rmtree(j["dir"], ignore_errors=True)
    return {"deleted": bool(j)}
