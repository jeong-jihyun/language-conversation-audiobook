import { useRef, useState } from 'react'
import { Icon } from '../icons.jsx'
import './stats.css'
import { makeBackup, backupName, parseBackup, restoreBackup } from '../backup.js'

// 내보내기 3번: 학습 기록 백업·복원 (폰을 바꾸거나 브라우저 기록을 지우기 전에)
export default function Backup({ notify, onRestored }) {
  const file = useRef(null)
  const [inc, setInc] = useState(null)   // 고른 백업 파일 내용
  const [err, setErr] = useState('')
  const cur = makeBackup()
  const nScored = (sc) => Object.values(sc || {}).reduce((a, m) => a + Object.values(m || {}).filter(r => r.tries || r.reps).length, 0)

  const save = () => {
    const blob = new Blob([JSON.stringify(cur)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = backupName()
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    notify('백업 파일을 저장했어요 · 다운로드 폴더를 확인해 주세요')
  }
  const pick = async (e) => {
    setErr(''); setInc(null)
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (f.size > 5e6) return setErr('파일이 너무 커요 (5MB까지). LINGOBOOK 백업 파일인지 확인해 주세요.')
    try { setInc(parseBackup(await f.text())) } catch (x) { setErr(x.message) }
  }
  const restore = () => {
    try { const m = restoreBackup(inc); setInc(null); onRestored(); notify(`불러왔어요 · 새 오디오북 ${m.added}개, 최신으로 바뀐 것 ${m.updated}개`) }
    catch (x) { setErr(x.message) }
  }

  return (
    <section className="screen" aria-labelledby="backup-title">
      <h1 id="backup-title" className="h1">학습 기록 백업</h1>
      <p className="caption">폰을 바꾸거나 브라우저 기록을 지우기 전에 저장해 두세요</p>

      <div className="card">
        <p className="h2" style={{ fontSize: 15 }}>이 폰에 있는 것</p>
        <div className="stat-grid" style={{ margin: '10px 0 0' }}>
          <div className="stat-tile"><span className="caption">오디오북</span><b className="num">{cur.projects.length}<small>개</small></b></div>
          <div className="stat-tile"><span className="caption">문장</span><b className="num">{cur.projects.reduce((a, p) => a + (p.sentences?.length || 0), 0)}<small>개</small></b></div>
          <div className="stat-tile"><span className="caption">연습한 문장</span><b className="num">{nScored(cur.scores)}<small>개</small></b></div>
        </div>
        <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} onClick={save} disabled={!cur.projects.length}>
          <Icon name="box" size={18} /> 백업 파일 저장</button>
        <p className="caption" style={{ margin: '8px 0 0' }}>문장표·점수·연습 기록·학습 설정이 들어가요. 내 녹음 파일은 크기가 커서 빠져요.</p>
      </div>

      <div className="card">
        <p className="h2" style={{ fontSize: 15 }}>백업 파일 불러오기</p>
        <p className="caption" style={{ margin: '4px 0 10px' }}>지금 기록은 지우지 않고 합쳐요. 같은 오디오북은 더 최근에 고친 쪽, 점수는 높은 쪽을 남겨요.</p>
        <input ref={file} type="file" accept=".json,application/json" onChange={pick} hidden />
        <button className="btn btn-secondary btn-block" onClick={() => file.current?.click()}>백업 파일 고르기</button>
        {inc && (
          <div className="score-box" role="status">
            <p style={{ margin: '0 0 6px', fontWeight: 700 }}>이 파일에 있는 것</p>
            <p className="caption num" style={{ margin: 0 }}>오디오북 {inc.projects.length}개 · 연습한 문장 {nScored(inc.scores)}개{inc.at ? ` · ${new Date(inc.at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} 저장` : ''}</p>
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setInc(null)}>취소</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={restore}>합쳐서 불러오기</button>
            </div>
          </div>)}
        {err && <p className="form-err" role="alert" style={{ marginTop: 10 }}>{err}</p>}
      </div>
    </section>
  )
}
