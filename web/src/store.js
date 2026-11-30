// 프로젝트를 폰 브라우저(localStorage)에 저장 — 로그인 없음, 이 기기에서만 보임
const KEY = 'lingobook.projects.v1'

export const LANGS = [
  { id: 'en', label: '영어', flag: '🇺🇸' },
  { id: 'ja', label: '일본어', flag: '🇯🇵' },
  { id: 'zh', label: '중국어', flag: '🇨🇳' },
  { id: 'es', label: '스페인어', flag: '🇪🇸' },
  { id: 'fr', label: '프랑스어', flag: '🇫🇷' },
]
export const TOPICS = [
  { id: 'travel', label: '여행', icon: 'plane', bg: 'linear-gradient(135deg,#DCE9FF,#B9CCFF)', fg: '#3D5BD9' },
  { id: 'business', label: '비즈니스', icon: 'bag', bg: 'linear-gradient(135deg,#F3E6DA,#E3C9B0)', fg: '#8A5A33' },
  { id: 'daily', label: '일상회화', icon: 'cup', bg: 'linear-gradient(135deg,#FFF0E0,#FFDCC2)', fg: '#C46A2B' },
]
export const LEVELS = [{ id: 'beginner', label: '초급' }, { id: 'intermediate', label: '중급' }, { id: 'advanced', label: '고급' }]

// UI 설계서 상태 모델 → 화면에 보일 이름·진행률
export const STATUS = {
  draft: { label: '초안', pct: 5, chip: 'chip-brand' },
  sheet_ready: { label: '문장표 준비됨', pct: 25, chip: 'chip-brand' },
  checking: { label: '검수 중', pct: 35, chip: 'chip-brand' },
  check_failed: { label: '검수 오류', pct: 35, chip: 'chip-err' },
  check_passed: { label: '검수 통과', pct: 50, chip: 'chip-ok' },
  building: { label: '제작 중', pct: 75, chip: 'chip-brand' },
  completed: { label: '완료', pct: 100, chip: 'chip-ok' },
  failed: { label: '제작 실패', pct: 75, chip: 'chip-err' },
}

export const find = (list, id) => list.find(x => x.id === id)

export function loadProjects() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch { return [] }
}
// 저장 실패(사생활 보호 모드·용량 초과)는 false 로 알려 화면에서 안내
export function saveProjects(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true } catch { return false }
}

export function newProject({ title, lang, topic, level }) {
  const now = new Date().toISOString()
  const id = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now())
  return { id, title, lang, topic, level, status: 'draft', sentences: [], createdAt: now, updatedAt: now }
}

export function autoTitle({ lang, topic }) {
  return `${find(TOPICS, topic)?.label ?? ''} ${find(LANGS, lang)?.label ?? ''} 회화`.trim()
}

export function fmtDate(iso) {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}
