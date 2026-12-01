// AI 성우 목록 (Microsoft 신경망 음성, 명상 앱과 같은 방식). 화면과 api/tts.js 가 함께 씀
// pitch(Hz)·rate(%) 는 성우 기본값 — 사용자가 톤·속도를 더하거나 뺄 수 있음
export const VOICES = {
  en: [
    { id: 'en-jenny', name: 'Jenny', gender: 'female', desc: '부드럽고 따뜻한 여성', engine: 'en-US-JennyNeural', pitch: 0, rate: -4 },
    { id: 'en-aria', name: 'Aria', gender: 'female', desc: '밝고 또렷한 여성', engine: 'en-US-AriaNeural', pitch: 0, rate: 0 },
    { id: 'en-emma', name: 'Emma', gender: 'female', desc: '자연스러운 대화체 여성', engine: 'en-US-EmmaMultilingualNeural', pitch: 0, rate: 0 },
    { id: 'en-guy', name: 'Guy', gender: 'male', desc: '차분하고 편안한 남성', engine: 'en-US-GuyNeural', pitch: 0, rate: -4 },
    { id: 'en-andrew', name: 'Andrew', gender: 'male', desc: '자연스러운 대화체 남성', engine: 'en-US-AndrewMultilingualNeural', pitch: 0, rate: 0 },
    { id: 'en-sonia', name: 'Sonia', gender: 'female', desc: '영국식 발음 여성', engine: 'en-GB-SoniaNeural', pitch: 0, rate: 0 },
  ],
  ja: [
    { id: 'ja-nanami', name: 'Nanami', gender: 'female', desc: '부드러운 여성', engine: 'ja-JP-NanamiNeural', pitch: 0, rate: -4 },
    { id: 'ja-keita', name: 'Keita', gender: 'male', desc: '차분한 남성', engine: 'ja-JP-KeitaNeural', pitch: 0, rate: -4 },
  ],
  zh: [
    { id: 'zh-xiaoxiao', name: 'Xiaoxiao', gender: 'female', desc: '따뜻한 여성', engine: 'zh-CN-XiaoxiaoNeural', pitch: 0, rate: -6 },
    { id: 'zh-yunxi', name: 'Yunxi', gender: 'male', desc: '밝은 남성', engine: 'zh-CN-YunxiNeural', pitch: 0, rate: -6 },
  ],
  es: [
    { id: 'es-elvira', name: 'Elvira', gender: 'female', desc: '부드러운 여성', engine: 'es-ES-ElviraNeural', pitch: 0, rate: -4 },
    { id: 'es-alvaro', name: 'Álvaro', gender: 'male', desc: '차분한 남성', engine: 'es-ES-AlvaroNeural', pitch: 0, rate: -4 },
  ],
  fr: [
    { id: 'fr-denise', name: 'Denise', gender: 'female', desc: '부드러운 여성', engine: 'fr-FR-DeniseNeural', pitch: 0, rate: -4 },
    { id: 'fr-henri', name: 'Henri', gender: 'male', desc: '차분한 남성', engine: 'fr-FR-HenriNeural', pitch: 0, rate: -4 },
  ],
}
export const ALL_VOICES = Object.values(VOICES).flat()
export const findVoice = (id) => ALL_VOICES.find(v => v.id === id)

// 대화 화자별 목소리: 첫 화자 = 고른 성우, 다음 화자 = 성별이 다른 성우 (대화처럼 들리게)
export function voiceForSpeaker(lang, chosenId, speakers, speaker) {
  const list = VOICES[lang] || VOICES.en
  const main = list.find(v => v.id === chosenId) || list[0]
  const k = speakers.indexOf(speaker)
  if (k <= 0) return main
  const other = list.filter(v => v.gender !== main.gender)
  return other[(k - 1) % Math.max(1, other.length)] || main
}
// tone: 톤 보정(-10~+10), speed: 속도 보정(%, -30~+20) — 명상 앱 관리자 화면과 같은 범위
export const ttsUrl = (voice, text, { tone = 0, speed = 0 } = {}) =>
  `/api/tts?v=${encodeURIComponent(voice.id)}&t=${encodeURIComponent(text)}&p=${tone}&r=${speed}`
export const SAMPLE_TEXT = { en: 'Hi! Nice to meet you. How was your day?', ja: 'こんにちは。お会いできてうれしいです。', zh: '你好！很高兴认识你。', es: '¡Hola! Encantado de conocerte.', fr: 'Bonjour ! Ravi de vous rencontrer.' }
