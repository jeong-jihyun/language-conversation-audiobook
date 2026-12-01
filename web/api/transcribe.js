// AI 받아쓰기(Gemini 무료 등급): 폰 받아쓰기가 안 되는 브라우저용 발음 점수 보조
// POST /api/transcribe?lang=en  (본문: audio/wav, 2MB 이하) → { text }
const LANG = { en: 'English', ja: 'Japanese', zh: 'Chinese (Mandarin)', es: 'Spanish', fr: 'French' }
const MODELS = [process.env.GEMINI_MODEL || 'gemini-2.5-flash', 'gemini-2.5-flash-lite']
const MAX = 2 * 1024 * 1024
export const config = { maxDuration: 30 }

async function readBody(req) {
  const chunks = []; let n = 0
  for await (const c of req) { n += c.length; if (n > MAX) throw Object.assign(new Error('big'), { code: 413 }); chunks.push(c) }
  return Buffer.concat(chunks)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST만 가능해요.' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ message: 'AI 키가 설정되지 않았어요.' })
  const lang = LANG[req.query.lang] ? req.query.lang : 'en'
  let audio
  try { audio = await readBody(req) } catch (e) { return res.status(e.code || 400).json({ message: '녹음이 너무 길어요 (2MB 이하).' }) }
  if (audio.length < 2000 || audio.toString('ascii', 0, 4) !== 'RIFF') return res.status(400).json({ message: '녹음 형식이 올바르지 않아요.' })
  const t0 = Date.now()
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [
      { inline_data: { mime_type: 'audio/wav', data: audio.toString('base64') } },
      { text: `Transcribe exactly what the speaker says in ${LANG[lang]}. Do not correct grammar or pronunciation mistakes, do not translate, do not add punctuation explanations. Output only the transcript. If there is no speech, output nothing.` },
    ] }],
    generationConfig: { temperature: 0, thinkingConfig: { thinkingBudget: 0 } },
  })
  let last
  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body })
    last = { status: r.status, data: await r.json().catch(() => ({})), model }
    if (r.status === 200) break
    if (![404, 429, 500, 503].includes(r.status)) break
  }
  console.log('[transcribe]', JSON.stringify({ model: last.model, status: last.status, bytes: audio.length, ms: Date.now() - t0 }))
  if (last.status === 429) return res.status(429).json({ message: 'AI 무료 사용량이 잠시 꽉 찼어요. 1분 뒤 다시 해 주세요.' })
  if (last.status !== 200) return res.status(502).json({ message: `AI 받아쓰기 오류(${last.status}).` })
  const text = (last.data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim()
  return res.status(200).json({ text })
}
