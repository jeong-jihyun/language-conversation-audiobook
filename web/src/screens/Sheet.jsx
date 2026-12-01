import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import { LANGS, LEVELS, TOPICS, find } from '../store.js'
import { parseCSV, toCSV, nextNo } from '../csv.js'
import './sheet.css'

const AVATAR = ['#7C4DFF', '#E0699B', '#2F9E8F', '#E08A2B', '#4F7BE8']
function Avatar({ name }) {
  const n = (name || '?').trim()
  const c = AVATAR[[...n].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATAR.length]
  return <span className="avatar" style={{ background: c + '22', color: c }} aria-hidden="true">{n.slice(0, 1)}</span>
}

const TOPIC_HINTS = { travel: ['공항 체크인', '호텔', '식당 주문', '길 묻기', '쇼핑'], business: ['자기소개', '회의 일정', '전화 응대', '이메일 확인', '거래처 미팅'], daily: ['인사', '카페', '날씨', '취미', '약속 잡기'] }

/* 문장 추가·수정 시트 */
function EditSheet({ initial, situations, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const isNew = !initial._idx && initial._idx !== 0
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet sheet-tall" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={e => e.stopPropagation()}
        onSubmit={e => { e.preventDefault(); onSave(f) }}>
        <div className="sheet-grip" aria-hidden="true" />
        <p id="edit-title" className="h2">{isNew ? '문장 추가' : `${f.no}번 문장 수정`}</p>
        <div className="grid2">
          <div className="field"><label htmlFor="f-no">번호</label><input id="f-no" inputMode="numeric" value={f.no} onChange={set('no')} required /></div>
          <div className="field"><label htmlFor="f-sp">화자 <span className="opt">선택</span></label><input id="f-sp" value={f.speaker} onChange={set('speaker')} placeholder="MIA" /></div>
        </div>
        <div className="field"><label htmlFor="f-si">상황(챕터)</label>
          <input id="f-si" list="sit-list" value={f.situation} onChange={set('situation')} required placeholder="예: 공항" />
          <datalist id="sit-list">{situations.map(s => <option key={s} value={s} />)}</datalist></div>
        <div className="field"><label htmlFor="f-tx">외국어 문장</label>
          <textarea id="f-tx" rows={2} value={f.text} onChange={set('text')} required />
          <div className={`caption num ${f.text.length > 120 ? 'err' : ''}`}>{f.text.length}/120자</div></div>
        <div className="field"><label htmlFor="f-mn">뜻</label><input id="f-mn" value={f.meaning} onChange={set('meaning')} required /></div>
        <div className="field"><label htmlFor="f-pr">발음 <span className="opt">선택</span></label><input id="f-pr" value={f.pronunciation} onChange={set('pronunciation')} /></div>
        <button className="btn btn-primary btn-block" style={{ marginTop: 18 }}>{isNew ? '추가' : '저장'}</button>
        {!isNew && <button type="button" className="btn btn-text btn-block danger-text" onClick={() => onDelete(initial._idx)}><Icon name="trash" size={18} /> 이 문장 삭제</button>}
      </form>
    </div>
  )
}

/* AI 대화문 만들기 시트 */
function AiSheet({ project, hasRows, onDone, onClose }) {
  const [count, setCount] = useState(2)
  const [names, setNames] = useState(TOPIC_HINTS[project.topic].slice(0, 2))
  const [mode, setMode] = useState('append')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const changeCount = (n) => { setCount(n); setNames(Array.from({ length: n }, (_, i) => names[i] ?? TOPIC_HINTS[project.topic][i] ?? '')) }

  const run = async () => {
    if (busy) return
    setBusy(true); setErr('')
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 60000)   // 60초 넘으면 멈추고 안내
    try {
      const r = await fetch('/api/generate', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lang: project.lang, topic: project.topic, level: project.level, count, names: names.map(s => s.trim()) }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data.message || `오류 ${r.status}`)
      onDone(data.situations, mode)
    } catch (e) {
      setErr(e.name === 'AbortError' ? 'AI 응답이 60초 넘게 없어요. 상황 개수를 줄여 다시 눌러 주세요.'
        : e.message === 'Failed to fetch' ? '인터넷 연결을 확인해 주세요.' : e.message)
      setBusy(false)
    } finally { clearTimeout(timer) }
  }

  return (
    <div className="sheet-backdrop" onClick={busy ? undefined : onClose}>
      <div className="sheet sheet-tall" role="dialog" aria-modal="true" aria-labelledby="ai-title" onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <p id="ai-title" className="h2">AI 대화문 만들기</p>
        <p className="caption" style={{ margin: '4px 0 0' }}>{find(LANGS, project.lang).label} · {find(TOPICS, project.topic).label} · {find(LEVELS, project.level).label} · 상황마다 8문장</p>

        <div className="field"><label>상황 개수</label>
          <div className="seg seg5">{[1, 2, 3, 4, 5].map(n =>
            <button type="button" key={n} className="choice-pill" aria-pressed={count === n} onClick={() => changeCount(n)} disabled={busy}>{n}</button>)}</div>
          <div className="caption num">총 {count * 8}문장이 만들어져요</div></div>

        <div className="field"><label>상황 이름 <span className="opt">비우면 AI가 정해요</span></label>
          {names.map((v, i) => <input key={i} style={{ marginTop: i ? 8 : 0 }} value={v} disabled={busy} aria-label={`${i + 1}번째 상황 이름`}
            onChange={e => setNames(names.map((x, j) => j === i ? e.target.value : x))} placeholder={`상황 ${i + 1}`} />)}</div>

        {hasRows && <div className="field"><label>지금 있는 문장은</label>
          <div className="seg seg2">
            <button type="button" className="choice-pill" aria-pressed={mode === 'append'} onClick={() => setMode('append')} disabled={busy}>뒤에 이어 붙이기</button>
            <button type="button" className="choice-pill" aria-pressed={mode === 'replace'} onClick={() => setMode('replace')} disabled={busy}>새로 바꾸기</button>
          </div></div>}

        <p className="caption warn-line">AI 문장은 번역·발음이 틀릴 수 있어요. 연습 전에 뜻을 한 번 확인하고, 파일로 나눠 줄 때는 꼭 사람이 확인해 주세요.</p>
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="btn btn-primary btn-block" onClick={run} disabled={busy} aria-busy={busy}>
          {busy ? <><span className="spinner" aria-hidden="true" /> 대화문 만드는 중… (10~30초)</> : <>스크립트 생성 <Icon name="chevron" size={18} /></>}
        </button>
      </div>
    </div>
  )
}

export default function Sheet({ project, onChange, notify, onNew, focusIdx, onFocused, onSample }) {
  const fileRef = useRef(null)
  const [edit, setEdit] = useState(null)
  // 검수 화면에서 '고칠 곳'을 누르면 그 문장의 수정 시트를 바로 연다
  useEffect(() => {
    if (focusIdx == null || !project) return
    const r = project.sentences[focusIdx]
    if (r) setEdit({ speaker: '', pronunciation: '', ...r, _idx: focusIdx })
    onFocused()
  }, [focusIdx])   // eslint-disable-line react-hooks/exhaustive-deps
  const [ai, setAi] = useState(false)
  const [pending, setPending] = useState(null) // CSV 가져오기: 바꾸기/붙이기 선택 대기

  if (!project) return (
    <section className="screen"><h1 className="h1">문장표</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="sheet" size={30} /></div>
        <p className="muted">먼저 새 오디오북을 만들어 주세요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onNew}>새 오디오북 만들기</button></div>
    </section>)

  const rows = project.sentences
  const groups = []
  rows.forEach((r, i) => {
    let g = groups.find(x => x.name === r.situation)
    if (!g) groups.push(g = { name: r.situation, items: [] })
    g.items.push({ ...r, _idx: i })
  })
  const situations = groups.map(g => g.name).filter(Boolean)

  const save = (list, msg) => { if (onChange(list) && msg) notify(msg) }

  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    if (file.size > 2_000_000) return notify('파일이 너무 커요 (2MB 이하)')
    const { rows: got, error, ignored } = parseCSV(await file.text())
    if (error) return notify(error)
    const extra = ignored.length ? ` (모르는 열 무시: ${ignored.join(', ')})` : ''
    if (rows.length) setPending({ got, extra })
    else save(got, `${got.length}문장을 가져왔어요${extra}`)
  }

  const exportCSV = () => {
    const url = URL.createObjectURL(new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${project.title}.csv` })
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const blank = () => ({ no: String(nextNo(rows)), situation: situations.at(-1) || '', speaker: '', text: '', meaning: '', pronunciation: '' })

  const saveRow = (f) => {
    const { _idx, ...clean } = f
    Object.keys(clean).forEach(k => { clean[k] = String(clean[k]).trim() })
    const list = _idx === undefined ? [...rows, clean] : rows.map((r, i) => i === _idx ? clean : r)
    save(list, _idx === undefined ? '문장을 추가했어요' : '저장했어요'); setEdit(null)
  }
  const delRow = (idx) => { save(rows.filter((_, i) => i !== idx), '삭제했어요'); setEdit(null) }

  const aiDone = (sits, mode) => {
    const base = mode === 'replace' ? [] : rows
    let n = nextNo(base)
    const add = sits.flatMap(s => s.lines.map(l => ({ no: String(n++), situation: s.name, ...l })))
    save([...base, ...add], `AI 대화문 ${add.length}문장을 넣었어요`); setAi(false)
  }

  return (
    <section className="screen" aria-labelledby="sheet-title">
      <h1 id="sheet-title" className="h1 ellipsis">{project.title}</h1>
      <p className="caption num">{find(LANGS, project.lang)?.label} · {find(LEVELS, project.level)?.label} · {rows.length}문장 · 상황 {situations.length}개</p>

      <button className="ai-card" onClick={() => setAi(true)}>
        <span className="ai-ic"><Icon name="bulb" size={26} stroke={1.6} /></span>
        <span style={{ textAlign: 'left', flex: 1 }}><b>AI 대화문 만들기</b><br /><span className="caption">주제·난이도에 맞는 대화를 자동으로 만들어 드려요</span></span>
        <Icon name="chevron" size={18} />
      </button>

      <div className="tool-row">
        <button className="tool" onClick={() => fileRef.current.click()}><Icon name="sheet" size={20} />CSV 가져오기</button>
        <button className="tool" onClick={() => setEdit(blank())}><Icon name="build" size={20} />직접 추가</button>
        <button className="tool" onClick={exportCSV} disabled={!rows.length}><Icon name="box" size={20} />CSV 내보내기</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
      </div>

      {!rows.length && <button className="btn btn-secondary btn-block" style={{ marginTop: 10 }} onClick={onSample}>예시 문장 넣어 보기</button>}

      {!rows.length && (
        <div className="card">
          <p className="h2" style={{ marginBottom: 6 }}>CSV 열 구성</p>
          <code className="code">no,situation,text,meaning,pronunciation,speaker</code>
          <ul className="caption colhelp">
            <li><b>no</b> 번호(숫자, 녹음 파일 이름과 같게) · <b>situation</b> 상황=챕터</li>
            <li><b>text</b> 외국어 문장 · <b>meaning</b> 뜻 — 여기까지 필수</li>
            <li><b>pronunciation</b> 발음, <b>speaker</b> 화자 — 선택</li>
            <li>문장에 쉼표가 있으면 큰따옴표로 감싸세요: <code>"Yes, please."</code></li>
          </ul>
        </div>
      )}

      {groups.map((g, gi) => (
        <div key={g.name + gi} className="chapter">
          <div className="section-head"><h2 className="h2">{gi + 1}. {g.name || '(상황 없음)'}</h2><span className="caption num">{g.items.length}문장</span></div>
          <ul className="script">
            {g.items.map(r => (
              <li key={r._idx}>
                <button className="line" onClick={() => setEdit({ speaker: '', pronunciation: '', ...r })} aria-label={`${r.no}번 문장 수정`}>
                  {r.speaker ? <Avatar name={r.speaker} /> : <span className="avatar num" style={{ background: 'var(--brand-soft)', color: 'var(--brand-dark)' }}>{r.no}</span>}
                  <span className="line-body">
                    {r.speaker && <span className="line-sp">{r.speaker} <span className="caption num">#{r.no}</span></span>}
                    <span className="line-tx">{r.text || <i className="caption">(문장 없음)</i>}</span>
                    <span className="line-mn">{r.meaning}</span>
                    {r.pronunciation && <span className="caption">{r.pronunciation}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {rows.length > 0 && <p className="caption" style={{ textAlign: 'center', marginTop: 14 }}>문장을 누르면 고칠 수 있어요 · 다음: 학습 탭에서 따라 말하기</p>}

      {edit && <EditSheet initial={edit} situations={situations} onSave={saveRow} onDelete={delRow} onClose={() => setEdit(null)} />}
      {ai && <AiSheet project={project} hasRows={rows.length > 0} onDone={aiDone} onClose={() => setAi(false)} />}
      {pending && (
        <div className="sheet-backdrop" onClick={() => setPending(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="imp-title" onClick={e => e.stopPropagation()}>
            <p id="imp-title" className="h2">{pending.got.length}문장을 가져왔어요</p>
            <p className="caption" style={{ margin: '6px 0 16px' }}>지금 있는 {rows.length}문장을 어떻게 할까요?{pending.extra}</p>
            <button className="btn btn-primary btn-block" onClick={() => { save(pending.got, '새 문장표로 바꿨어요'); setPending(null) }}>새 문장표로 바꾸기</button>
            <button className="btn btn-secondary btn-block" style={{ marginTop: 8 }} onClick={() => { save([...rows, ...pending.got], '뒤에 이어 붙였어요'); setPending(null) }}>뒤에 이어 붙이기</button>
          </div>
        </div>
      )}
    </section>
  )
}
