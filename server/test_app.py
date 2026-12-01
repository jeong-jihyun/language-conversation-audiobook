"""서버 API 시험 (python -m pytest -q server/test_app.py)"""
import time
from fastapi.testclient import TestClient
from server.app import app

c = TestClient(app)
ROWS = [
    {"no": "1", "situation": "공항", "text": "Where is the check-in counter?", "meaning": "체크인 카운터는 어디예요?"},
    {"no": "2", "situation": "공항", "text": "I have nothing to declare.", "meaning": "신고할 물건이 없어요."},
    {"no": "3", "situation": "식당", "text": "A table for two, please.", "meaning": "두 명 자리 부탁해요.", "speaker": "MIA"},
]


def test_health():
    assert c.get("/health").json()["ok"] is True


def test_check_finds_same_problems_as_engine():
    bad = ROWS + [{"no": "1", "situation": "식당", "text": "where is the check-in counter?", "meaning": ""}]
    lines = [p["line"] for p in c.post("/api/v1/check", json={"rows": bad}).json()["problems"]]
    assert lines == [5, 5, 5]


def test_job_refuses_when_check_fails():
    r = c.post("/api/v1/jobs", json={"rows": ROWS + [{"no": "x", "situation": "", "text": "", "meaning": ""}]})
    assert r.status_code == 422 and r.json()["detail"]["code"] == "CHECK_FAILED"


def test_job_builds_and_deletes():
    r = c.post("/api/v1/jobs", json={"rows": ROWS, "title": "시험 오디오북", "gap_sec": 1})
    assert r.status_code == 202 and "시험용" in r.json()["warning"]
    jid = r.json()["id"]
    for _ in range(120):
        s = c.get(f"/api/v1/jobs/{jid}").json()
        if s["status"] != "running":
            break
        time.sleep(0.25)
    assert s["status"] == "completed", s
    names = [f["name"] for f in s["files"]]
    assert names == ["01_공항.mp3", "02_식당.mp3", "listing_draft.txt", "textbook.pdf", "toc.txt"]
    assert [ch["nos"] for ch in s["chapters"]] == [["1", "2"], ["3"]]
    toc = c.get(f"/api/v1/jobs/{jid}/files/toc.txt").text
    assert "A table for two, please." in toc
    pdf = c.get(f"/api/v1/jobs/{jid}/files/textbook.pdf")
    assert pdf.content[:4] == b"%PDF" and pdf.headers["content-disposition"].startswith("inline")
    assert c.get(f"/api/v1/jobs/{jid}/files/toc.txt?dl=1").headers["content-disposition"].startswith("attachment")
    mp3 = c.get(f"/api/v1/jobs/{jid}/files/01_공항.mp3")
    assert mp3.headers["content-type"] == "audio/mpeg" and len(mp3.content) > 1000
    assert c.delete(f"/api/v1/jobs/{jid}").json()["deleted"] is True
    assert c.get(f"/api/v1/jobs/{jid}").status_code == 404


def _tone(path, freq=440, sec=1.0, fmt="webm"):
    import subprocess
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"sine=frequency={freq}:duration={sec}", path], check=True)


def _mean_volume_db(mp3_bytes, tmp):
    import re, subprocess
    p = tmp / "o.mp3"; p.write_bytes(mp3_bytes)
    out = subprocess.run(["ffmpeg", "-i", str(p), "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.search(r"mean_volume: (-?[\d.]+) dB", out).group(1))


def test_recorded_job_has_real_sound(tmp_path):
    import json
    files = []
    for no, ext in (("1", "webm"), ("2", "m4a"), ("3", "mp3")):   # 폰마다 다른 녹음 형식
        p = tmp_path / f"{no}.{ext}"; _tone(str(p), 300 + int(no) * 100)
        files.append(("files", (p.name, p.read_bytes())))
    r = c.post("/api/v1/jobs/recorded", data={"meta": json.dumps({"rows": ROWS, "title": "녹음 시험", "gap_sec": 1})}, files=files)
    assert r.status_code == 202, r.text
    jid = r.json()["id"]
    for _ in range(120):
        s = c.get(f"/api/v1/jobs/{jid}").json()
        if s["status"] != "running":
            break
        time.sleep(0.25)
    assert s["status"] == "completed", s
    mp3 = c.get(f"/api/v1/jobs/{jid}/files/01_공항.mp3").content
    assert _mean_volume_db(mp3, tmp_path) > -40      # 무음은 -91dB 근처, 실제 소리는 훨씬 큼
    c.delete(f"/api/v1/jobs/{jid}")


def test_recorded_job_reports_missing(tmp_path):
    import json
    p = tmp_path / "1.webm"; _tone(str(p))
    r = c.post("/api/v1/jobs/recorded", data={"meta": json.dumps({"rows": ROWS})}, files=[("files", (p.name, p.read_bytes()))])
    assert r.status_code == 422 and r.json()["detail"]["missing"] == ["2", "3"]


def test_ai_voice_job_warns_terms_in_listing(tmp_path):
    """폰이 AI 성우(Microsoft 비공식) mp3 를 올리면 상품 설명 초안에 약관 주의가 들어가야 함"""
    import json
    files = []
    for no in ("1", "2", "3"):
        p = tmp_path / f"{no}.mp3"; _tone(str(p))
        files.append(("files", (p.name, p.read_bytes())))
    r = c.post("/api/v1/jobs/recorded", data={"meta": json.dumps({"rows": ROWS, "provider": "edge-tts", "gap_sec": 1})}, files=files)
    assert r.status_code == 202, r.text
    assert "비공식" in r.json()["warning"]
    jid = r.json()["id"]
    for _ in range(120):
        s = c.get(f"/api/v1/jobs/{jid}").json()
        if s["status"] != "running":
            break
        time.sleep(0.25)
    assert s["status"] == "completed", s
    txt = c.get(f"/api/v1/jobs/{jid}/files/listing_draft.txt").content.decode("utf-8")
    assert "edge-tts" in txt and "약관" in txt
    c.delete(f"/api/v1/jobs/{jid}")
