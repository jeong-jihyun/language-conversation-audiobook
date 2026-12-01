import { useState } from 'react'
import Check from './Check.jsx'
import Build from './Build.jsx'
import Backup from './Backup.jsx'

// 내보내기: 1. 문장표 검수 → 2. 듣기용 MP3·교재 PDF 만들기 · 3. 학습 기록 백업·복원
export default function Export(props) {
  const [seg, setSeg] = useState('check')
  return (
    <>
      <div className="seg export-seg" style={{ padding: "8px 20px 0" }} role="group" aria-label="내보내기 단계">
        <button type="button" className="choice-pill sm" aria-pressed={seg === 'check'} onClick={() => setSeg('check')}>1. 검수</button>
        <button type="button" className="choice-pill sm" aria-pressed={seg === 'build'} onClick={() => setSeg('build')}>2. MP3·PDF</button>
        <button type="button" className="choice-pill sm" aria-pressed={seg === 'backup'} onClick={() => setSeg('backup')}>3. 백업</button>
      </div>
      {seg === 'check' ? <Check {...props} goBuild={() => setSeg('build')} />
        : seg === 'build' ? <Build {...props} goCheck={() => setSeg('check')} />
        : <Backup {...props} />}
    </>
  )
}
