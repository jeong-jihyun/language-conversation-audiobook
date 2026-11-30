// 문장표 CSV 읽기/쓰기 — 엔진(sheet.py)과 같은 열 규칙
// 필수: no, situation, text, meaning / 선택: pronunciation, speaker
export const REQUIRED = ['no', 'situation', 'text', 'meaning']
export const OPTIONAL = ['pronunciation', 'speaker']
export const COLUMNS = [...REQUIRED, ...OPTIONAL]
export const MAX_ROWS = 2000

// RFC4180 따옴표 규칙 + 예전 샘플의 \, (역슬래시 쉼표) 표기도 쉼표로 읽음
function parseLines(text) {
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false }
      else cell += c
    } else if (c === '"' && cell === '') q = true
    else if (c === '\\' && text[i + 1] === ',') { cell += ','; i++ }
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(v => v.trim() !== ''))
}

/** @returns {{ rows: object[], error?: string, ignored: string[] }} */
export function parseCSV(text) {
  const lines = parseLines(text.replace(/^﻿/, ''))
  if (!lines.length) return { rows: [], error: '빈 파일이에요.', ignored: [] }
  const head = lines[0].map(h => h.trim().toLowerCase())
  const missing = REQUIRED.filter(c => !head.includes(c))
  if (missing.length) return { rows: [], error: `필요한 열이 없어요: ${missing.join(', ')}\n첫 줄은 no,situation,text,meaning,pronunciation 이어야 해요.`, ignored: [] }
  const ignored = head.filter(h => h && !COLUMNS.includes(h))
  const body = lines.slice(1)
  if (!body.length) return { rows: [], error: '제목 줄만 있고 문장이 없어요.', ignored }
  if (body.length > MAX_ROWS) return { rows: [], error: `문장이 너무 많아요 (${body.length}줄, 최대 ${MAX_ROWS}줄).`, ignored }
  const rows = body.map(cells => {
    const r = {}
    COLUMNS.forEach(c => { const k = head.indexOf(c); r[c] = k >= 0 ? (cells[k] ?? '').trim() : '' })
    return r
  })
  return { rows, ignored }
}

const esc = (v = '') => /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
export function toCSV(rows) {
  const cols = rows.some(r => r.speaker) ? COLUMNS : COLUMNS.filter(c => c !== 'speaker')
  return '﻿' + [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\r\n') + '\r\n'
}

export function nextNo(rows) {
  return rows.reduce((m, r) => Math.max(m, /^\d+$/.test(r.no) ? Number(r.no) : 0), 0) + 1
}
