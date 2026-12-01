import { useState } from 'react'
import { Icon, HeroArt } from '../icons.jsx'
import { TOPICS, LANGS, LEVELS, STATUS, find, fmtDate } from '../store.js'

function Thumb({ topic, size = 56 }) {
  const t = find(TOPICS, topic) || TOPICS[0]
  return <span className="thumb" style={{ width: size, height: size, background: t.bg, color: t.fg }}><Icon name={t.icon} size={size * .5} stroke={1.6} /></span>
}
const meta = (p) => `${find(LANGS, p.lang)?.label ?? ''} · ${find(LEVELS, p.level)?.label ?? ''}`

const FLOW = [
  ['문장표', 'AI 대화문 · CSV · 직접 입력'],
  ['듣기', '원어민 음성으로 문장 듣기'],
  ['따라 말하기', '바로 녹음하고 원어민과 비교'],
  ['기록', '연습한 문장 · 어려운 문장 복습'],
]

export default function Home({ projects, onNew, onOpen, onDelete }) {
  const [menu, setMenu] = useState(null)      // 점 세 개 메뉴가 열린 프로젝트
  const [confirm, setConfirm] = useState(null) // 삭제 확인 대상
  const sorted = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const current = sorted.find(p => p.status !== 'completed') || sorted[0]

  return (
    <section className="screen" aria-labelledby="home-title">
      <div className="hero">
        <div className="hero-text">
          <h1 id="home-title" className="display">원어민처럼 듣고<br />따라 말해 보세요</h1>
          <p className="muted" style={{ margin: 0 }}>듣고, 따라 말하고,<br />내 발음과 비교해요.</p>
        </div>
        <HeroArt />
      </div>

      {current ? (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="row">
            <Thumb topic={current.topic} size={64} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="h2 ellipsis">{current.title}</p>
              <p className="caption num" style={{ margin: '2px 0 8px' }}>{STATUS[current.status].label} · {STATUS[current.status].pct}%</p>
              <div className="progress" role="progressbar" aria-label="진행률" aria-valuenow={STATUS[current.status].pct} aria-valuemin="0" aria-valuemax="100">
                <span style={{ width: STATUS[current.status].pct + '%' }} /></div>
            </div>
          </div>
          <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={() => onOpen(current.id)}>이어서 연습 <Icon name="chevron" size={18} /></button>
          <button className="btn btn-text btn-block" onClick={onNew}>+ 새 오디오북 만들기</button>
        </div>
      ) : (
        <div className="card" style={{ marginTop: 18 }}>
          <div className="empty" style={{ padding: '14px 8px' }}>
            <div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="sheet" size={30} /></div>
            <p className="h2">아직 만든 오디오북이 없어요</p>
            <p className="caption" style={{ margin: '4px 0 14px' }}>새 프로젝트를 만들면 여기에 진행률이 보여요</p>
            <button className="btn btn-primary btn-block" onClick={onNew}>새 오디오북 만들기 <Icon name="chevron" size={18} /></button>
          </div>
        </div>
      )}

      {sorted.length > 0 && <>
        <div className="section-head"><h2 className="h2">최근 프로젝트</h2><span className="caption num">{sorted.length}개</span></div>
        <ul className="plist">
          {sorted.map(p => (
            <li key={p.id} className="pitem">
              <button className="pitem-main" onClick={() => onOpen(p.id)}>
                <Thumb topic={p.topic} />
                <span style={{ minWidth: 0, textAlign: 'left' }}>
                  <span className="pitem-title ellipsis">{p.title}</span>
                  <span className="caption num">{fmtDate(p.updatedAt)} · {meta(p)} · {p.sentences.length}문장</span>
                  <span className={`chip ${STATUS[p.status].chip}`} style={{ marginTop: 4 }}>{STATUS[p.status].label}</span>
                </span>
              </button>
              <button className="icon-btn" aria-label={`${p.title} 메뉴`} aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)}><Icon name="more" /></button>
              {menu === p.id && (
                <div className="popmenu" role="menu">
                  <button role="menuitem" onClick={() => { setMenu(null); setConfirm(p) }}><Icon name="trash" size={18} /> 삭제</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </>}

      {sorted.length === 0 && <>
        <div className="section-head"><h2 className="h2">연습 방법</h2><span className="caption">4가지</span></div>
        <div className="card"><ol className="steps">
          {FLOW.map(([t, d], i) => <li key={t}><span className="step-num num">{i + 1}</span><div><div style={{ fontWeight: 650 }}>{t}</div><div className="caption">{d}</div></div></li>)}
        </ol></div>
      </>}

      <div className="banner" role="note" style={{ marginTop: 16 }}>
        <span style={{ color: 'var(--warning)', flex: 'none' }}><Icon name="warn" size={20} /></span>
        <span><b>AI 문장·AI 성우 음성은 틀릴 수 있어요.</b> 번역·발음은 자동으로 확인되지 않아요. AI 성우로 만든 MP3는 개인 학습용으로만 쓰세요(판매하면 약관 위험).</span>
      </div>
      <p className="caption" style={{ textAlign: 'center', marginTop: 12 }}>프로젝트는 이 폰의 브라우저에만 저장돼요 (로그인 없음)</p>

      {confirm && (
        <div className="sheet-backdrop" onClick={() => setConfirm(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="del-title" onClick={e => e.stopPropagation()}>
            <p id="del-title" className="h2">"{confirm.title}"을(를) 삭제할까요?</p>
            <p className="caption" style={{ margin: '6px 0 16px' }}>문장 {confirm.sentences.length}개도 함께 지워지고 되돌릴 수 없어요.</p>
            <button className="btn btn-danger btn-block" onClick={() => { onDelete(confirm.id); setConfirm(null) }}>삭제</button>
            <button className="btn btn-secondary btn-block" style={{ marginTop: 8 }} onClick={() => setConfirm(null)}>취소</button>
          </div>
        </div>
      )}
    </section>
  )
}
