/* ---------- 아이콘 (선 아이콘, 색은 currentColor) ---------- */
const I = {
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  sheet: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  check: <><path d="M9 12l2 2 4-4" /><circle cx="12" cy="12" r="8.5" /></>,
  build: <><circle cx="12" cy="12" r="8.5" /><path d="M12 8v8M8 12h8" /></>,
  box: <><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></>,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-1 1.1-1.9-.6-1 .1-2.1 1.2-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="8" r="1" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  warn: <><path d="M12 4 2.5 20h19z" /><path d="M12 10v4M12 17v.5" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
  more: <><circle cx="12" cy="5.5" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="12" cy="18.5" r="1.3" /></>,
  plane: <><path d="M21 3.5 2.5 10.5l7 2.5 2.5 7.5z" /><path d="M9.5 13 21 3.5" /></>,
  bag: <><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17" /></>,
  cup: <><path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" /><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M11 3.5v2.5" /></>,
  bulb: <><path d="M9 17h6M10 20h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9h5c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3z" /></>,
  trash: <><path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 13h9l1-13" /></>,
  checkmark: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  chart: <><path d="M4 20h16" /><rect x="6" y="11" width="3" height="6" rx="1" /><rect x="11" y="7" width="3" height="10" rx="1" /><rect x="16" y="4" width="3" height="13" rx="1" /></>,
  tune: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
}
export function Icon({ name, size = 22, stroke = 1.9 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[name]}</svg>
  )
}

/* ---------- 홈 일러스트: 지구본 + 헤드폰 ---------- */
export function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="sea" cx=".35" cy=".3"><stop offset="0" stopColor="#CFE6FF" /><stop offset="1" stopColor="#7FB3F0" /></radialGradient>
        <linearGradient id="hp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#A78BFA" /><stop offset="1" stopColor="#5B2FD6" /></linearGradient>
      </defs>
      <circle cx="60" cy="64" r="36" fill="url(#sea)" />
      <path d="M38 52c6-8 16-6 18 0s-4 10 2 14 4 12-4 14-14-6-16-14 0-14 0-14zM70 40c8 0 14 6 16 14s-6 6-8 12-8 4-10-2 2-10 0-16 2-8 2-8z" fill="#B9D88E" />
      <path d="M22 66a38 38 0 0 1 76 0" fill="none" stroke="url(#hp)" strokeWidth="8" strokeLinecap="round" />
      <rect x="12" y="60" width="18" height="30" rx="9" fill="url(#hp)" />
      <rect x="90" y="60" width="18" height="30" rx="9" fill="url(#hp)" />
    </svg>
  )
}

