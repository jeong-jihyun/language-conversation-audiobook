// AI 성우(Microsoft 신경망 음성, msedge-tts) — 명상 앱과 같은 방식
// GET /api/tts?v=<성우 id>&t=<문장>&p=<톤 Hz 보정>&r=<속도 % 보정>  →  audio/mpeg
// 같은 주소는 Vercel CDN·브라우저에 저장돼 다음부터 바로 재생됨. 비공식 도구라 판매용 내보내기에서는 약관 확인 경고
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts'
import { findVoice } from '../src/voices.js'

export const config = { maxDuration: 30 }
const MAX_CHARS = 200
const BASE_RATE = -10   // 명상 앱처럼 모든 목소리를 조금 느리게 → 부드럽게 들림
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d }
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'GET만 가능해요.' })
  const v = findVoice(String(req.query.v || ''))
  const text = String(req.query.t || '').trim()
  if (!v) return res.status(400).json({ message: '모르는 성우예요.' })
  if (!text || text.length > MAX_CHARS) return res.status(400).json({ message: `문장은 1~${MAX_CHARS}자여야 해요.` })
  const pitch = v.pitch + num(req.query.p, 0, -10, 10)
  const rate = BASE_RATE + v.rate + num(req.query.r, 0, -30, 20)
  const t0 = Date.now()
  const tts = new MsEdgeTTS()
  try {
    await tts.setMetadata(v.engine, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3)
    const { audioStream } = tts.toStream(esc(text), { pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz`, rate: `${rate >= 0 ? '+' : ''}${rate}%` })
    const chunks = []
    for await (const c of audioStream) chunks.push(c)
    const mp3 = Buffer.concat(chunks)
    if (mp3.length < 500) throw new Error('empty audio')
    console.log('[tts]', JSON.stringify({ v: v.id, chars: text.length, bytes: mp3.length, ms: Date.now() - t0 }))
    res.setHeader('Content-Type', 'audio/mpeg')
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    return res.status(200).send(mp3)
  } catch (e) {
    console.log('[tts] fail', v.id, String(e).slice(0, 200))
    return res.status(502).json({ message: 'AI 음성을 만들지 못했어요.' })
  } finally { try { tts.close() } catch { /* */ } }
}
