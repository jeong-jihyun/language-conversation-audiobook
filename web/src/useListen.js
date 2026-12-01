import { useEffect, useRef, useState } from 'react'
import { LANG_TAG } from './speech.js'

// 폰 받아쓰기(Web Speech Recognition) — 크롬·안드로이드는 잘 되고, 아이폰 사파리는 제한적
export const canListen = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)

export function useListen() {
  const [state, setState] = useState('idle')   // idle | listening
  const [interim, setInterim] = useState('')
  const [err, setErr] = useState('')
  const rec = useRef(null)
  useEffect(() => () => { try { rec.current?.abort() } catch { /* */ } }, [])

  // 말이 끝나면 받아쓰기 후보 목록으로 resolve, 실패하면 null
  const listen = (lang, limitSec = 8) => new Promise(res => {
    setErr(''); setInterim('')
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return res('HANG')
    const r = new SR(); rec.current = r
    r.lang = LANG_TAG[lang] || lang; r.interimResults = true; r.maxAlternatives = 3; r.continuous = false
    let finals = null, latest = '', done = false
    const finish = (v) => { if (!done) { done = true; clearTimeout(hang); setState('idle'); res(v) } }
    // 몇 초가 지나도 받아쓴 글자가 하나도 없으면 이 폰의 받아쓰기가 멈춘 것으로 봄 (삼성 인터넷 등)
    const hang = setTimeout(() => { if (!latest) { try { r.abort() } catch { /* */ } finish('HANG') } }, limitSec * 1000)
    r.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      setInterim(text); latest = text
      const last = e.results[e.results.length - 1]
      if (last.isFinal) finals = [...last].map(a => a.transcript).filter(Boolean)
    }
    r.onerror = (e) => {
      const m = { 'not-allowed': '마이크 권한이 필요해요. 주소창 옆 자물쇠 → 마이크 → 허용으로 바꿔 주세요.',
        'no-speech': '말소리가 들리지 않았어요. 다시 눌러 또렷하게 말해 주세요.',
        network: '받아쓰기에 인터넷 연결이 필요해요.', 'language-not-supported': '이 폰에서 이 언어 받아쓰기를 지원하지 않아요.' }[e.error]
      if (e.error === 'aborted') return
      if (['network', 'service-not-allowed', 'language-not-supported', 'audio-capture'].includes(e.error)) return finish('HANG')
      setErr(m || `받아쓰기 오류(${e.error})`)
      finish(null)
    }
    r.onend = () => finish(finals || (latest ? [latest] : 'HANG'))
    try { r.start(); setState('listening') } catch { setErr('받아쓰기를 시작하지 못했어요. 잠시 후 다시 눌러 주세요.'); finish(null) }
  })
  const stop = () => { try { rec.current?.stop() } catch { /* */ } }
  return { state, interim, err, listen, stop }
}
