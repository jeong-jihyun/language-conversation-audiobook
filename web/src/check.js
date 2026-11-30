// 검수 — 엔진 audiobook_builder/sheet.py check_rows 와 같은 규칙 (행 번호는 CSV 줄 기준, 2부터)
export const MAX_TEXT_LEN = 120 // config/settings.json max_text_len
const LABEL = { no: '번호', situation: '상황', text: '문장', meaning: '뜻' }

export function checkRows(rows, maxLen = MAX_TEXT_LEN) {
  const problems = [], seenText = {}, seenNo = {}
  rows.forEach((r, k) => {
    const line = k + 2
    const add = (msg) => problems.push({ idx: k, line, no: r.no, msg })
    for (const c of ['no', 'situation', 'text', 'meaning']) if (!String(r[c] ?? '').trim()) add(`'${LABEL[c]}' 칸이 비어 있어요`)
    const no = String(r.no ?? '').trim()
    if (no && !/^\d+$/.test(no)) add('번호는 숫자여야 해요')
    else if (no && seenNo[no]) add(`번호 ${no}이(가) ${seenNo[no]}행과 겹쳐요`)
    else if (no) seenNo[no] = line
    const t = String(r.text ?? '').trim().toLowerCase()
    if (t) { if (seenText[t]) add(`같은 문장이 ${seenText[t]}행에도 있어요`); else seenText[t] = line }
    const len = String(r.text ?? '').length
    if (len > maxLen) add(`문장이 너무 길어요 (${len}자 > ${maxLen}자)`)
  })
  return problems
}

// 막지는 않지만 알려 주면 좋은 것
export function checkHints(rows) {
  const noPron = rows.filter(r => !String(r.pronunciation ?? '').trim()).length
  const hints = []
  if (noPron) hints.push(`발음이 빈 문장 ${noPron}개 — 교재 PDF에 발음 줄이 비어 보여요`)
  return hints
}
