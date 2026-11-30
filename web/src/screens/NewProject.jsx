import { useState } from 'react'
import { Icon } from '../icons.jsx'
import { LANGS, TOPICS, LEVELS, autoTitle } from '../store.js'

// 새 오디오북 만들기 — PNG 시안 2번째 화면 구성(언어·주제·난이도) + 제목
export default function NewProject({ onCancel, onCreate }) {
  const [lang, setLang] = useState('en')
  const [topic, setTopic] = useState('travel')
  const [level, setLevel] = useState('beginner')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const suggested = autoTitle({ lang, topic })

  const submit = (e) => {
    e.preventDefault()
    if (busy) return                         // 두 번 눌러 중복 생성 방지
    setBusy(true)
    const ok = onCreate({ title: title.trim() || suggested, lang, topic, level })
    if (!ok) setBusy(false)
  }

  return (
    <form className="screen" onSubmit={submit} aria-labelledby="new-title">
      <div className="subbar">
        <button type="button" className="icon-btn" onClick={onCancel} aria-label="뒤로"><Icon name="back" /></button>
        <h1 id="new-title" className="subbar-title">새 오디오북 만들기</h1>
        <span style={{ width: 44 }} />
      </div>

      <fieldset className="group">
        <legend className="group-title">언어를 선택하세요</legend>
        <div className="chips-scroll">
          {LANGS.map(l => (
            <button type="button" key={l.id} className="choice-pill" aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
              <span aria-hidden="true">{l.flag}</span>{l.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend className="group-title">주제를 선택하세요</legend>
        <div className="topic-grid">
          {TOPICS.map(t => (
            <button type="button" key={t.id} className="topic-card" aria-pressed={topic === t.id} onClick={() => setTopic(t.id)}>
              <span className="topic-art" style={{ background: t.bg, color: t.fg }}><Icon name={t.icon} size={34} stroke={1.6} /></span>
              <span className="topic-label">{t.label}</span>
              {topic === t.id && <span className="topic-check" aria-hidden="true"><Icon name="checkmark" size={14} stroke={3} /></span>}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend className="group-title">난이도를 선택하세요</legend>
        <div className="seg">
          {LEVELS.map(l => (
            <button type="button" key={l.id} className="choice-pill" aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>{l.label}</button>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="ptitle" className="group-title">오디오북 제목</label>
        <input id="ptitle" value={title} maxLength={40} onChange={e => setTitle(e.target.value)}
          placeholder={suggested} enterKeyHint="done" />
        <div className="caption">비워 두면 "{suggested}"(으)로 만들어요 · {title.length}/40</div>
      </div>

      <div className="tip">
        <span style={{ color: 'var(--brand)', flex: 'none' }}><Icon name="bulb" size={26} stroke={1.6} /></span>
        <span>다음 화면(문장표)에서 CSV를 가져오거나 직접 입력해요.<br /><span className="caption">AI 대화문 만들기는 3단계에서 추가돼요</span></span>
      </div>

      <button className="btn btn-primary btn-block" disabled={busy}>프로젝트 만들기 <Icon name="chevron" size={18} /></button>
    </form>
  )
}
