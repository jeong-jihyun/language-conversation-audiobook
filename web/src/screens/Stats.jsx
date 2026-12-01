import { useState } from 'react'
import { Icon } from '../icons.jsx'
import { LANGS, find } from '../store.js'
import { summarize, clearScores, HARD } from '../score.js'
import { HARD_CHIP } from './Learn.jsx'
import './stats.css'

// 9단계: 기록 탭 — 오늘 연습 · 최근 7일 · 어려운 문장 복습 · 문장별 기록
export default function Stats({ project, onNew, onSample, goLearn }) {
  const [, setTick] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [filter, setFilter] = useState('all')   // all | hard | none

  if (!project) return (
    <section className="screen"><h1 className="h1">기록</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="chart" size={30} /></div>
        <p className="muted">먼저 새 오디오북을 만들어 주세요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onNew}>새 오디오북 만들기</button></div></section>)
  const rows = project.sentences ?? []
  if (!rows.length) return (
    <section className="screen"><h1 className="h1">기록</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="chart" size={30} /></div>
        <p className="muted">연습할 문장이 없어요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onSample}>예시 문장으로 바로 연습해 보기</button></div></section>)

  const s = summarize(project.id, rows)
  const max = Math.max(1, ...s.week.map(d => d.n))
  const shown = s.items.filter(x => filter === 'all' ? true : filter === 'hard' ? s.hard.includes(x) : !(x.rec && (x.rec.tries || x.rec.reps)))
  const untried = rows.length - s.practiced

  return (
    <section className="screen" aria-labelledby="stats-title">
      <h1 id="stats-title" className="h1">기록</h1>
      <p className="caption ellipsis">{project.title} · {find(LANGS, project.lang)?.label}</p>

      <div className="stat-grid">
        <div className="stat-tile"><span className="caption">오늘 연습</span><b className="num">{s.todayN}<small>회</small></b></div>
        <div className="stat-tile"><span className="caption">연습한 문장</span><b className="num">{s.practiced}<small>/{rows.length}</small></b></div>
        <div className="stat-tile"><span className="caption">평균 최고점</span><b className="num">{s.avgBest ?? '–'}{s.avgBest != null && <small>점</small>}</b></div>
      </div>

      <div className="card">
        <p className="label" style={{ marginTop: 0 }}>최근 7일 연습</p>
        <div className="week" role="img" aria-label={`최근 7일 연습 횟수: ${s.week.map(d => `${d.wd} ${d.n}회`).join(', ')}`}>
          {s.week.map((d, k) => (
            <div key={d.day} className={`wk ${k === 6 ? 'today' : ''}`}>
              <span className="wk-n num">{d.n || ''}</span>
              <span className="wk-bar"><span style={{ height: `${d.n / max * 100}%` }} /></span>
              <span className="caption">{k === 6 ? '오늘' : d.wd}</span>
            </div>))}
        </div>
        <p className="caption" style={{ margin: '8px 0 0' }}>따라 말하기 1번, 점수 받기 1번을 각각 1회로 세요</p>
      </div>

      <div className="card hard-card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <p className="label" style={{ margin: 0 }}>어려운 문장</p>
          <span className={`chip ${s.hard.length ? 'chip-err' : 'chip-ok'} num`}>{s.hard.length}개</span>
        </div>
        <p className="caption" style={{ margin: '4px 0 10px' }}>최고 점수가 {HARD}점 미만인 문장이에요</p>
        {s.hard.length
          ? <>
            {s.hard.slice(0, 3).map(x => (
              <button key={x.row.no} type="button" className="srow" onClick={() => goLearn({ chap: '전체', no: x.row.no })}>
                <span className="srow-main"><b className="ellipsis" lang={project.lang}>{x.row.text}</b><span className="caption ellipsis">{x.row.meaning}</span></span>
                <span className="chip chip-err num">{x.rec.best}점</span>
              </button>))}
            <button className="btn btn-primary btn-block" style={{ marginTop: 10 }} onClick={() => goLearn({ chap: HARD_CHIP })}>
              <Icon name="mic" size={18} /> 어려운 문장 {s.hard.length}개 복습하기</button>
          </>
          : <p className="muted" style={{ margin: 0 }}>{s.avgBest == null ? '아직 점수를 받은 문장이 없어요. 학습 탭에서 🎯를 눌러 보세요.' : '어려운 문장이 없어요. 잘하고 있어요!'}</p>}
      </div>

      <div className="card">
        <p className="label" style={{ marginTop: 0 }}>문장별 기록</p>
        <div className="seg" style={{ marginBottom: 10 }}>
          <button type="button" className="choice-pill sm" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>전체 {rows.length}</button>
          <button type="button" className="choice-pill sm" aria-pressed={filter === 'hard'} onClick={() => setFilter('hard')}>어려움 {s.hard.length}</button>
          <button type="button" className="choice-pill sm" aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>안 함 {untried}</button>
        </div>
        {shown.length ? shown.map(x => (
          <button key={x.row.no} type="button" className="srow" onClick={() => goLearn({ chap: '전체', no: x.row.no })}>
            <span className="srow-no num">#{x.row.no}</span>
            <span className="srow-main"><b className="ellipsis" lang={project.lang}>{x.row.text}</b>
              <span className="caption num">{x.rec ? `따라 말하기 ${x.rec.reps || 0}회 · 채점 ${x.rec.tries || 0}회${x.rec.rbest != null ? ` · 뜻 보고 ${x.rec.rbest}점` : ''}` : '아직 연습 안 함'}</span></span>
            {x.rec?.tries
              ? <span className={`chip num ${x.rec.best >= HARD ? 'chip-ok' : 'chip-err'}`}>{x.rec.best}점</span>
              : <span className="chip num">–</span>}
          </button>))
          : <p className="muted" style={{ margin: 0 }}>{filter === 'hard' ? '어려운 문장이 없어요' : '모든 문장을 연습했어요'}</p>}
        <p className="caption" style={{ margin: '8px 0 0' }}>문장을 누르면 학습 탭에서 바로 열려요</p>
      </div>

      {s.practiced > 0 && (confirm
        ? <div className="card" role="alert">
            <p style={{ margin: '0 0 10px' }}>이 오디오북의 연습 기록과 점수를 모두 지울까요? 되돌릴 수 없어요.</p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setConfirm(false)}>취소</button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => { clearScores(project.id); setConfirm(false); setTick(t => t + 1) }}>지우기</button>
            </div></div>
        : <button className="btn btn-text btn-block" onClick={() => setConfirm(true)}>이 오디오북 기록 지우기</button>)}
      <p className="caption" style={{ textAlign: 'center', marginTop: 8 }}>기록은 이 폰에만 저장돼요 · 점수는 받아쓰기 일치율이라 실제 발음 평가와 다를 수 있어요</p>
    </section>
  )
}
