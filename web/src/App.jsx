import { useState } from 'react'
import { Icon } from './icons.jsx'
import { loadProjects, saveProjects, newProject, find } from './store.js'
import Home from './screens/Home.jsx'
import NewProject from './screens/NewProject.jsx'
import Guide from './screens/Guide.jsx'
import Sheet from './screens/Sheet.jsx'
import Check from './screens/Check.jsx'
import { SAMPLE_ROWS } from './sample.js'
import Export from './screens/Export.jsx'
import Learn from './screens/Learn.jsx'
import Stats from './screens/Stats.jsx'
import { clearScores } from './score.js'
import './screens/learn.css'
import { clearProject } from './recstore.js'

/* 탭 정의 (기능정의서/UI 설계서 기준) */
const TABS = [
  { id: 'HOME', label: '홈', icon: 'home' },
  { id: 'SHEET', label: '문장표', icon: 'sheet' },
  { id: 'LEARN', label: '학습', icon: 'mic' },
  { id: 'STATS', label: '기록', icon: 'chart' },
  { id: 'EXPORT', label: '내보내기', icon: 'box' },
]

export default function App() {
  const [tab, setTab] = useState('HOME')
  const [view, setView] = useState(null)          // 'guide' | 'new' | null
  const [projects, setProjects] = useState(loadProjects)
  const [currentId, setCurrentId] = useState(() => loadProjects()[0]?.id ?? null)
  const [toast, setToast] = useState('')
  const [focusIdx, setFocusIdx] = useState(null)   // 검수 → 문장표로 넘어가 바로 열 행
  const [learnStart, setLearnStart] = useState(null) // 기록 → 학습으로 넘어갈 때 열 문장·복습 목록
  const current = find(projects, currentId)

  const notify = (msg) => { setToast(msg); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(''), 3200) }
  const commit = (next) => {
    if (!saveProjects(next)) { notify('저장하지 못했어요. 사생활 보호 모드인지 확인해 주세요.'); return false }
    setProjects(next); return true
  }
  const go = (t) => { setView(null); setTab(t); window.scrollTo(0, 0) }

  const create = (form) => {
    const p = newProject(form)
    if (!commit([p, ...projects])) return false
    setCurrentId(p.id); notify(`"${p.title}" 프로젝트를 만들었어요`); go('SHEET'); return true
  }
  // 문장이 바뀌면 상태를 문장표 준비됨/초안으로 되돌림 (검수는 다시 해야 함)
  const setSentences = (list) => commit(projects.map(p => p.id !== currentId ? p :
    { ...p, sentences: list, status: list.length ? 'sheet_ready' : 'draft', updatedAt: new Date().toISOString() }))
  const loadSample = () => { if (setSentences(SAMPLE_ROWS.map(r => ({ ...r })))) notify('예시 6문장을 넣었어요') }
  // 검수 결과 저장: 오류 없으면 통과, 있으면 오류 상태 (제작 막힘)
  const setCheck = (problems) => commit(projects.map(p => p.id !== currentId ? p :
    { ...p, status: problems.length ? 'check_failed' : 'check_passed', check: { at: new Date().toISOString(), problems }, updatedAt: new Date().toISOString() }))
  // 이어서 제작: 진행 상태에 맞는 탭으로 이동
  // 이어서: 문장이 있으면 학습, 없으면 문장표
  const open = (id) => { setCurrentId(id); go(find(projects, id)?.sentences?.length ? 'LEARN' : 'SHEET') }
  const remove = (id) => {
    if (commit(projects.filter(p => p.id !== id))) {
      if (id === currentId) setCurrentId(null)
      clearProject(id).catch(() => {})   // 그 프로젝트 녹음도 함께 지움
      clearScores(id)                     // 연습 기록도 함께 지움
      notify('삭제했어요')
    }
  }

  // 백업 불러온 뒤 화면 목록 새로 읽기
  const restored = () => { const ps = loadProjects(); setProjects(ps); if (!find(ps, currentId)) setCurrentId(ps[0]?.id ?? null) }

  let body
  if (view === 'guide') body = <Guide back={() => setView(null)} />
  else if (view === 'new') body = <NewProject onCancel={() => setView(null)} onCreate={create} />
  else if (tab === 'HOME') body = <Home projects={projects} onNew={() => setView('new')} onOpen={open} onDelete={remove} />
  else if (tab === 'SHEET') body = <Sheet project={current} onChange={setSentences} notify={notify} onNew={() => { setTab('HOME'); setView('new') }}
    focusIdx={focusIdx} onFocused={() => setFocusIdx(null)} onSample={loadSample} />
  else if (tab === 'LEARN') body = <Learn project={current} onNew={() => { setTab('HOME'); setView('new') }} onSample={loadSample} goSheet={() => go('SHEET')} start={learnStart} />
  else if (tab === 'STATS') body = <Stats project={current} onNew={() => { setTab('HOME'); setView('new') }} onSample={loadSample}
    goLearn={(st) => { setLearnStart({ ...st, n: Date.now() }); go('LEARN') }} />
  else if (tab === 'EXPORT') body = <Export project={current} notify={notify} onRestored={restored} onResult={setCheck} onFix={(i) => { setFocusIdx(i); go('SHEET') }}
    goSheet={() => go('SHEET')} onNew={() => { setTab('HOME'); setView('new') }} onSample={loadSample} />

  return (
    <div className="app">
      {view !== 'new' && (
        <header className="topbar">
          <div className="brand"><img src="/logo.svg" alt="" /><span className="brand-name">LINGOBOOK<br />STUDIO</span></div>
          <div style={{ display: 'flex' }}>
            <button className="icon-btn" aria-label="디자인 가이드" onClick={() => setView('guide')}><Icon name="palette" /></button>
            <button className="icon-btn" aria-label="알림"><Icon name="bell" /></button>
          </div>
        </header>
      )}

      <main>{body}</main>

      {toast && <div className="toast" role="status">{toast}</div>}

      <nav className="nav" aria-label="주요 메뉴">
        {TABS.map(t => (
          <button key={t.id} aria-current={!view && tab === t.id ? 'page' : undefined} onClick={() => { setLearnStart(null); go(t.id) }}>
            <span className="nav-ic"><Icon name={t.icon} /></span>{t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
