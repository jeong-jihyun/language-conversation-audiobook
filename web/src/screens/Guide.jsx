import { Icon } from '../icons.jsx'

/* 1단계 확인용 디자인 가이드 */
const SWATCH = [['ink', '#1E1B3A'], ['brand', '#7C4DFF'], ['brand-dark', '#5B2FD6'], ['brand-soft', '#EFE8FF'],
  ['canvas', '#F7F3FF'], ['success', '#16845B'], ['warning', '#B7791F'], ['danger', '#C2413B']]
export default function Guide({ back }) {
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

