// AI 채점용 녹음: 마이크 소리를 16kHz 모노 WAV 로 직접 만든다 (Gemini 가 확실히 읽는 형식)
export async function recordWav({ maxSec = 8, onTick, signal } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  const src = ctx.createMediaStreamSource(stream)
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  const chunks = []
  proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  src.connect(proc); proc.connect(ctx.destination)
  const t0 = Date.now()
  await new Promise(res => {
    const t = setInterval(() => {
      const s = (Date.now() - t0) / 1000; onTick?.(s)
      if (s >= maxSec || signal?.stopped) { clearInterval(t); res() }
    }, 100)
  })
  proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop())
  const rate = ctx.sampleRate; await ctx.close()
  return encodeWav(downsample(concat(chunks), rate, 16000), 16000)
}

const concat = (cs) => { const out = new Float32Array(cs.reduce((n, c) => n + c.length, 0)); let o = 0; for (const c of cs) { out.set(c, o); o += c.length } return out }
function downsample(buf, from, to) {
  if (from === to) return buf
  const r = from / to, out = new Float32Array(Math.floor(buf.length / r))
  for (let i = 0; i < out.length; i++) { const a = Math.floor(i * r), b = Math.min(buf.length, Math.floor((i + 1) * r)); let s = 0; for (let k = a; k < b; k++) s += buf[k]; out[i] = s / Math.max(1, b - a) }
  return out
}
function encodeWav(pcm, rate) {
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2))
  const w = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true) }
  return new Blob([v], { type: 'audio/wav' })
}
