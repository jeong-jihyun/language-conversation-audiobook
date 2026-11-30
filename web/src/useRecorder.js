import { useEffect, useRef, useState } from 'react'

// 마이크 녹음 공통 부품: start(최대 초) → stop → onDone(blob)
export function useRecorder() {
  const [state, setState] = useState('idle')   // idle | recording
  const [sec, setSec] = useState(0)
  const [err, setErr] = useState('')
  const mr = useRef(null), stream = useRef(null), timer = useRef(null), chunks = useRef([])

  const release = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; clearInterval(timer.current) }
  useEffect(() => () => { try { mr.current?.state === 'recording' && mr.current.stop() } catch { /* */ } release() }, [])

  const start = async (maxSec, onDone) => {
    if (state === 'recording') return false
    setErr('')
    if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) { setErr('이 브라우저는 녹음을 지원하지 않아요. 크롬이나 사파리 최신 버전에서 열어 주세요.'); return false }
    try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }) }
    catch { setErr('마이크 권한이 필요해요. 주소창 옆 자물쇠 → 마이크 → 허용으로 바꿔 주세요.'); return false }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || ''
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined)
    chunks.current = []
    rec.ondataavailable = e => e.data.size && chunks.current.push(e.data)
    rec.onstop = () => {
      release(); setState('idle')
      const blob = new Blob(chunks.current, { type: rec.mimeType || type || 'audio/webm' })
      if (blob.size < 1500) { setErr('녹음이 너무 짧아요. 다시 해 주세요.'); return }
      onDone(blob)
    }
    mr.current = rec; rec.start(); setState('recording'); setSec(0)
    const t0 = Date.now()
    timer.current = setInterval(() => { const s = (Date.now() - t0) / 1000; setSec(s); if (s >= maxSec) stop() }, 100)
    return true
  }
  const stop = () => { if (mr.current?.state === 'recording') mr.current.stop() }
  return { state, sec, err, setErr, start, stop }
}
