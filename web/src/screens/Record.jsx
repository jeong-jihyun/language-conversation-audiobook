import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import { listRecs, putRec, delRec } from '../recstore.js'
import './check.css'

const MAX_SEC = 20   // 한 문장 최대 20초 녹음

// 문장별 녹음: ● 녹음 → ■ 멈춤 → ▶ 들어보기 / 다시 녹음. 녹음은 폰 브라우저에만 저장
export default function Record({ project, back, notify, onCount }) {
  const rows = project.sentences
  const [recs, setRecs] = useState({})
  const [active, setActive] = useState(null)      // 녹음 중인 문장 번호
  const [sec, setSec] = useState(0)
  const [playing, setPlaying] = useState(null)
  const [err, setErr] = useState('')
  const mr = useRef(null), chunks = useRef([]), timer = useRef(null), audio = useRef(null), stream = useRef(null), fileRef = useRef(null)

  const reload = async () => { const r = await listRecs(project.id); setRecs(r); onCount?.(Object.keys(r).filter(no => rows.some(x => x.no === no)).length) }
  useEffect(() => { reload(); return () => { stopStream(); audio.current?.pause() } }, [project.id])   // eslint-disable-line react-hooks/exhaustive-deps

  const stopStream = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; clearInterval(timer.current) }

  const start = async (no) => {
    if (active) return
    setErr(''); audio.current?.pause(); setPlaying(null)
    if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return setErr('이 브라우저는 녹음을 지원하지 않아요. 크롬이나 사파리 최신 버전에서 열어 주세요.')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch { return setErr('마이크 권한이 필요해요. 주소창 옆 자물쇠 → 마이크 → 허용으로 바꿔 주세요.') }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || ''
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined)
    chunks.current = []
    rec.ondataavailable = e => e.data.size && chunks.current.push(e.data)
    rec.onstop = async () => {
      stopStream()
      const blob = new Blob(chunks.current, { type: rec.mimeType || type || 'audio/webm' })
      setActive(null)
      if (blob.size < 1500) return setErr('녹음이 너무 짧아요. 다시 눌러 녹음해 주세요.')
      try { await putRec(project.id, no, blob); await reload() } catch { setErr('폰 저장 공간이 부족해 저장하지 못했어요.') }
    }
    mr.current = rec; rec.start(); setActive(no); setSec(0)
    const t0 = Date.now()
    timer.current = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); setSec(s); if (s >= MAX_SEC) rec.stop() }, 250)
  }
  const stop = () => mr.current?.state === 'recording' && mr.current.stop()

  const play = async (no) => {
    if (playing === no) { audio.current?.pause(); return setPlaying(null) }
    const r = recs[no]; if (!r) return
    audio.current?.pause()
    const a = new Audio(URL.createObjectURL(r.blob)); audio.current = a
    a.onended = () => setPlaying(null); setPlaying(no)
    a.play().catch(() => { setPlaying(null); setErr('재생하지 못했어요. 무음 모드를 확인해 주세요.') })
  }
  const remove = async (no) => { await delRec(project.id, no); await reload() }

  // 녹음 파일 한꺼번에 올리기: 파일 이름이 문장 번호(1.m4a, 2.mp3 …)인 것만 짝지음
  const onFiles = async (e) => {
    const list = [...(e.target.files || [])]; e.target.value = ''
    const nos = new Set(rows.map(r => r.no)); let ok = 0; const skip = []
    for (const f of list) {
      const no = f.name.replace(/\.[^.]+$/, '').trim()
      if (!nos.has(no)) { skip.push(f.name); continue }
      if (f.size > 5 * 1024 * 1024) { skip.push(`${f.name}(5MB 초과)`); continue }
      await putRec(project.id, no, f); ok++
    }
    await reload()
    notify(`녹음 ${ok}개를 짝지었어요${skip.length ? `\n번호가 안 맞아 건너뜀: ${skip.slice(0, 5).join(', ')}${skip.length > 5 ? ' …' : ''}` : ''}`)
  }

  const done = rows.filter(r => recs[r.no]).length
  return (
    <section className="screen" aria-labelledby="rec-title">
      <div className="subbar">
        <button className="icon-btn" onClick={back} aria-label="만들기로 돌아가기"><Icon name="back" /></button>
        <h1 id="rec-title" className="subbar-title">원어민 녹음 파일</h1>
        <span style={{ width: 44 }} />
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="h2" style={{ fontSize: 15 }}>녹음 {done}/{rows.length}</p>
          <span className="caption num">{Math.round(done / Math.max(1, rows.length) * 100)}%</span>
        </div>
        <div className="progress" style={{ marginTop: 8 }}><span style={{ width: `${done / Math.max(1, rows.length) * 100}%` }} /></div>
        <button className="btn btn-secondary btn-block" style={{ marginTop: 12 }} onClick={() => fileRef.current.click()}>녹음 파일 한꺼번에 올리기</button>
        <p className="caption" style={{ margin: '6px 0 0' }}>파일 이름을 문장 번호로 (예: 1.m4a, 2.mp3). 녹음은 이 폰에만 저장돼요.</p>
        <input ref={fileRef} type="file" accept="audio/*" multiple hidden onChange={onFiles} />
      </div>

      {err && <p className="form-err" role="alert">{err}</p>}

      <ul className="script">
        {rows.map(r => {
          const has = !!recs[r.no], rec = active === r.no
          return (
            <li key={r.no} className={`recline ${rec ? 'on' : ''}`}>
              <span className="line-body" style={{ flex: 1 }}>
                <span className="line-sp num">#{r.no}{r.speaker ? ` · ${r.speaker}` : ''} · {r.situation}</span>
                <span className="line-tx">{r.text}</span>
                <span className="line-mn">{r.meaning}</span>
                {rec && <span className="rec-timer num">● 녹음 중 {sec}초 / 최대 {MAX_SEC}초</span>}
              </span>
              <span className="rec-btns">
                {rec ? <button className="rbtn stop" onClick={stop} aria-label={`${r.no}번 녹음 멈춤`}><span className="sq" /></button>
                  : <button className="rbtn rec" onClick={() => start(r.no)} disabled={!!active} aria-label={`${r.no}번 ${has ? '다시 ' : ''}녹음`}><span className="circ" /></button>}
                {has && !rec && <button className="rbtn" onClick={() => play(r.no)} aria-label={`${r.no}번 ${playing === r.no ? '멈춤' : '들어보기'}`}>
                  {playing === r.no ? <span className="pause dark" /> : <span className="tri dark" />}</button>}
                {has && !rec && <button className="rbtn ghost" onClick={() => remove(r.no)} aria-label={`${r.no}번 녹음 지우기`}><Icon name="trash" size={16} /></button>}
              </span>
            </li>)
        })}
      </ul>
      <p className="caption" style={{ textAlign: 'center', marginTop: 14 }}>판매용 MP3에 들어갈 원어민(성우) 음성이에요. 내 발음 연습은 학습 탭에서 하세요.</p>
    </section>
  )
}
