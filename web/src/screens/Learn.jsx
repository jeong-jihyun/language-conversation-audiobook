import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import { LANGS, find } from '../store.js'
import { canSpeak, loadVoices, voicesFor, speak, stopSpeak, estimateSec } from '../speech.js'
import { useRecorder } from '../useRecorder.js'
import { putRec, getRec } from '../recstore.js'
import './learn.css'

const RATES = [0.75, 1, 1.25]
const PREF = 'lingobook.learn.v1'
const loadPref = () => { try { return JSON.parse(localStorage.getItem(PREF) || '{}') } catch { return {} } }
const savePref = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)) } catch { /* */ } }
// 학습자 녹음은 제작용 녹음과 섞이지 않게 따로 저장
const meKey = (pid) => `${pid}#me`
const NO_VOICE = '이 폰에서 원어민 음성을 재생하지 못했어요. 오른쪽 위 설정에서 목소리를 확인하거나, 폰 설정에서 해당 언어 음성을 내려받아 주세요.'

// 7단계: 듣고 따라 말하기 — ▶ 원어민(폰 내장 음성) → 따라 말할 시간(자동 녹음) → 원어민·내 녹음 비교 듣기
export default function Learn({ project, onNew, onSample, goSheet }) {
  const rows = project?.sentences ?? []
  const [i, setI] = useState(0)
  const [chap, setChap] = useState('전체')
  const [pref, setPref] = useState(loadPref)
  const [voices, setVoices] = useState([])
  const [phase, setPhase] = useState('idle')   // idle | native | follow | compare
  const [mine, setMine] = useState(null)       // 이 문장의 내 녹음 blob
  const [showMeaning, setShowMeaning] = useState(true)
  const [setOpen, setSetOpen] = useState(false)
  const rec = useRecorder()
  const audio = useRef(null)
  const cancelled = useRef(false)

  const lang = project?.lang || 'en'
  const langVoices = voicesFor(voices, lang)
  const voice = langVoices.find(v => v.voiceURI === pref[lang]) || langVoices[0]
  const rate = pref.rate || 1

  const chapters = ['전체', ...new Set(rows.map(r => r.situation).filter(Boolean))]
  const list = chap === '전체' ? rows : rows.filter(r => r.situation === chap)
  const row = list[Math.min(i, Math.max(0, list.length - 1))]

  useEffect(() => { loadVoices().then(setVoices) }, [])
  useEffect(() => { setI(0) }, [chap, project?.id])
  // 문장이 바뀌면 진행 중이던 재생·녹음을 멈추고 내 녹음을 불러옴
  useEffect(() => {
    stopAll(); setPhase('idle'); setMine(null)
    if (project && row) getRec(meKey(project.id), row.no).then(r => setMine(r?.blob || null)).catch(() => {})
  }, [project?.id, row?.no])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopAll(), [])   // eslint-disable-line react-hooks/exhaustive-deps

  function stopAll() { cancelled.current = true; stopSpeak(); audio.current?.pause(); rec.stop() }
  const updPref = (p) => { const n = { ...pref, ...p }; setPref(n); savePref(n) }

  if (!project) return (
    <section className="screen"><h1 className="h1">학습</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="mic" size={30} /></div>
        <p className="muted">먼저 새 오디오북을 만들어 주세요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onNew}>새 오디오북 만들기</button></div></section>)
  if (!rows.length) return (
    <section className="screen"><h1 className="h1">학습</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="sheet" size={30} /></div>
        <p className="muted">연습할 문장이 없어요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onSample}>예시 문장으로 바로 연습해 보기</button>
        <button className="btn btn-secondary btn-block" style={{ marginTop: 8 }} onClick={goSheet}>문장표 채우러 가기</button></div></section>)

  const playNative = () => speak(row.text, { lang, voice, rate })
  const playMine = () => new Promise(res => {
    if (!mine) return res()
    audio.current?.pause()
    const a = new Audio(URL.createObjectURL(mine)); audio.current = a
    a.onended = res; a.onerror = res; a.play().catch(res)
  })

  // 따라 말하기: 원어민 → 바로 내 녹음(문장 길이에 맞춰 자동 멈춤) → 비교 단계
  const follow = async () => {
    stopAll(); cancelled.current = false
    setPhase('native'); const ok0 = await playNative()
    if (cancelled.current) return
    if (!ok0) { setPhase('idle'); return rec.setErr(NO_VOICE) }
    setPhase('follow')
    const ok = await rec.start(estimateSec(row.text) / Math.min(rate, 1) + 1.5, async (blob) => {
      setMine(blob); setPhase('compare')
      try { await putRec(meKey(project.id), row.no, blob) } catch { /* 저장 실패해도 이번 비교는 가능 */ }
    })
    if (!ok) setPhase('idle')
  }
  const listen = async () => { stopAll(); cancelled.current = false; rec.setErr(''); setPhase('native'); const ok = await playNative(); if (!ok) rec.setErr(NO_VOICE); if (!cancelled.current) setPhase(mine ? 'compare' : 'idle') }
  const both = async () => { stopAll(); cancelled.current = false; setPhase('native'); await playNative(); if (cancelled.current) return; await new Promise(r => setTimeout(r, 300)); setPhase('mine'); await playMine(); if (!cancelled.current) setPhase('compare') }
  const onlyMine = async () => { stopAll(); cancelled.current = false; setPhase('mine'); await playMine(); if (!cancelled.current) setPhase('compare') }

  const idx = list.indexOf(row)
  const go = (d) => setI(Math.max(0, Math.min(list.length - 1, idx + d)))
  const busy = phase === 'native' || phase === 'follow' || phase === 'mine'
  const recMax = estimateSec(row.text) / Math.min(rate, 1) + 1.5

  return (
    <section className="screen" aria-labelledby="learn-title">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 id="learn-title" className="h1">학습</h1>
        <button className="icon-btn" aria-label="음성 설정" aria-expanded={setOpen} onClick={() => setSetOpen(!setOpen)}><Icon name="tune" /></button>
      </div>
      <p className="caption ellipsis">{project.title} · {find(LANGS, lang)?.label}</p>

      {setOpen && (
        <div className="card">
          <p className="label" style={{ marginTop: 0 }}>원어민 목소리 (이 폰에 들어 있는 음성)</p>
          {langVoices.length
            ? <select className="select" value={voice?.voiceURI} onChange={e => updPref({ [lang]: e.target.value })}>
                {langVoices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}</select>
            : <p className="caption warn-line">이 폰에 {find(LANGS, lang)?.label} 음성이 없어요. 폰 설정 → 언어 → 텍스트 음성 변환(음성 출력)에서 {find(LANGS, lang)?.label} 음성을 내려받으면 더 자연스러워요.</p>}
          <p className="label">속도</p>
          <div className="seg">{RATES.map(r => <button key={r} type="button" className="choice-pill" aria-pressed={rate === r} onClick={() => updPref({ rate: r })}>{r}배</button>)}</div>
        </div>
      )}

      {!canSpeak() && <p className="caption warn-line">이 브라우저는 음성 읽기를 지원하지 않아요. 크롬이나 사파리에서 열어 주세요.</p>}

      <div className="chips-scroll" style={{ marginTop: 10 }}>
        {chapters.map(c => <button key={c} type="button" className="choice-pill sm" aria-pressed={chap === c} onClick={() => setChap(c)}>{c}</button>)}
      </div>

      <div className="learn-card card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="line-sp num">#{row.no}{row.speaker ? ` · ${row.speaker}` : ''}</span>
          <span className="caption num">{idx + 1} / {list.length}</span>
        </div>
        <div className="progress" style={{ height: 4, margin: '8px 0 14px' }}><span style={{ width: `${(idx + 1) / list.length * 100}%` }} /></div>
        <p className="learn-text" lang={lang}>{row.text}</p>
        {row.pronunciation && <p className="caption" style={{ margin: '4px 0 0' }}>{row.pronunciation}</p>}
        <button className="meaning-toggle" onClick={() => setShowMeaning(!showMeaning)} aria-pressed={showMeaning}>
          {showMeaning ? row.meaning : '뜻 보기'}
        </button>

        <div className={`stage ${phase}`} role="status" aria-live="polite">
          {phase === 'native' && <><span className="wave" aria-hidden="true"><i /><i /><i /><i /></span> 원어민 음성 듣는 중…</>}
          {phase === 'follow' && <>
            <span className="rec-dot" aria-hidden="true" /> 지금 따라 말해 보세요
            <span className="count-bar"><span style={{ width: `${Math.min(100, rec.sec / recMax * 100)}%` }} /></span>
          </>}
          {phase === 'mine' && <><span className="wave mine" aria-hidden="true"><i /><i /><i /><i /></span> 내 녹음 듣는 중…</>}
          {phase === 'compare' && <>비교해 들어 보세요 · 다시 하려면 '따라 말하기'</>}
          {phase === 'idle' && <>{mine ? '지난 녹음이 있어요 · 비교해 들어 보세요' : "'따라 말하기'를 누르면 듣고 → 바로 녹음돼요"}</>}
        </div>

        <button className="btn btn-primary btn-block" onClick={phase === 'follow' ? rec.stop : follow} disabled={phase === 'native' || phase === 'mine'}>
          {phase === 'follow' ? '■ 녹음 끝내기' : <><Icon name="mic" size={18} /> 따라 말하기</>}
        </button>
        <div className="learn-btns">
          <button className="tool" onClick={listen} disabled={busy}><span className="tri dark" aria-hidden="true" />원어민</button>
          <button className="tool" onClick={onlyMine} disabled={busy || !mine}><span className="tri dark" aria-hidden="true" />내 녹음</button>
          <button className="tool" onClick={both} disabled={busy || !mine}>⇄ 번갈아</button>
        </div>
        {rec.err && <p className="form-err" role="alert" style={{ marginTop: 10 }}>{rec.err}</p>}
      </div>

      <div className="row" style={{ gap: 10, marginTop: 4 }}>
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => go(-1)} disabled={idx === 0}>‹ 이전</button>
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => go(1)} disabled={idx === list.length - 1}>다음 ›</button>
      </div>
      <p className="caption" style={{ textAlign: 'center', marginTop: 12 }}>원어민 음성은 이 폰에 들어 있는 음성이라 폰마다 목소리가 달라요 · 내 녹음은 이 폰에만 저장돼요</p>
    </section>
  )
}
