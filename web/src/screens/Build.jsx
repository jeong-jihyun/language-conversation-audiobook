import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import { health, createJob, createRecordedJob, jobStatus, fileUrl } from '../api.js'
import { listRecs, extOf } from '../recstore.js'
import Record from './Record.jsx'
import { VOICES, voiceForSpeaker, ttsUrl } from '../voices.js'
import './check.css'

const KB = (b) => b > 1e6 ? `${(b / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1e3))}KB`
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// 결과 MP3 미리듣기: 오디오 하나를 돌려 쓰고, 다른 줄을 누르면 그 파일로 바뀜
function Player({ src, name, playing, onToggle }) {
  const ref = useRef(null)
  const [t, setT] = useState({ cur: 0, dur: 0 })
  useEffect(() => { const a = ref.current; if (!a) return; if (playing) a.play().catch(() => onToggle(null)); else a.pause() }, [playing, src])   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="prob" style={{ cursor: 'default' }}>
      <button className="play" aria-label={`${name} ${playing ? '일시정지' : '재생'}`} onClick={() => onToggle(playing ? null : src)}>
        {playing ? <span className="pause" aria-hidden="true" /> : <span className="tri" aria-hidden="true" />}
      </button>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="prob-msg ellipsis">{name}</span>
        <span className="mini-bar"><span style={{ width: t.dur ? (t.cur / t.dur * 100) + '%' : 0 }} /></span>
        <span className="caption num">{mmss(t.cur)} / {t.dur ? mmss(t.dur) : '--:--'}</span>
      </span>
      <audio ref={ref} src={src} preload="metadata" onLoadedMetadata={e => setT({ cur: 0, dur: e.target.duration })}
        onTimeUpdate={e => setT({ cur: e.target.currentTime, dur: e.target.duration })} onEnded={() => onToggle(null)} />
    </div>
  )
}

// AI 성우 음성: 학습 탭에서 고른 성우·톤·속도 그대로 문장마다 받아 옴 (동시에 3개씩)
const learnPref = () => { try { return JSON.parse(localStorage.getItem('lingobook.learn.v1') || '{}') } catch { return {} } }
export function aiVoiceOf(project) {
  const p = learnPref(); const lang = project.lang || 'en'; const list = VOICES[lang] || VOICES.en
  return { lang, id: p['ai_' + lang] || list[0].id, tone: p.tone || 0, speed: p.speedPct ?? 0, name: (list.find(v => v.id === (p['ai_' + lang] || list[0].id)) || list[0]).name }
}
async function fetchAiVoices(project, onStep) {
  const { lang, id, tone, speed } = aiVoiceOf(project)
  const speakers = [...new Set(project.sentences.map(r => r.speaker).filter(Boolean))]
  const rows = project.sentences, out = {}; let done = 0, next = 0
  const one = async (r) => {
    const url = ttsUrl(voiceForSpeaker(lang, id, speakers, r.speaker), r.text, { tone, speed })
    for (let k = 0; k < 2; k++) {   // 한 번 실패하면 한 번 더
      try { const res = await fetch(url); if (res.ok) { const b = await res.blob(); if (b.size > 500) return b } } catch { /* 다시 */ }
    }
    throw new Error(`${r.no}번 문장 AI 음성을 받지 못했어요. 잠시 뒤 다시 해 주세요.`)
  }
  const worker = async () => { while (next < rows.length) { const r = rows[next++]; out[r.no] = { blob: await one(r), ext: 'mp3' }; onStep(++done, rows.length) } }
  await Promise.all([worker(), worker(), worker()])
  return out
}

const LABEL = { 'textbook.pdf': '교재 PDF', 'toc.txt': '목차', 'listing_draft.txt': '상품 설명 초안' }

// MP3·PDF 만들기: 음성(AI 성우 / 원어민 녹음 파일 / 시험용 무음) → 서버에서 챕터 MP3·교재 PDF·목차·상품 설명 초안
export default function Build({ project, goCheck, onNew, notify }) {
  const [srv, setSrv] = useState({ state: 'idle', sec: 0 })   // idle | waking | ok | error
  const [job, setJob] = useState(null)                         // { id, status, progress, step, files, error }
  const [err, setErr] = useState('')
  const [playing, setPlaying] = useState(null)   // 재생 중인 MP3 주소
  const [voice, setVoice] = useState('ai')        // ai: AI 성우 | rec: 원어민 녹음 파일 | silent: 시험용 무음
  const [aiGet, setAiGet] = useState(null)        // AI 음성 받는 중 { done, total }
  const [recCount, setRecCount] = useState(0)
  const [recording, setRecording] = useState(false)
  const [upload, setUpload] = useState(false)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])

  const wake = async () => {
    setSrv({ state: 'waking', sec: 0 })
    const t0 = Date.now(); const tick = setInterval(() => alive.current && setSrv(s => ({ ...s, sec: Math.round((Date.now() - t0) / 1000) })), 1000)
    try { const h = await health(); if (alive.current) setSrv({ state: h.ffmpeg ? 'ok' : 'error', sec: 0 }) }
    catch (e) { if (alive.current) { setSrv({ state: 'error', sec: 0 }); setErr(e.message) } }
    finally { clearInterval(tick) }
  }
  useEffect(() => { wake() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const countRecs = async () => { if (!project) return; const r = await listRecs(project.id); setRecCount(project.sentences.filter(x => r[x.no]).length) }
  useEffect(() => { countRecs() }, [project?.id, recording])   // eslint-disable-line react-hooks/exhaustive-deps

  if (!project) return (
    <section className="screen"><h1 className="h1">제작</h1>
      <div className="card empty"><p className="muted">먼저 새 오디오북을 만들어 주세요</p>
        <button className="btn btn-primary btn-block" onClick={onNew}>새 오디오북 만들기</button></div></section>)

  if (recording) return <Record project={project} back={() => setRecording(false)} notify={notify} onCount={setRecCount} />

  const passed = ['check_passed', 'building', 'completed', 'failed'].includes(project.status)
  const total = project.sentences.length
  const recReady = recCount >= total

  const start = async () => {
    setErr('')
    try {
      let id
      if (voice === 'ai') {
        setJob(null); setAiGet({ done: 0, total: project.sentences.length })
        let recs
        try { recs = await fetchAiVoices(project, (done, total) => alive.current && setAiGet({ done, total })) } finally { setAiGet(null) }
        setUpload(true)
        ;({ id } = await createRecordedJob({ rows: project.sentences, title: project.title, gap_sec: 3, provider: 'edge-tts' }, recs))
        setUpload(false)
      } else if (voice === 'rec') {
        const all = await listRecs(project.id)
        const recs = Object.fromEntries(project.sentences.filter(r => all[r.no]).map(r => [r.no, { blob: all[r.no].blob, ext: extOf(all[r.no].type) }]))
        setUpload(true); setJob(null)
        ;({ id } = await createRecordedJob({ rows: project.sentences, title: project.title, gap_sec: 3 }, recs))
        setUpload(false)
      } else {
        ;({ id } = await createJob({ rows: project.sentences, title: project.title, provider: 'silent', gap_sec: 3 }))
      }
      setJob({ id, status: 'running', progress: 0, step: '준비 중', files: [] })
      while (alive.current) {
        await new Promise(r => setTimeout(r, 1000))
        const s = await jobStatus(id)
        if (!alive.current) return
        setJob({ id, ...s })
        if (s.status !== 'running') break
      }
    } catch (e) {
      setUpload(false); setJob(null)
      setErr(e.detail?.missing ? `${e.message} (번호: ${e.detail.missing.slice(0, 10).join(', ')}${e.detail.missing.length > 10 ? ' …' : ''})` : e.message)
    }
  }

  const running = job?.status === 'running'
  return (
    <section className="screen" aria-labelledby="build-title">
      <h1 id="build-title" className="h1">MP3·PDF 만들기</h1>
      <p className="caption ellipsis">{project.title} · {project.sentences.length}문장</p>

      <div className="card row" role="status">
        <span className={`dot ${srv.state}`} aria-hidden="true" />
        <div style={{ flex: 1 }}>
          <p className="h2" style={{ fontSize: 15 }}>
            {srv.state === 'ok' ? '제작 서버 연결됨' : srv.state === 'waking' ? '제작 서버 깨우는 중…' : srv.state === 'error' ? '제작 서버에 연결하지 못했어요' : '서버 확인 전'}</p>
          <p className="caption num" style={{ margin: 0 }}>
            {srv.state === 'waking' ? `${srv.sec}초 지남 · 무료 서버라 처음엔 최대 1분 걸려요` : '무료 서버는 15분 쉬면 잠들어요'}</p>
        </div>
        {srv.state === 'error' && <button className="btn btn-secondary" style={{ minHeight: 44 }} onClick={wake}>다시</button>}
      </div>

      {!passed ? (
        <div className="card empty">
          <p className="muted">검수를 통과해야 제작할 수 있어요</p>
          <button className="btn btn-primary btn-block" onClick={goCheck}>검수하러 가기</button>
        </div>
      ) : (<>
        <div className="card">
          <p className="h2" style={{ fontSize: 15 }}>음성</p>
          <div className="voice-pick">
            <button className="choice-pill wide" aria-pressed={voice === 'ai'} onClick={() => setVoice('ai')}>AI 성우 (학습 탭과 같은 목소리)<small>{aiVoiceOf(project).name} · 바로 만들 수 있어요</small></button>
            <button className="choice-pill" aria-pressed={voice === 'rec'} onClick={() => setVoice('rec')}>원어민 녹음 파일<small className="num">{recCount}/{total} 준비됨</small></button>
            <button className="choice-pill" aria-pressed={voice === 'silent'} onClick={() => setVoice('silent')}>시험용 무음<small>소리 없음 · 길이만 확인</small></button>
          </div>
          {voice === 'rec' && <>
            <div className="progress" style={{ marginTop: 12 }}><span style={{ width: `${recCount / Math.max(1, total) * 100}%` }} /></div>
            <button className="btn btn-secondary btn-block" style={{ marginTop: 10 }} onClick={() => setRecording(true)}>
              {recReady ? '녹음 파일 확인·고치기' : recCount ? `녹음 파일 더 넣기 (${total - recCount}개 남음)` : '원어민 녹음 파일 넣기'}</button>
          </>}
          {voice === 'ai' && <p className="caption warn-line" style={{ marginBottom: 0 }}>개인 학습용으로만 쓰세요. Microsoft 음성을 비공식으로 연결한 것이라 판매·재배포하면 약관 위험이 있어요. 성우·톤·속도는 학습 탭 설정을 따라요.</p>}
          {voice === 'silent' && <p className="caption warn-line" style={{ marginBottom: 0 }}>시험용 무음은 소리가 전혀 없어요(판매용 아님). 파일 길이·순서 확인용이에요.</p>}
        </div>
        <button className="btn btn-primary btn-block" style={{ marginTop: 4 }} onClick={start}
          disabled={srv.state !== 'ok' || running || upload || !!aiGet || (voice === 'rec' && !recReady)}>
          {aiGet ? <><span className="spinner" aria-hidden="true" /> AI 음성 받는 중 {aiGet.done}/{aiGet.total}</>
            : upload ? <><span className="spinner" aria-hidden="true" /> {voice === 'ai' ? 'AI 음성 올리는 중…' : '녹음 올리는 중…'}</> : running ? <><span className="spinner" aria-hidden="true" /> 만드는 중…</>
            : voice === 'ai' ? 'AI 성우 음성으로 MP3·PDF 만들기'
            : voice === 'rec' ? (recReady ? '녹음 파일로 MP3·PDF 만들기' : `녹음 파일이 ${total - recCount}개 모자라요`) : '시험 제작 시작 (무음)'}
        </button>
      </>)}

      {aiGet && <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={aiGet.done} aria-valuemin="0" aria-valuemax={aiGet.total}><span style={{ width: `${aiGet.done / aiGet.total * 100}%` }} /></div>}
      {err && <p className="form-err" role="alert" style={{ marginTop: 10 }}>{err}</p>}

      {job && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <p className="h2" style={{ fontSize: 15 }}>{job.status === 'completed' ? '완료' : job.status === 'failed' ? '실패' : job.step}</p>
            <span className="num caption">{job.progress}%</span>
          </div>
          <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={job.progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: job.progress + '%' }} /></div>
          {job.status === 'failed' && <p className="form-err" style={{ marginTop: 8 }}>{job.error}</p>}
          {job.status === 'completed' && <>
            <ul className="plist" style={{ marginTop: 12, boxShadow: 'none', border: '1px solid var(--border)' }}>
              {job.files.map(f => f.name.endsWith('.mp3') ? (
                <li key={f.name}><Player src={fileUrl(job.id, f.name)} name={f.name.replace(/^\d+_/, '').replace(/\.mp3$/, '')}
                  playing={playing === fileUrl(job.id, f.name)} onToggle={setPlaying} /></li>
              ) : (
                <li key={f.name} className="file-row">
                  <a className="prob" href={fileUrl(job.id, f.name)} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none', flex: 1 }}>
                    <Icon name="sheet" size={20} />
                    <span style={{ flex: 1, minWidth: 0 }}><span className="prob-msg ellipsis">{LABEL[f.name] || f.name}</span><span className="caption num">{KB(f.bytes)} · 눌러서 보기</span></span>
                  </a>
                  <a className="dl" href={fileUrl(job.id, f.name, true)} aria-label={`${LABEL[f.name] || f.name} 받기`}>받기</a>
                </li>))}
            </ul>
            {job.files.some(f => f.name.endsWith('.mp3')) && voice === 'silent' && <p className="caption" style={{ marginTop: 8 }}>시험용 무음이라 ▶를 눌러도 소리 없이 시간만 흘러가요.</p>}
            <p className="caption" style={{ marginTop: 8 }}>'받기'를 누르면 폰에 저장돼요. 서버의 파일은 30분 뒤 자동으로 지워져요.</p>
          </>}
        </div>
      )}
    </section>
  )
}
