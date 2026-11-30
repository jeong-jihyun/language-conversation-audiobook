// 폰 내장 음성(Web Speech API)으로 원어민 문장 읽기 — 무료, 서버 필요 없음
export const LANG_TAG = { en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', es: 'es-ES', fr: 'fr-FR' }
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

// 목소리 목록은 늦게 채워지는 브라우저가 많아서 잠깐 기다림
export function loadVoices(timeout = 1500) {
  return new Promise(res => {
    if (!canSpeak()) return res([])
    const v = speechSynthesis.getVoices()
    if (v.length) return res(v)
    const t = setTimeout(() => res(speechSynthesis.getVoices()), timeout)
    speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); res(speechSynthesis.getVoices()) }, { once: true })
  })
}
export const voicesFor = (voices, lang) => voices.filter(v => v.lang?.toLowerCase().replace('_', '-').startsWith(lang))

// 문장 읽기. 끝나면 resolve (일부 기기에서 onend 가 안 오는 문제 → 예상 시간 + 3초 뒤 강제로 끝냄)
export function speak(text, { lang, voice, rate = 1 } = {}) {
  return new Promise(res => {
    if (!canSpeak()) return res(false)
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = LANG_TAG[lang] || lang; u.rate = rate
    if (voice) u.voice = voice
    let done = false
    const finish = (ok) => { if (!done) { done = true; clearTimeout(t); res(ok) } }
    const t = setTimeout(() => finish(true), (estimateSec(text) / rate + 3) * 1000)
    u.onend = () => finish(true); u.onerror = () => finish(false)
    speechSynthesis.speak(u)
  })
}
export const stopSpeak = () => canSpeak() && speechSynthesis.cancel()
// 말하는 데 걸릴 시간 추정 (따라 말하기 녹음 시간에도 씀)
export const estimateSec = (text = '') => Math.max(1.5, Math.min(15, text.length * 0.075 + 0.8))
