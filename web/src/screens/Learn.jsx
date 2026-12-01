import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import { LANGS, find } from '../store.js'
import { canSpeak, loadVoices, voicesFor, speak, stopSpeak, estimateSec } from '../speech.js'
import { useRecorder } from '../useRecorder.js'
import { putRec, getRec } from '../recstore.js'
import { VOICES, voiceForSpeaker, ttsUrl, SAMPLE_TEXT } from '../voices.js'
import { useListen } from '../useListen.js'
import { recordWav } from '../wavRecorder.js'
import { bestOf, scoreLabel, saveScore, loadScores, logFollow, HARD } from '../score.js'
import './learn.css'

const PREF = 'lingobook.learn.v1'
const loadPref = () => { try { return JSON.parse(localStorage.getItem(PREF) || '{}') } catch { return {} } }
const savePref = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)) } catch { /* */ } }
// 학습자 녹음은 제작용 녹음과 섞이지 않게 따로 저장
const meKey = (pid) => `${pid}#me`
export const HARD_CHIP = '★ 어려운 문장'
const NO_VOICE = '이 폰에서 원어민 음성을 재생하지 못했어요. 오른쪽 위 설정에서 목소리를 확인하거나, 폰 설정에서 해당 언어 음성을 내려받아 주세요.'

// 7단계: 듣고 따라 말하기 — ▶ 원어민(폰 내장 음성) → 따라 말할 시간(자동 녹음) → 원어민·내 녹음 비교 듣기
// 9단계: 뜻 보고 말하기(문장을 가리고 뜻만 보고 말함) · 어려운 문장 복습
export default function Learn({ project, onNew, onSample, goSheet, start }) {
  const rows = project?.sentences ?? []
  const [i, setI] = useState(0)
  const [chap, setChap] = useState('전체')
  const [pref, setPref] = useState(loadPref)
  const [voices, setVoices] = useState([])
  const [phase, setPhase] = useState('idle')   // idle | native | follow | compare
  const [mine, setMine] = useState(null)       // 이 문장의 내 녹음 blob
  const [showMeaning, setShowMeaning] = useState(true)
  const [setOpen, setSetOpen] = useState(false)
  const [aiFail, setAiFail] = useState(false)   // AI 성우가 안 돼서 폰 음성으로 바꿨는지
  const [switched, setSwitched] = useState(false) // 받아쓰기 멈춤 → AI 채점으로 바꿨는지
  const rec = useRecorder()
  const ear = useListen()
  const [result, setResult] = useState(null)   // 발음 점수 결과 { score, words, heard }
  const [aiRec, setAiRec] = useState(null)      // AI 채점 녹음 중 { sec, max } | 'wait'
  const aiStop = useRef({ stopped: false })
  const [best, setBest] = useState(null)
  const [revealed, setRevealed] = useState(false) // 뜻 보고 말하기: 정답 문장을 보여 줬는지
  const [hardNos, setHardNos] = useState([])      // 복습 시작 때의 어려운 문장 번호 (연습 중 목록이 바뀌지 않게 고정)
  const pendingNo = useRef(null)
  const audio = useRef(null)
  const cancelled = useRef(false)
  const lastDur = useRef(0)

  const lang = project?.lang || 'en'
  const langVoices = voicesFor(voices, lang)
  const voice = langVoices.find(v => v.voiceURI === pref[lang]) || langVoices[0]
  const speedPct = pref.speedPct ?? 0                 // 속도 보정(%) -30~+20 (명상 앱과 같은 범위)
  const rate = 1 + speedPct / 100                     // 폰 음성용 배속
  const mode = pref.mode || 'ai'                         // ai: AI 성우(기본) | device: 폰 음성
  const aiList = VOICES[lang] || VOICES.en
  const aiId = pref['ai_' + lang] || aiList[0].id
  const tone = pref.tone || 0
  const speakers = [...new Set(rows.map(r => r.speaker).filter(Boolean))]

  const practice = pref.practice || 'follow'          // follow: 듣고 따라 말하기 | recall: 뜻 보고 말하기
  const recall = practice === 'recall'
  const hardNow = () => { const s = loadScores()[project?.id] || {}; return rows.filter(r => s[r.no]?.tries && s[r.no].best < HARD).map(r => r.no) }
  const chapters = ['전체', ...new Set(rows.map(r => r.situation).filter(Boolean))]
  if (chap === HARD_CHIP || hardNow().length) chapters.push(HARD_CHIP)
  const list = chap === '전체' ? rows : chap === HARD_CHIP ? rows.filter(r => hardNos.includes(r.no)) : rows.filter(r => r.situation === chap)
  const row = list[Math.min(i, Math.max(0, list.length - 1))]

  useEffect(() => { loadVoices().then(setVoices) }, [])
  const pickChap = (c) => { if (c === HARD_CHIP) setHardNos(hardNow()); setChap(c) }
  // 기록 탭에서 넘어올 때: 어려운 문장 복습 또는 특정 문장 바로 열기
  useEffect(() => { if (start) { pendingNo.current = start.no ?? null; pickChap(start.chap || '전체') } }, [start?.n])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const no = pendingNo.current; pendingNo.current = null
    const l = chap === '전체' ? rows : chap === HARD_CHIP ? rows.filter(r => hardNos.includes(r.no)) : rows.filter(r => r.situation === chap)
    setI(no != null ? Math.max(0, l.findIndex(r => r.no === no)) : 0)
  }, [chap, hardNos, project?.id])   // eslint-disable-line react-hooks/exhaustive-deps
  // 문장이 바뀌면 진행 중이던 재생·녹음을 멈추고 내 녹음을 불러옴
  useEffect(() => {
    stopAll(); setPhase('idle'); setMine(null); setResult(null); setRevealed(false)
    if (project && row) setBest(loadScores()[project.id]?.[row.no]?.best ?? null)
    if (project && row) getRec(meKey(project.id), row.no).then(r => setMine(r?.blob || null)).catch(() => {})
  }, [project?.id, row?.no, practice])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopAll(), [])   // eslint-disable-line react-hooks/exhaustive-deps

  function stopAll() { cancelled.current = true; stopSpeak(); audio.current?.pause(); rec.stop(); ear.stop() }
  const [sampling, setSampling] = useState(null)
  const sample = (v) => {
    stopAll()
    if (sampling === v.id) return setSampling(null)
    const a = new Audio(ttsUrl(v, SAMPLE_TEXT[lang] || SAMPLE_TEXT.en, { tone, speed: speedPct })); audio.current = a
    setSampling(v.id); a.onended = a.onerror = () => setSampling(null); a.play().catch(() => setSampling(null))
  }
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

  // 원어민 음성: AI 성우 → 실패하면 폰 음성으로 자동 전환
  const playAi = (r = row) => new Promise(res => {
    const v = voiceForSpeaker(lang, aiId, speakers, r.speaker)
    audio.current?.pause()
    const a = new Audio(ttsUrl(v, r.text, { tone, speed: speedPct })); audio.current = a
    const t = setTimeout(() => res(false), 20000)
    a.onloadedmetadata = () => { lastDur.current = a.duration || 0 }
    a.onended = () => { clearTimeout(t); res(true) }
    a.onerror = () => { clearTimeout(t); res(false) }
    a.play().catch(() => { clearTimeout(t); res(false) })
  })
  const playNative = async () => {
    if (mode === 'ai') {
      const ok = await playAi()
      if (ok) setAiFail(false)
      if (ok || cancelled.current) return ok
      setAiFail(true)
    }
    lastDur.current = 0
    return speak(row.text, { lang, voice, rate })
  }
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
    const ok = await rec.start((lastDur.current || estimateSec(row.text) / Math.min(rate, 1)) + 1.5, async (blob) => {
      setMine(blob); setPhase('compare'); logFollow(project.id, row.no)
      try { await putRec(meKey(project.id), row.no, blob) } catch { /* 저장 실패해도 이번 비교는 가능 */ }
    })
    if (!ok) setPhase('idle')
  }
  const listen = async () => { stopAll(); cancelled.current = false; rec.setErr(''); setPhase('native'); const ok = await playNative(); if (!ok) rec.setErr(NO_VOICE); if (!cancelled.current) setPhase(mine ? 'compare' : 'idle') }
  const both = async () => { stopAll(); cancelled.current = false; setPhase('native'); await playNative(); if (cancelled.current) return; await new Promise(r => setTimeout(r, 300)); setPhase('mine'); await playMine(); if (!cancelled.current) setPhase('compare') }
  const onlyMine = async () => { stopAll(); cancelled.current = false; setPhase('mine'); await playMine(); if (!cancelled.current) setPhase('compare') }

  // 발음 점수: 폰 받아쓰기 → (멈추거나 지원 안 하면) AI 받아쓰기로 자동 전환 → 원래 문장과 비교 → 최고 점수 저장
  const scoreMode = pref.scoreMode || 'device'
  const finishScore = (cands) => {
    const r = bestOf(row.text, cands, lang)
    setResult(r); setBest(saveScore(project.id, row.no, r.score, recall).best); setRevealed(true)
  }
  const scoreByAi = async (again) => {
    setPhase('score'); aiStop.current = { stopped: false }
    const max = (lastDur.current || estimateSec(row.text)) + 2.5
    let wav
    try { wav = await recordWav({ maxSec: max, signal: aiStop.current, onTick: (sec) => setAiRec({ sec, max }) }) }
    catch { setAiRec(null); setPhase('idle'); return rec.setErr('마이크 권한이 필요해요. 주소창 옆 자물쇠 → 마이크 → 허용으로 바꿔 주세요.') }
    setAiRec('wait')
    try {
      const r = await fetch(`/api/transcribe?lang=${lang}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.message || `오류 ${r.status}`)
      if (!d.text) throw new Error('말소리가 들리지 않았어요. 다시 눌러 또렷하게 말해 주세요.')
      finishScore([d.text])
    } catch (e) { rec.setErr(e.message === 'Failed to fetch' ? '인터넷 연결을 확인해 주세요.' : e.message) }
    finally { setAiRec(null); setPhase('idle'); setSwitched(false) }
    if (again) rec.setErr('')
  }
  const scoreIt = async () => {
    if (phase === 'score') { if (aiRec && aiRec !== 'wait') aiStop.current.stopped = true; else ear.stop(); return }
    stopAll(); cancelled.current = false; setResult(null); rec.setErr('')
    if (scoreMode === 'ai') return scoreByAi()
    setPhase('score')
    const cands = await ear.listen(lang, estimateSec(row.text) + 6)
    if (cands === 'HANG') {   // 이 폰은 받아쓰기가 응답하지 않음 → 앞으로 AI 채점
      updPref({ scoreMode: 'ai' }); setSwitched(true)
      return scoreByAi(true)
    }
    setPhase('idle')
    if (cands) finishScore(cands)
  }
  const idx = list.indexOf(row)
  const go = (d) => setI(Math.max(0, Math.min(list.length - 1, idx + d)))
  const reveal = () => { setRevealed(true); listen() }
  const busy = phase === 'native' || phase === 'follow' || phase === 'mine' || phase === 'score'
  const recMax = (lastDur.current || estimateSec(row.text) / Math.min(rate, 1)) + 1.5

  return (
    <section className="screen" aria-labelledby="learn-title">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 id="learn-title" className="h1">학습</h1>
        <button className="icon-btn" aria-label="음성 설정" aria-expanded={setOpen} onClick={() => setSetOpen(!setOpen)}><Icon name="tune" /></button>
      </div>
      <p className="caption ellipsis">{project.title} · {find(LANGS, lang)?.label}</p>

      {setOpen && (
        <div className="card">
          <div className="seg seg2">
            <button type="button" className="choice-pill sm" aria-pressed={mode === 'ai'} onClick={() => { updPref({ mode: 'ai' }); setAiFail(false) }}>AI 성우</button>
            <button type="button" className="choice-pill sm" aria-pressed={mode === 'device'} onClick={() => updPref({ mode: 'device' })}>폰 음성</button>
          </div>
          {mode === 'ai' ? <>
            <p className="label">성우 {speakers.length > 1 && <span className="opt">· 대화의 다음 화자는 다른 성별 성우가 자동으로 읽어요</span>}</p>
            <div className="voice-grid">
              {aiList.map(v => (
                <div key={v.id} className="voice-card" aria-pressed={aiId === v.id} role="radio" aria-checked={aiId === v.id} tabIndex={0}
                  onClick={() => updPref({ ['ai_' + lang]: v.id })} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && updPref({ ['ai_' + lang]: v.id })}>
                  <span className={`vava ${v.gender}`} aria-hidden="true">{v.name[0]}</span>
                  <span style={{ minWidth: 0, flex: 1 }}><b>{v.name}</b><span className="caption vdesc">{v.gender === 'female' ? '여' : '남'} · {v.desc}</span></span>
                  <button type="button" className="vplay" aria-label={`${v.name} 목소리 ${sampling === v.id ? '멈춤' : '들어 보기'}`} onClick={e => { e.stopPropagation(); sample(v) }}>
                    {sampling === v.id ? <span className="pause dark" /> : <span className="tri dark" />}</button>
                </div>))}
            </div>
            <div className="slider-row"><span className="label">톤 (높낮이)</span><b className="num">{tone > 0 ? `+${tone}` : tone}</b></div>
            <input className="range" type="range" min="-10" max="10" step="1" value={tone} onChange={e => updPref({ tone: Number(e.target.value) })} aria-label="톤" />
            <div className="slider-ends caption"><span>낮게</span><span>높게</span></div>
          </> : <>
            <p className="label">폰 목소리 (이 폰에 들어 있는 음성)</p>
            {langVoices.length
              ? <select className="select" value={voice?.voiceURI} onChange={e => updPref({ [lang]: e.target.value })}>
                  {langVoices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}</select>
              : <p className="caption warn-line">이 폰에 {find(LANGS, lang)?.label} 음성이 없어요. 폰 설정 → 언어 → 텍스트 음성 변환에서 내려받을 수 있어요.</p>}
          </>}
          <div className="slider-row"><span className="label">말하는 속도</span><b className="num">{speedPct > 0 ? `+${speedPct}` : speedPct}%</b></div>
          <input className="range" type="range" min="-30" max="20" step="2" value={speedPct} onChange={e => updPref({ speedPct: Number(e.target.value) })} aria-label="말하는 속도" />
          <div className="slider-ends caption"><span>느리게</span><span>빠르게</span></div>
          {(tone !== 0 || speedPct !== 0) && <button type="button" className="btn btn-text btn-block" onClick={() => updPref({ tone: 0, speedPct: 0 })}>톤·속도 처음 값으로</button>}
          {mode === 'ai' && <button type="button" className="btn btn-secondary btn-block" style={{ marginTop: 8 }} onClick={listen}>지금 문장을 이 설정으로 들어 보기</button>}
        </div>
      )}
      {mode === 'ai' && aiFail && <p className="caption warn-line">AI 성우에 연결하지 못해 폰 음성으로 읽었어요. 잠시 후 다시 시도돼요.</p>}

      {!canSpeak() && <p className="caption warn-line">이 브라우저는 음성 읽기를 지원하지 않아요. 크롬이나 사파리에서 열어 주세요.</p>}

      <div className="chips-scroll" style={{ marginTop: 10 }}>
        {chapters.map(c => <button key={c} type="button" className="choice-pill sm" aria-pressed={chap === c} onClick={() => pickChap(c)}>{c}</button>)}
      </div>

      <div className="seg seg2 practice-seg" role="group" aria-label="연습 방법">
        <button type="button" className="choice-pill sm" aria-pressed={!recall} onClick={() => updPref({ practice: 'follow' })}>🎧 따라 말하기</button>
        <button type="button" className="choice-pill sm" aria-pressed={recall} onClick={() => updPref({ practice: 'recall' })}>💭 뜻 보고 말하기</button>
      </div>
      {chap === HARD_CHIP && <p className="caption" style={{ margin: '0 0 8px' }}>최고 점수 {HARD}점 미만인 문장만 모았어요 · {HARD}점 넘기면 다음 복습부터 빠져요</p>}

      <div className="learn-card card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="line-sp num">#{row.no}{row.speaker ? ` · ${row.speaker}` : ''}{mode === 'ai' ? ` · 🎙 ${voiceForSpeaker(lang, aiId, speakers, row.speaker).name}` : ''}</span>
          <span className="caption num">{idx + 1} / {list.length}</span>
        </div>
        <div className="progress" style={{ height: 4, margin: '8px 0 14px' }}><span style={{ width: `${(idx + 1) / list.length * 100}%` }} /></div>
        {recall ? <>
          <p className="recall-label caption">이 뜻을 {find(LANGS, lang)?.label}로 말해 보세요</p>
          <p className="recall-meaning">{row.meaning || '(뜻이 비어 있어요 · 문장표에서 뜻을 채워 주세요)'}</p>
          {revealed
            ? <div className="recall-answer"><p className="learn-text" lang={lang}>{row.text}</p>
                {row.pronunciation && <p className="caption" style={{ margin: '4px 0 0' }}>{row.pronunciation}</p>}</div>
            : <button type="button" className="recall-hidden" onClick={() => setRevealed(true)} aria-label="정답 문장 보기">정답은 말한 뒤에 보여요 · 눌러서 먼저 보기</button>}
        </> : <>
          <p className="learn-text" lang={lang}>{row.text}</p>
          {row.pronunciation && <p className="caption" style={{ margin: '4px 0 0' }}>{row.pronunciation}</p>}
          <button className="meaning-toggle" onClick={() => setShowMeaning(!showMeaning)} aria-pressed={showMeaning}>
            {showMeaning ? row.meaning : '뜻 보기'}
          </button>
        </>}

        <div className={`stage ${phase}`} role="status" aria-live="polite">
          {phase === 'native' && <><span className="wave" aria-hidden="true"><i /><i /><i /><i /></span> 원어민 음성 듣는 중…</>}
          {phase === 'follow' && <>
            <span className="rec-dot" aria-hidden="true" /> 지금 따라 말해 보세요
            <span className="count-bar"><span style={{ width: `${Math.min(100, rec.sec / recMax * 100)}%` }} /></span>
          </>}
          {phase === 'mine' && <><span className="wave mine" aria-hidden="true"><i /><i /><i /><i /></span> 내 녹음 듣는 중…</>}
          {phase === 'score' && aiRec === 'wait' && <><span className="wave" aria-hidden="true"><i /><i /><i /><i /></span> AI가 받아쓰는 중…</>}
          {phase === 'score' && aiRec && aiRec !== 'wait' && <>
            <span className="rec-dot" aria-hidden="true" /> {switched ? '이 폰은 받아쓰기가 멈춰서 AI가 들어요 · 다시 말해 주세요' : '말해 보세요 · AI가 들어요'}
            <span className="count-bar"><span style={{ width: `${Math.min(100, aiRec.sec / aiRec.max * 100)}%` }} /></span></>}
          {phase === 'score' && !aiRec && <><span className="rec-dot" aria-hidden="true" /> 듣고 있어요 · 문장을 말해 보세요{ear.interim && <span className="interim">“{ear.interim}”</span>}</>}
          {phase === 'compare' && <>비교해 들어 보세요 · 다시 하려면 '따라 말하기'</>}
          {phase === 'idle' && recall && <>{result ? '정답과 원어민 음성을 확인해 보세요' : "뜻을 보고 떠올린 다음 '말해 보기'를 누르세요"}</>}
          {phase === 'idle' && !recall && <>{mine ? '지난 녹음이 있어요 · 비교해 들어 보세요' : "'따라 말하기'를 누르면 듣고 → 바로 녹음돼요"}</>}
        </div>

        {!recall && <>
        <button className="btn btn-primary btn-block" onClick={phase === 'follow' ? rec.stop : follow} disabled={phase === 'native' || phase === 'mine'}>
          {phase === 'follow' ? '■ 녹음 끝내기' : <><Icon name="mic" size={18} /> 따라 말하기</>}
        </button>
        <div className="learn-btns">
          <button className="tool" onClick={listen} disabled={busy}><span className="tri dark" aria-hidden="true" />원어민</button>
          <button className="tool" onClick={onlyMine} disabled={busy || !mine}><span className="tri dark" aria-hidden="true" />내 녹음</button>
          <button className="tool" onClick={both} disabled={busy || !mine}>⇄ 번갈아</button>
        </div></>}
        <button className={`btn btn-block score-btn ${recall ? 'primary-like' : ''} ${phase === 'score' ? 'on' : ''}`} onClick={scoreIt} disabled={(busy && phase !== 'score') || aiRec === 'wait'}>
          {phase === 'score' ? (aiRec === 'wait' ? '채점 중…' : '■ 말하기 끝') : <>{recall ? '🎯 말해 보기' : '🎯 발음 점수'}{best != null && <span className="best num">최고 {best}점</span>}</>}
        </button>
        {recall && <div className="learn-btns two">
          <button className="tool" onClick={reveal} disabled={busy}><span className="tri dark" aria-hidden="true" />{revealed ? '원어민 다시 듣기' : '정답 듣기'}</button>
          <button className="tool" onClick={() => setRevealed(!revealed)} disabled={busy}>{revealed ? '정답 가리기' : '정답 보기'}</button>
        </div>}
        {scoreMode === 'ai' && <p className="caption" style={{ margin: '6px 0 0' }}>이 폰은 AI가 받아써서 채점해요 (2~4초 걸려요) · <button type="button" className="link-btn" onClick={() => { updPref({ scoreMode: 'device' }); setSwitched(false) }}>폰 받아쓰기로 다시 시도</button></p>}
        {result && (
          <div className="score-box" role="status">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="score-num num">{result.score}<small>점</small></span>
              <span className={`chip ${result.score >= 70 ? 'chip-ok' : result.score >= 50 ? 'chip-warn' : 'chip-err'}`}>{scoreLabel(result.score)}</span>
            </div>
            <p className="score-words" lang={lang}>{result.words.map((x, k) => <span key={k} className={x.ok ? 'w-ok' : 'w-miss'}>{x.w}</span>)}</p>
            <p className="caption" style={{ margin: 0 }}>폰이 알아들은 말: “{result.heard}”</p>
          </div>
        )}
        {(rec.err || ear.err) && <p className="form-err" role="alert" style={{ marginTop: 10 }}>{rec.err || ear.err}</p>}
      </div>

      <div className="row" style={{ gap: 10, marginTop: 4 }}>
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => go(-1)} disabled={idx === 0}>‹ 이전</button>
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => go(1)} disabled={idx === list.length - 1}>다음 ›</button>
      </div>
      <p className="caption" style={{ textAlign: 'center', marginTop: 12 }}>{mode === 'ai' ? 'AI 성우: Microsoft 신경망 음성 · 처음 듣는 문장은 1~3초 걸려요' : '폰 음성은 폰마다 목소리가 달라요'} · 내 녹음은 이 폰에만 저장돼요</p>
    </section>
  )
}
