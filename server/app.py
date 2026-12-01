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

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

import subprocess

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
    "folder": "직접 녹음한 음성을 사용했어요. 발음·품질은 직접 들어 보고 확인하세요.",
}
MAX_FILE = 5 * 1024 * 1024      # 녹음 1개 5MB
MAX_TOTAL = 60 * 1024 * 1024    # 한 번에 60MB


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


def run_job(jid, rows, title, provider_name, gap, folder=None, label=None):
    j = JOBS[jid]
    try:
        cfg = load_cfg()
        cfg["gap_sec"], cfg["book_title"] = gap, title
        provider = tts.get_provider(provider_name, cfg, folder=folder)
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
            f.write(listing.draft(title, info, label or provider_name))
        chapters = [{"name": n, "file": os.path.basename(x["mp3"]), "seconds": x["seconds"], "starts": x["starts"],
                     "nos": [r["no"] for r in rs]} for n, rs, x in info]
        files = [{"name": fn, "bytes": os.path.getsize(os.path.join(out, fn))} for fn in sorted(os.listdir(out))]
        j.update(status="completed", progress=100, step="완료", chapters=chapters, files=files, pages=pages)
    except Exception as e:  # noqa: BLE001 — 사용자에게 한국어로 알려 줌
        j.update(status="failed", step="실패", error=str(e)[:300])


def _validate(rows):
    if not rows:
        raise HTTPException(400, {"code": "EMPTY", "message": "문장이 한 줄도 없어요."})
    probs = problems_of(rows, load_cfg())
    if probs:
        raise HTTPException(422, {"code": "CHECK_FAILED", "message": f"검수 오류 {len(probs)}건이 있어 만들지 않았어요.", "problems": probs})


def _new_job():
    with LOCK:
        if sum(1 for x in JOBS.values() if x["status"] == "running") >= 2:
            raise HTTPException(429, {"code": "BUSY", "message": "다른 제작이 진행 중이에요. 잠시 후 다시 눌러 주세요."})
        jid = uuid.uuid4().hex[:12]
        JOBS[jid] = {"status": "running", "progress": 0, "step": "준비 중", "dir": tempfile.mkdtemp(prefix="job_"),
                     "files": [], "chapters": [], "error": "", "created": time.time()}
    return jid


@app.post("/api/v1/jobs", status_code=202)
def create_job(body: JobIn):
    """시험용 무음(silent) 제작."""
    sweep()
    rows = clean_rows(body.rows)
    _validate(rows)
    if body.provider != "silent":
        raise HTTPException(400, {"code": "PROVIDER", "message": "녹음으로 만들 때는 /api/v1/jobs/recorded 를 써요."})
    jid = _new_job()
    threading.Thread(target=run_job, args=(jid, rows, body.title, "silent", body.gap_sec), daemon=True).start()
    return {"id": jid, "warning": WARN["silent"]}


@app.post("/api/v1/jobs/recorded", status_code=202)
async def create_recorded_job(meta: str = Form(...), files: list[UploadFile] = File(...)):
    """직접 녹음한 파일로 제작. 파일 이름은 '<문장 번호>.<확장자>' (webm·m4a·mp3·wav·ogg 등 ffmpeg 가 읽는 형식)."""
    sweep()
    try:
        body = JobIn.model_validate_json(meta)
    except Exception:  # noqa: BLE001
        raise HTTPException(400, {"code": "BAD_META", "message": "요청 형식이 잘못됐어요."})
    rows = clean_rows(body.rows)
    _validate(rows)
    jid = _new_job()
    j = JOBS[jid]
    rec = os.path.join(j["dir"], "rec")
    os.makedirs(rec)
    total, got = 0, set()
    try:
        cfg = load_cfg()
        for f in files:
            no = os.path.splitext(os.path.basename(f.filename or ""))[0]
            if not no.isdigit():
                continue
            data = await f.read()
            total += len(data)
            if len(data) > MAX_FILE or total > MAX_TOTAL:
                raise HTTPException(413, {"code": "TOO_LARGE", "message": f"녹음 파일이 너무 커요 ({no}번). 1개 5MB, 합계 60MB까지예요."})
            raw = os.path.join(rec, f"raw_{no}")
            with open(raw, "wb") as out:
                out.write(data)
            try:   # 폰 녹음(webm/m4a 등)을 엔진이 읽는 wav 로 변환
                tts.to_wav(raw, os.path.join(rec, f"{no}.wav"), cfg["sample_rate"])
            except subprocess.CalledProcessError:
                raise HTTPException(422, {"code": "BAD_AUDIO", "message": f"{no}번 녹음 파일을 읽지 못했어요. 다시 녹음해 주세요."})
            os.remove(raw)
            got.add(no)
        missing = [r["no"] for r in rows if r["no"] not in got]
        if missing:
            raise HTTPException(422, {"code": "MISSING_RECORDINGS", "message": f"녹음이 없는 문장 {len(missing)}개가 있어요.", "missing": missing})
    except HTTPException:
        with LOCK:
            JOBS.pop(jid, None)
        shutil.rmtree(j["dir"], ignore_errors=True)
        raise
    # 폰이 AI 성우(Microsoft 신경망·비공식) 음성을 받아 올린 경우: 상품 설명 초안에 약관 주의를 남김
    label = "edge-tts" if body.provider == "edge-tts" else "folder"
    threading.Thread(target=run_job, args=(jid, rows, body.title, "folder", body.gap_sec, rec, label), daemon=True).start()
    return {"id": jid, "warning": WARN[label]}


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
