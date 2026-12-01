// 학습 기록 백업·복원: 오디오북(문장표)·점수·일별 연습·학습 설정을 파일 하나로
// 녹음 파일(IndexedDB)은 크기가 커서 넣지 않음
const K = { projects: 'lingobook.projects.v1', scores: 'lingobook.scores.v1', daily: 'lingobook.daily.v1', prefs: 'lingobook.learn.v1' }
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d } catch { return d } }

export function makeBackup() {
  return { app: 'lingobook', v: 1, at: new Date().toISOString(),
    projects: read(K.projects, []), scores: read(K.scores, {}), daily: read(K.daily, {}), prefs: read(K.prefs, {}) }
}
export const backupName = (d = new Date()) => `lingobook-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`

// 파일 내용 확인: 잘못된 파일이면 이유를 던짐
export function parseBackup(text) {
  let b
  try { b = JSON.parse(text) } catch { throw new Error('백업 파일을 읽지 못했어요. LINGOBOOK에서 받은 .json 파일인지 확인해 주세요.') }
  if (!b || b.app !== 'lingobook' || !Array.isArray(b.projects)) throw new Error('LINGOBOOK 백업 파일이 아니에요.')
  if (b.v > 1) throw new Error('더 새 버전 앱에서 만든 백업이에요. 앱을 새로고침한 뒤 다시 해 주세요.')
  return { projects: b.projects.filter(p => p && p.id), scores: b.scores || {}, daily: b.daily || {}, prefs: b.prefs || {}, at: b.at }
}

// 지금 폰의 기록과 합치기 (지우지 않음):
//  오디오북 = 같은 것이면 더 최근에 고친 쪽 · 점수 = 문장별 최고점은 큰 값, 나머지는 더 최근 기록 · 일별 연습 = 큰 값
export function mergeBackup(cur, inc) {
  const byId = new Map(cur.projects.map(p => [p.id, p]))
  let added = 0, updated = 0
  for (const p of inc.projects) {
    const c = byId.get(p.id)
    if (!c) { byId.set(p.id, p); added++ }
    else if ((p.updatedAt || '') > (c.updatedAt || '')) { byId.set(p.id, p); updated++ }
  }
  const projects = [...byId.values()].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))

  const scores = JSON.parse(JSON.stringify(cur.scores || {}))
  for (const [pid, rows] of Object.entries(inc.scores || {})) {
    const t = scores[pid] || (scores[pid] = {})
    for (const [no, r] of Object.entries(rows || {})) {
      const c = t[no]
      if (!c) { t[no] = r; continue }
      const newer = (r.at || '') > (c.at || '') ? r : c
      t[no] = { ...newer, best: Math.max(c.best || 0, r.best || 0),
        ...(c.rbest != null || r.rbest != null ? { rbest: Math.max(c.rbest || 0, r.rbest || 0) } : {}),
        tries: Math.max(c.tries || 0, r.tries || 0), reps: Math.max(c.reps || 0, r.reps || 0) }
    }
  }
  const daily = JSON.parse(JSON.stringify(cur.daily || {}))
  for (const [day, m] of Object.entries(inc.daily || {})) {
    const t = daily[day] || (daily[day] = {})
    for (const [pid, n] of Object.entries(m || {})) t[pid] = Math.max(t[pid] || 0, n || 0)
  }
  const prefs = Object.keys(cur.prefs || {}).length ? cur.prefs : (inc.prefs || {})
  return { projects, scores, daily, prefs, added, updated }
}

export function restoreBackup(inc) {
  const m = mergeBackup(makeBackup(), inc)
  try {
    localStorage.setItem(K.projects, JSON.stringify(m.projects))
    localStorage.setItem(K.scores, JSON.stringify(m.scores))
    localStorage.setItem(K.daily, JSON.stringify(m.daily))
    localStorage.setItem(K.prefs, JSON.stringify(m.prefs))
  } catch { throw new Error('폰 저장 공간이 부족해 불러오지 못했어요. 사생활 보호 모드인지도 확인해 주세요.') }
  return m
}
