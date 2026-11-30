// 녹음 저장소 — 폰 브라우저 IndexedDB (용량이 커도 localStorage 처럼 막히지 않음)
const DB = 'lingobook', STORE = 'recordings'
let dbp
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
  return dbp
}
async function tx(mode, fn) {
  const d = await db()
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode); const st = t.objectStore(STORE)
    const out = fn(st); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error)
  })
}
const key = (pid, no) => `${pid}:${no}`
export const putRec = (pid, no, blob) => tx('readwrite', st => st.put({ blob, type: blob.type, at: Date.now() }, key(pid, no)))
export const delRec = (pid, no) => tx('readwrite', st => st.delete(key(pid, no)))
export async function getRec(pid, no) { return tx('readonly', st => st.get(key(pid, no))) }
// 이 프로젝트의 녹음 목록 { no: { blob, type, at } }
export async function listRecs(pid) {
  const d = await db()
  return new Promise((res, rej) => {
    const out = {}; const t = d.transaction(STORE, 'readonly')
    const req = t.objectStore(STORE).openCursor(IDBKeyRange.bound(`${pid}:`, `${pid}:￿`))
    req.onsuccess = () => { const c = req.result; if (c) { out[c.key.slice(pid.length + 1)] = c.value; c.continue() } else res(out) }
    req.onerror = () => rej(req.error)
  })
}
export async function clearProject(pid) { const all = await listRecs(pid); await Promise.all(Object.keys(all).map(no => delRec(pid, no))) }
export const extOf = (type = '') => type.includes('webm') ? 'webm' : type.includes('mp4') || type.includes('aac') || type.includes('m4a') ? 'm4a'
  : type.includes('ogg') ? 'ogg' : type.includes('mpeg') || type.includes('mp3') ? 'mp3' : type.includes('wav') ? 'wav' : 'webm'
