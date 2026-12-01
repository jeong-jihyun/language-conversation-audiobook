// 발음 점수: 폰 받아쓰기 결과를 원래 문장과 단어 단위로 맞춰 일치율을 계산
// 주의: 진짜 발음 평가가 아니라 "폰이 그 문장으로 알아들었는가"를 재는 것
const CJK = new Set(['ja', 'zh'])   // 띄어쓰기가 없는 언어는 글자 단위로 비교

export function tokens(text, lang) {
  const t = String(text || '').toLowerCase()
    .normalize('NFKC')
    .replace(/[’']/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
  if (CJK.has(lang)) return [...t.replace(/\s+/g, '')]
  return t.split(/\s+/).filter(Boolean)
}

// 원래 문장 단어마다 맞음/틀림 표시 (최장 공통 부분열)
export function compare(target, heard, lang) {
  const a = tokens(target, lang), b = tokens(heard, lang)
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const ok = new Array(a.length).fill(false)
  let i = 0, j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { ok[i] = true; i++; j++ } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++
  }
  const hit = ok.filter(Boolean).length
  // 더 말한 단어가 많으면 조금 깎음 (아무 말이나 길게 해서 점수 얻는 것 방지)
  const extra = Math.max(0, b.length - hit)
  const score = a.length ? Math.max(0, Math.round((hit - extra * 0.25) / a.length * 100)) : 0
  return { words: a.map((w, k) => ({ w, ok: ok[k] })), score: Math.min(100, score) }
}

// 여러 받아쓰기 후보 중 가장 점수 높은 것
export function bestOf(target, candidates, lang) {
  return candidates.reduce((best, h) => { const r = { ...compare(target, h, lang), heard: h }; return !best || r.score > best.score ? r : best }, null)
}

export const scoreLabel = (s) => s >= 90 ? '아주 좋아요' : s >= 70 ? '좋아요' : s >= 50 ? '조금만 더' : '다시 해 봐요'

// 문장별 점수 기록 (9단계 기록 탭에서도 씀)
const KEY = 'lingobook.scores.v1'
export function loadScores() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
export function saveScore(pid, no, score) {
  const all = loadScores(); const p = all[pid] || (all[pid] = {})
  const s = p[no] || { best: 0, last: 0, tries: 0 }
  p[no] = { best: Math.max(s.best, score), last: score, tries: s.tries + 1, at: new Date().toISOString() }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* 저장 공간 부족 */ }
  return p[no]
}
