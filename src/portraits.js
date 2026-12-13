// Character portraits drawn as SVG busts, so they stay sharp at any size and cost nothing to download.
const wrap = (id, bg1, bg2, inner) => `<svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="bg-${id}" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></radialGradient>
<linearGradient id="sk-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3c9a4"/><stop offset="1" stop-color="#d9a27c"/></linearGradient></defs>
<rect width="120" height="140" rx="14" fill="url(#bg-${id})"/>${inner}</svg>`;

const eyes = (y, c = '#2a1a10', glow) => `<ellipse cx="49" cy="${y}" rx="3.2" ry="${glow ? 2.2 : 3}" fill="${c}"/><ellipse cx="71" cy="${y}" rx="3.2" ry="${glow ? 2.2 : 3}" fill="${c}"/>${glow ? `<ellipse cx="49" cy="${y}" rx="6" ry="4" fill="${c}" opacity=".35"/><ellipse cx="71" cy="${y}" rx="6" ry="4" fill="${c}" opacity=".35"/>` : '<circle cx="50" cy="' + (y - 1) + '" r="1" fill="#fff"/><circle cx="72" cy="' + (y - 1) + '" r="1" fill="#fff"/>'}`;

export const PORTRAITS = {
  sela: wrap('sela', '#2f8f88', '#0b2a2e', `
    <path d="M14 140 C16 104 34 92 60 92 C86 92 104 104 106 140Z" fill="#1b6f6a"/>
    <path d="M30 140 C32 112 44 102 60 102 C76 102 88 112 90 140Z" fill="#d8e8e6"/>
    <path d="M60 104 l7 10 -7 10 -7 -10z" fill="#ffe7a3" stroke="#a8742a" stroke-width="1.5"/>
    <path d="M60 108 l3 6 -3 6 -3 -6z" fill="#6ff6e6"/>
    <path d="M28 70 C26 30 94 30 92 70 L96 98 C80 88 40 88 24 98Z" fill="#1b6f6a"/>
    <ellipse cx="60" cy="66" rx="21" ry="25" fill="url(#sk-sela)"/>
    <path d="M39 58 C40 40 80 40 81 58 C74 48 46 48 39 58Z" fill="#e8eef0"/>
    <circle cx="60" cy="33" r="9" fill="#e8eef0"/>
    ${eyes(64, '#1a3a3a')}
    <path d="M44 58 q5 -3 10 0 M66 58 q5 -3 10 0" stroke="#bfc8c8" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M42 70 q3 2 5 0 M73 70 q3 2 5 0 M54 80 q6 4 12 0" stroke="#a8764e" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M60 66 l-2 8 h4" stroke="#b8805a" stroke-width="1.4" fill="none"/>`),
  riven: wrap('riven', '#8a2a2a', '#1a0a10', `
    <path d="M12 140 C14 106 34 94 60 94 C86 94 106 106 108 140Z" fill="#1a1a22"/>
    <path d="M30 96 C44 108 76 108 90 96 L94 112 C72 122 48 122 26 112Z" fill="#d94f4f"/>
    <ellipse cx="60" cy="64" rx="20" ry="25" fill="url(#sk-riven)"/>
    <path d="M36 60 L34 34 L44 44 L46 26 L56 40 L62 22 L68 40 L78 28 L80 44 L88 36 L84 62 C80 46 40 46 36 60Z" fill="#101018"/>
    ${eyes(64, '#3a0a0a')}
    <path d="M42 57 l12 3 M78 57 l-12 3" stroke="#101018" stroke-width="3" stroke-linecap="round"/>
    <path d="M70 68 l6 12" stroke="#c0605a" stroke-width="2" stroke-linecap="round"/>
    <path d="M53 80 q7 -2 14 0" stroke="#8a4a3a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M60 64 l-2 8 h4" stroke="#b8805a" stroke-width="1.4" fill="none"/>`),
  ghorran: wrap('ghorran', '#b8641e', '#2a1406', `
    <path d="M6 140 C8 100 30 88 60 88 C90 88 112 100 114 140Z" fill="#6a3a1a"/>
    <path d="M20 108 L100 108 L104 120 L16 120Z" fill="#c9973a"/>
    <ellipse cx="60" cy="64" rx="24" ry="26" fill="#c98a5e"/>
    <path d="M36 72 C36 104 84 104 84 72 C80 86 40 86 36 72Z" fill="#5a2a0a"/>
    <path d="M34 54 C34 26 86 26 86 54Z" fill="#8a8f98"/>
    <path d="M34 50 C18 44 12 30 16 18 C22 32 30 38 38 42Z M86 50 C102 44 108 30 104 18 C98 32 90 38 82 42Z" fill="#efe2c8"/>
    <rect x="34" y="50" width="52" height="6" rx="2" fill="#c9973a"/>
    ${eyes(64, '#1a0a00')}
    <path d="M42 58 l12 2 M78 58 l-12 2" stroke="#3a1a0a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M52 84 q8 4 16 0" stroke="#2a0a00" stroke-width="2" fill="none"/>`),
  ysra: wrap('ysra', '#2f8a4a', '#0a2a14', `
    <path d="M14 140 C16 104 34 92 60 92 C86 92 104 104 106 140Z" fill="#2a5a2a"/>
    <path d="M26 70 C24 26 96 26 94 70 L100 104 C80 92 40 92 20 104Z" fill="#3f8a3a"/>
    <ellipse cx="60" cy="66" rx="20" ry="24" fill="#d9b48a"/>
    <path d="M40 50 C44 38 76 38 80 50 C70 44 50 44 40 50Z" fill="#2a5a2a"/>
    <path d="M45 64 q4 3 8 0 M67 64 q4 3 8 0" stroke="#3a2a1a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="60" cy="50" rx="4" ry="5.5" fill="#9dffb0"/><ellipse cx="60" cy="50" rx="8" ry="10" fill="#9dffb0" opacity=".3"/>
    <path d="M30 70 C24 84 30 96 24 108 M90 70 C96 84 90 96 96 108" stroke="#7fe08a" stroke-width="2.5" fill="none"/>
    <circle cx="27" cy="88" r="3" fill="#f06fa4"/><circle cx="93" cy="84" r="3" fill="#f2d64b"/>
    <path d="M54 79 q6 3 12 0" stroke="#9a6a4a" stroke-width="1.6" fill="none"/>`),
  king: wrap('king', '#6a7fb8', '#05061a', `
    <circle cx="60" cy="52" r="40" fill="none" stroke="#c9d8ff" stroke-width="1.5" opacity=".5"/>
    ${[...Array(12)].map((_, i) => { const a = (i / 12) * Math.PI * 2; return `<line x1="${60 + Math.sin(a) * 34}" y1="${52 - Math.cos(a) * 34}" x2="${60 + Math.sin(a) * 39}" y2="${52 - Math.cos(a) * 39}" stroke="#c9d8ff" stroke-width="2" opacity=".6"/>`; }).join('')}
    <path d="M60 52 L60 22 M60 52 L80 60" stroke="#c9d8ff" stroke-width="2" opacity=".5"/>
    <path d="M10 140 C12 102 32 90 60 90 C88 90 108 102 110 140Z" fill="#2a3a6a"/>
    <path d="M24 98 L60 116 L96 98 L100 112 L60 132 L20 112Z" fill="#dfe9f2"/>
    <ellipse cx="60" cy="64" rx="20" ry="25" fill="#cfd9ea"/>
    <path d="M38 50 L42 30 L48 44 L54 24 L60 42 L66 24 L72 44 L78 30 L82 50Z" fill="#9ff8ff" stroke="#e8f8ff" stroke-width="1"/>
    <path d="M40 52 h40" stroke="#c9d8ff" stroke-width="3"/>
    ${eyes(64, '#6ff6ff', true)}
    <path d="M54 80 h12" stroke="#7a8aaa" stroke-width="2" stroke-linecap="round"/>
    <path d="M44 56 l10 3 M76 56 l-10 3" stroke="#8a9aba" stroke-width="2" stroke-linecap="round"/>`),
  you: wrap('you', '#b8862a', '#1a1006', `
    <path d="M12 140 C14 104 34 92 60 92 C86 92 106 104 108 140Z" fill="#3a2a5a"/>
    <path d="M26 74 C22 22 98 22 94 74 L98 104 C80 92 40 92 22 104Z" fill="#2a1a40"/>
    <ellipse cx="60" cy="68" rx="20" ry="23" fill="#120a1a"/>
    ${eyes(66, '#ffd36a', true)}
    <path d="M30 120 l60 0" stroke="#f2c14e" stroke-width="2"/>
    <circle cx="60" cy="112" r="6" fill="#f2c14e"/>`),
};
