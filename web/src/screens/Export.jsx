import { useState } from 'react'
import Check from './Check.jsx'
import Build from './Build.jsx'

// 내보내기: 판매·공유용 MP3·교재 PDF 만들기 (검수 → 만들기)
export default function Export(props) {
  const [seg, setSeg] = useState('check')
  return (
    <>
      <div className="seg seg2" style={{ padding: '8px 20px 0' }}>
        <button type="button" className="choice-pill sm" aria-pressed={seg === 'check'} onClick={() => setSeg('check')}>1. 검수</button>
        <button type="button" className="choice-pill sm" aria-pressed={seg === 'build'} onClick={() => setSeg('build')}>2. MP3·PDF</button>
      </div>
      {seg === 'check'
        ? <Check {...props} goBuild={() => setSeg('build')} />
        : <Build {...props} goCheck={() => setSeg('check')} />}
    </>
  )
}
