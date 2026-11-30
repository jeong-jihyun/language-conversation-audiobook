import { useEffect } from 'react'
import { Icon } from '../icons.jsx'
import { checkRows, checkHints, MAX_TEXT_LEN } from '../check.js'
import './check.css'

const time = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }

export default function Check({ project, onResult, onFix, goSheet, goBuild, onNew, onSample }) {
  const rows = project?.sentences ?? []
  // 문장이 바뀌어 상태가 '문장표 준비됨'으로 돌아왔으면 탭을 열 때 자동으로 다시 검수
  const stale = project && rows.length > 0 && !['check_passed', 'check_failed'].includes(project.status) && !['building', 'completed', 'failed'].includes(project.status)
  const run = () => onResult(checkRows(rows))
  useEffect(() => { if (stale) run() }, [stale])   // eslint-disable-line react-hooks/exhaustive-deps

  if (!project) return (
    <section className="screen"><h1 className="h1">검수</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="check" size={30} /></div>
        <p className="muted">먼저 새 오디오북을 만들어 주세요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onNew}>새 오디오북 만들기</button></div>
    </section>)

  if (!rows.length) return (
    <section className="screen"><h1 className="h1">검수</h1>
      <div className="card empty"><div className="empty-icon" style={{ color: 'var(--brand)' }}><Icon name="sheet" size={30} /></div>
        <p className="muted">검수할 문장이 없어요</p>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={onSample}>예시 문장 넣어 보기 (오류 1개 포함)</button>
        <button className="btn btn-secondary btn-block" style={{ marginTop: 8 }} onClick={goSheet}>문장표 채우러 가기</button></div>
      <div className="card rules">
        <p className="label" style={{ marginTop: 0 }}>검수 기준 (엔진과 같음)</p>
        <ul className="caption">
          <li>번호·상황·문장·뜻 칸이 비어 있으면 안 돼요</li>
          <li>번호는 숫자, 서로 겹치면 안 돼요</li>
          <li>같은 문장이 두 번 있으면 안 돼요</li>
          <li>문장은 {MAX_TEXT_LEN}자 이하</li>
        </ul>
      </div>
    </section>)

  const probs = project.check?.problems ?? []
  const passed = project.status === 'check_passed' || (['building', 'completed', 'failed'].includes(project.status) && !probs.length)
  const hints = checkHints(rows)
  const lines = new Set(probs.map(p => p.line)).size

  return (
    <section className="screen" aria-labelledby="check-title">
      <h1 id="check-title" className="h1">검수</h1>
      <p className="caption ellipsis">{project.title} · {rows.length}문장</p>

      <div className={`card verdict ${passed ? 'ok' : 'bad'}`} role="status">
        <span className="verdict-ic">{passed ? <Icon name="checkmark" size={30} stroke={2.6} /> : <Icon name="warn" size={30} />}</span>
        <div style={{ flex: 1 }}>
          <p className="h2">{passed ? '검수 통과' : `오류 ${probs.length}건 · ${lines}개 행`}</p>
          <p className="caption num" style={{ margin: '2px 0 0' }}>
            {passed ? '이제 제작으로 넘어갈 수 있어요' : '오류를 고쳐야 제작할 수 있어요'}
            {project.check?.at && ` · ${time(project.check.at)} 검사`}
          </p>
        </div>
      </div>

      {passed
        ? <button className="btn btn-primary btn-block" onClick={goBuild}>제작으로 이동 <Icon name="chevron" size={18} /></button>
        : <button className="btn btn-secondary btn-block" onClick={run}>다시 검수</button>}

      {!passed && probs.length > 0 && <>
        <div className="section-head"><h2 className="h2">고칠 곳</h2><span className="caption">누르면 바로 고칠 수 있어요</span></div>
        <ul className="plist">
          {probs.map((p, i) => (
            <li key={i}>
              <button className="prob" onClick={() => onFix(p.idx)}>
                <span className="prob-line num">{p.line}행</span>
                <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <span className="prob-msg">{p.msg}</span>
                  <span className="caption ellipsis">#{p.no || '?'} {rows[p.idx]?.text || '(문장 없음)'}</span>
                </span>
                <Icon name="chevron" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </>}

      {hints.length > 0 && <div className="banner" style={{ marginTop: 16 }} role="note">
        <span style={{ color: 'var(--warning)', flex: 'none' }}><Icon name="bulb" size={20} /></span>
        <span>{hints.map(h => <span key={h} style={{ display: 'block' }}>{h}</span>)}<span className="caption">제작은 막지 않아요</span></span>
      </div>}

      <div className="card rules">
        <p className="label" style={{ marginTop: 0 }}>검수 기준 (엔진과 같음)</p>
        <ul className="caption">
          <li>번호·상황·문장·뜻 칸이 비어 있으면 안 돼요</li>
          <li>번호는 숫자, 서로 겹치면 안 돼요 (녹음 파일 이름과 연결)</li>
          <li>같은 문장이 두 번 있으면 안 돼요</li>
          <li>문장은 {MAX_TEXT_LEN}자 이하</li>
        </ul>
        <p className="caption" style={{ margin: '8px 0 0' }}>번역·발음이 맞는지는 자동으로 확인할 수 없어요. 직접 읽어 봐 주세요.</p>
      </div>
    </section>
  )
}
