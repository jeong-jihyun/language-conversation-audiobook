import { useState } from 'react'

/* ---------- 아이콘 (선 아이콘, 색은 currentColor) ---------- */
const I = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  sheet: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  check: <><path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="8.5" /></>,
  build: <><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>,
  box: <><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></>,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-1 1.1-1.9-.6-1 .1-2.1 1.2-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  warn: <><path d="M12 4 2.5 20h19z" /><path d="M12 10v4M12 17v.5" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
}
function Icon({ name, size = 22, stroke = 1.9 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[name]}</svg>
  )
}

/* ---------- 홈 일러스트: 지구본 + 헤드폰 ---------- */
function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="sea" cx=".35" cy=".3"><stop offset="0" stopColor="#CFE6FF" /><stop offset="1" stopColor="#7FB3F0" /></radialGradient>
        <linearGradient id="hp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#A78BFA" /><stop offset="1" stopColor="#5B2FD6" /></linearGradient>
      </defs>
      <circle cx="60" cy="64" r="36" fill="url(#sea)" />
      <path d="M38 52c6-8 16-6 18 0s-4 10 2 14 4 12-4 14-14-6-16-14 0-14 0-14zM70 40c8 0 14 6 16 14s-6 6-8 12-8 4-10-2 2-10 0-16 2-8 2-8z" fill="#B9D88E" />
      <path d="M22 66a38 38 0 0 1 76 0" fill="none" stroke="url(#hp)" strokeWidth="8" strokeLinecap="round" />
      <rect x="12" y="60" width="18" height="30" rx="9" fill="url(#hp)" />
      <rect x="90" y="60" width="18" height="30" rx="9" fill="url(#hp)" />
    </svg>
  )
}

/* ---------- 탭 정의 (기능정의서/UI 설계서 기준) ---------- */
const TABS = [
  { id: 'HOME', label: '홈', icon: 'home' },
  { id: 'SHEET', label: '문장표', icon: 'sheet' },
  { id: 'CHECK', label: '검수', icon: 'check' },
  { id: 'BUILD', label: '제작', icon: 'build' },
  { id: 'OUTPUTS', label: '보관함', icon: 'box' },
]

const FLOW = [
  ['문장표', 'CSV 가져오기 또는 직접 입력'],
  ['검수', '빈 칸·중복·길이 초과 확인'],
  ['제작', '음성 + 따라 말하기 간격으로 MP3'],
  ['결과', 'MP3·목차·교재 PDF·상품 설명'],
]

function Home({ go }) {
  return (
    <section className="screen" aria-labelledby="home-title">
      <div className="hero">
        <div className="hero-text">
          <h1 id="home-title" className="display">나만의 회화 오디오북을<br />만들어보세요</h1>
          <p className="muted" style={{ margin: 0 }}>문장표 한 장으로<br />챕터 MP3와 교재 PDF까지.</p>
        </div>
        <HeroArt />
      </div>

      {/* 최근 작업 카드 — 2단계에서 실제 프로젝트로 채움 */}
      <div className="card" style={{ marginTop: 18 }}>
        <div className="empty" style={{ padding: '14px 8px' }}>
          <div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="sheet" size={30} /></div>
          <p className="h2">아직 만든 오디오북이 없어요</p>
          <p className="caption" style={{ margin: '4px 0 14px' }}>새 프로젝트를 만들면 여기에 진행률이 보여요</p>
          <button className="btn btn-primary btn-block" onClick={() => go('SHEET')}>
            새 오디오북 만들기 <Icon name="chevron" size={18} />
          </button>
        </div>
      </div>

      <div className="section-head"><h2 className="h2">제작 단계</h2><span className="caption">4단계</span></div>
      <div className="card">
        <ol className="steps">
          {FLOW.map(([t, d], i) => (
            <li key={t}><span className="step-num num">{i + 1}</span>
              <div><div style={{ fontWeight: 650 }}>{t}</div><div className="caption">{d}</div></div></li>
          ))}
        </ol>
      </div>

      <div className="banner" role="note">
        <span style={{ color: 'var(--warning)', flex: 'none' }}><Icon name="warn" size={20} /></span>
        <span><b>음성 상업 이용 조건을 확인하세요.</b> 시험용 무음(silent)은 판매용이 아니며, edge-tts는 비공식 도구라 판매 전 약관 확인이 필요해요.</span>
      </div>
    </section>
  )
}

/* 아직 안 만든 탭: 어느 단계에서 채워지는지 정직하게 표시 */
const PLANNED = {
  SHEET: ['문장표', '3단계', 'CSV 가져오기 · 직접 입력 · 편집/삭제 · AI 대화문 만들기'],
  CHECK: ['검수', '4단계', '행 번호별 오류 목록, 오류가 있으면 제작을 막아요'],
  BUILD: ['제작', '6~7단계', '녹음 · 음성 공급자 · 간격 설정 · 진행 상태 표시'],
  OUTPUTS: ['보관함', '8단계', '챕터 MP3 플레이어 · 목차 · 교재 PDF · 상품 설명'],
}
function Planned({ id }) {
  const [title, step, desc] = PLANNED[id]
  const tab = TABS.find(t => t.id === id)
  return (
    <section className="screen" aria-labelledby={`${id}-title`}>
      <h1 id={`${id}-title`} className="h1">{title}</h1>
      <div className="card empty">
        <div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name={tab.icon} size={30} /></div>
        <span className="chip chip-brand">{step}에서 만들어요</span>
        <p className="muted" style={{ margin: '10px 0 0' }}>{desc}</p>
      </div>
    </section>
  )
}

/* 1단계 확인용 디자인 가이드 */
const SWATCH = [['ink', '#1E1B3A'], ['brand', '#7C4DFF'], ['brand-dark', '#5B2FD6'], ['brand-soft', '#EFE8FF'],
  ['canvas', '#F7F3FF'], ['success', '#16845B'], ['warning', '#B7791F'], ['danger', '#C2413B']]
function Guide({ back }) {
  return (
    <section className="screen" aria-labelledby="guide-title">
      <button className="icon-btn" onClick={back} aria-label="뒤로"><Icon name="back" /></button>
      <h1 id="guide-title" className="h1">디자인 가이드</h1>
      <p className="caption">PNG 시안(보라) 색 + Design_System 구조 규칙</p>
      <div className="card">
        <p className="label">컬러</p>
        <div className="swatches">
          {SWATCH.map(([n, c]) => <div key={n}><div className="swatch" style={{ background: c }} /><div className="caption">{n}</div></div>)}
        </div>
      </div>
      <div className="card">
        <p className="label">글자</p>
        <div className="display" style={{ margin: 0 }}>Display 26</div>
        <div className="h1">Heading 22</div>
        <div className="h2">Heading 17</div>
        <div>본문 15 — Hi! Could you help me find a good restaurant?</div>
        <div className="caption">캡션 12 · 0:12 / 0:50</div>
      </div>
      <div className="card">
        <p className="label">버튼 · 상태 칩 · 진행 막대</p>
        <button className="btn btn-primary btn-block">주요 버튼 (52px)</button>
        <button className="btn btn-secondary btn-block" style={{ marginTop: 8 }}>보조 버튼</button>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '12px 0' }}>
          <span className="chip chip-brand">초안</span><span className="chip chip-ok">✓ 검수 통과</span>
          <span className="chip chip-warn">! 약관 확인</span><span className="chip chip-err">✕ 오류 2건</span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow="68" aria-valuemin="0" aria-valuemax="100"><span style={{ width: '68%' }} /></div>
        <div className="caption num" style={{ marginTop: 4 }}>제작 진행 중 · 68%</div>
      </div>
    </section>
  )
}

export default function App() {
  const [tab, setTab] = useState('HOME')
  const [guide, setGuide] = useState(false)
  const go = (t) => { setGuide(false); setTab(t); window.scrollTo(0, 0) }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><img src="/logo.svg" alt="" /><span className="brand-name">LINGOBOOK<br />STUDIO</span></div>
        <div style={{ display: 'flex' }}>
          <button className="icon-btn" aria-label="디자인 가이드" onClick={() => setGuide(true)}><Icon name="palette" /></button>
          <button className="icon-btn" aria-label="알림"><Icon name="bell" /></button>
        </div>
      </header>

      <main>
        {guide ? <Guide back={() => setGuide(false)} />
          : tab === 'HOME' ? <Home go={go} /> : <Planned id={tab} />}
      </main>

      <nav className="nav" aria-label="주요 메뉴">
        {TABS.map(t => (
          <button key={t.id} aria-current={!guide && tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <span className="nav-ic"><Icon name={t.icon} /></span>{t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
