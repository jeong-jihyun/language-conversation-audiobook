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

// 문장별 연습 기록 (기록 탭에서 씀)
// { pid: { no: { best, last, tries, reps, rbest, at } } }  tries=채점 횟수, reps=따라 말하기 횟수, rbest=뜻 보고 말하기 최고점
const KEY = 'lingobook.scores.v1'
const DAY = 'lingobook.daily.v1'          // { 'YYYY-MM-DD': { pid: 연습 횟수 } }
export const HARD = 70                     // 최고 점수가 이보다 낮으면 '어려운 문장'
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') } catch { return {} } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* 저장 공간 부족 */ } }
export const loadScores = () => read(KEY)
export const loadDaily = () => read(DAY)

function bump(pid) {
  const d = read(DAY); const t = today(); const day = d[t] || (d[t] = {})
  day[pid] = (day[pid] || 0) + 1
  // 60일 넘은 날은 지움 (저장 공간 아끼기)
  const cut = today(new Date(Date.now() - 60 * 864e5))
  for (const k of Object.keys(d)) if (k < cut) delete d[k]
  write(DAY, d)
}
function upd(pid, no, fn) {
  const all = read(KEY); const p = all[pid] || (all[pid] = {})
  const s = { best: 0, last: 0, tries: 0, reps: 0, ...(p[no] || {}) }
  p[no] = { ...fn(s), at: new Date().toISOString() }
  write(KEY, all); bump(pid)
  return p[no]
}
export function saveScore(pid, no, score, recall = false) {
  return upd(pid, no, s => ({ ...s, best: Math.max(s.best, score), last: score, tries: s.tries + 1,
    ...(recall ? { rbest: Math.max(s.rbest || 0, score) } : {}) }))
}
export const logFollow = (pid, no) => upd(pid, no, s => ({ ...s, reps: s.reps + 1 }))
export function clearScores(pid) {
  const all = read(KEY); delete all[pid]; write(KEY, all)
  const d = read(DAY); for (const k of Object.keys(d)) delete d[k][pid]; write(DAY, d)
}

// 기록 탭 요약: 문장표와 기록을 합쳐 계산
export function summarize(pid, rows) {
  const s = read(KEY)[pid] || {}; const d = read(DAY)
  const items = rows.map(r => ({ row: r, rec: s[r.no] || null }))
  const scored = items.filter(x => x.rec?.tries)
  const week = Array.from({ length: 7 }, (_, k) => {
    const dt = new Date(Date.now() - (6 - k) * 864e5)
    return { day: today(dt), wd: '일월화수목금토'[dt.getDay()], n: d[today(dt)]?.[pid] || 0 }
  })
  return {
    items,
    practiced: items.filter(x => x.rec && (x.rec.tries || x.rec.reps)).length,
    avgBest: scored.length ? Math.round(scored.reduce((a, x) => a + x.rec.best, 0) / scored.length) : null,
    hard: scored.filter(x => x.rec.best < HARD),
    todayN: week[6].n,
    week,
  }
}
