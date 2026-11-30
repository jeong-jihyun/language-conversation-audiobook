// Vercel 서버 함수: Gemini 무료 등급으로 회화 대화문 생성
// 키는 Vercel 환경변수 GEMINI_API_KEY 에만 있고 화면(브라우저)에는 내려가지 않음
const LANG = { en: '영어', ja: '일본어', zh: '중국어(간체)', es: '스페인어', fr: '프랑스어' }
const TOPIC = { travel: '여행', business: '비즈니스', daily: '일상회화' }
const LEVEL = { beginner: '초급(짧고 쉬운 문장)', intermediate: '중급', advanced: '고급(자연스러운 관용 표현 포함)' }
const PER_SITUATION = 8
const MODELS = [process.env.GEMINI_MODEL || 'gemini-2.5-flash', 'gemini-2.5-flash-lite']

const schema = {
  type: 'OBJECT',
  properties: {
    situations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          lines: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { speaker: { type: 'STRING' }, text: { type: 'STRING' }, meaning: { type: 'STRING' }, pronunciation: { type: 'STRING' } },
              required: ['speaker', 'text', 'meaning', 'pronunciation'],
            },
          },
        },
        required: ['name', 'lines'],
      },
    },
  },
  required: ['situations'],
}

export function buildPrompt({ lang, topic, level, count, names }) {
  return [
    `${LANG[lang]} 회화 오디오북용 대화문을 새로 지어 주세요. 주제: ${TOPIC[topic]}, 난이도: ${LEVEL[level]}.`,
    names.length ? `상황 이름: ${names.join(', ')} (이 순서대로 ${count}개)` : `주제에 어울리는 서로 다른 상황 ${count}개를 정하고 짧은 한국어 이름을 붙이세요 (예: 공항 체크인).`,
    `각 상황마다 두 사람이 번갈아 말하는 대화 ${PER_SITUATION}줄. 두 사람 이름은 그 언어권에 흔한 짧은 이름(영문 대문자 표기).`,
    `text: ${LANG[lang]} 문장, 120자 이하. meaning: 자연스러운 한국어 뜻. pronunciation: 한글로 적은 읽는 소리.`,
    '기존 교재·책·드라마의 문장을 그대로 옮기지 말고 직접 지으세요. 같은 문장을 반복하지 마세요.',
  ].join('\n')
}

async function callGemini(model, key, prompt) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.9, thinkingConfig: { thinkingBudget: 0 } },
    }),
  })
  const body = await r.json().catch(() => ({}))
  if (r.status !== 200) console.log('[generate] gemini error', model, r.status, JSON.stringify(body).slice(0, 300))
  return { status: r.status, body }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ code: 'METHOD', message: 'POST만 가능해요.' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(503).json({ code: 'PROVIDER_UNAVAILABLE', message: 'AI 키가 아직 설정되지 않았어요.' })

  const b = req.body || {}
  const count = Math.min(5, Math.max(1, Number(b.count) || 1))
  const names = (Array.isArray(b.names) ? b.names : []).map(s => String(s).trim().slice(0, 30)).filter(Boolean).slice(0, count)
  if (!LANG[b.lang] || !TOPIC[b.topic] || !LEVEL[b.level]) return res.status(400).json({ code: 'BAD_REQUEST', message: '언어·주제·난이도 값이 잘못됐어요.' })

  const prompt = buildPrompt({ lang: b.lang, topic: b.topic, level: b.level, count, names })
  let last, used
  const t0 = Date.now()
  for (const model of MODELS) {
    used = model
    last = await callGemini(model, key, prompt)
    if (last.status === 200) break
    if (![404, 429, 500, 503].includes(last.status)) break   // 다른 오류는 다음 모델로 넘기지 않음
  }
  console.log('[generate]', JSON.stringify({ model: used, status: last.status, ms: Date.now() - t0, lang: b.lang, count }))
  if (last.status === 429) return res.status(429).json({ code: 'RATE_LIMIT', message: '무료 사용량이 잠시 꽉 찼어요. 1분쯤 뒤에 다시 눌러 주세요.' })
  if (last.status !== 200) return res.status(502).json({ code: 'AI_FAILED', message: `AI 응답 오류(${last.status}). 잠시 후 다시 시도해 주세요.` })

  try {
    const txt = last.body.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
    const data = JSON.parse(txt)
    const situations = (data.situations || []).slice(0, count).map(s => ({
      name: String(s.name || '').trim().slice(0, 30) || '상황',
      lines: (s.lines || []).slice(0, PER_SITUATION + 2).map(l => ({
        speaker: String(l.speaker || '').trim().toUpperCase().slice(0, 20),
        text: String(l.text || '').trim(),
        meaning: String(l.meaning || '').trim(),
        pronunciation: String(l.pronunciation || '').trim(),
      })).filter(l => l.text),
    })).filter(s => s.lines.length)
    if (!situations.length) throw new Error('empty')
    console.log('[generate] ok', situations.map(x => x.lines.length).join(','))
    return res.status(200).json({ situations })
  } catch (e) {
    console.log('[generate] parse fail', String(e).slice(0, 200))
    return res.status(502).json({ code: 'AI_FAILED', message: 'AI가 만든 결과를 읽지 못했어요. 다시 눌러 주세요.' })
  }
}
