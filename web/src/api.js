// 엔진 서버(Render 무료) 호출 — 잠들어 있으면 깨우는 데 최대 1분쯤 걸림
export const API = import.meta.env.VITE_API_BASE || 'https://lingobook-studio-api.onrender.com'

async function req(path, opt = {}, ms = 90000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms)
  try {
    const r = await fetch(API + path, { ...opt, signal: ctl.signal, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) { const e = new Error(data.detail?.message || `서버 오류 ${r.status}`); e.detail = data.detail; e.status = r.status; throw e }
    return data
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('서버 응답이 없어요. 잠시 후 다시 눌러 주세요.')
    if (e.message === 'Failed to fetch') throw new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.')
    throw e
  } finally { clearTimeout(t) }
}

export const health = () => req('/health', {}, 90000)
export const createJob = (body) => req('/api/v1/jobs', { method: 'POST', body: JSON.stringify(body) })
export const jobStatus = (id) => req(`/api/v1/jobs/${id}`, {}, 20000)
export const deleteJob = (id) => req(`/api/v1/jobs/${id}`, { method: 'DELETE' }, 20000).catch(() => {})
export const fileUrl = (id, name, dl = false) => `${API}/api/v1/jobs/${id}/files/${encodeURIComponent(name)}${dl ? '?dl=1' : ''}`
