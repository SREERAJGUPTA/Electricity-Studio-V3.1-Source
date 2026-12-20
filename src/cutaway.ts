import { type Part, type Result, fmt, coilField } from './model'
const coil =
  '<image href="./kit/coil.webp" x="-36" y="-24" width="72" height="48"/>'
const shell =
  '<rect x="-43" y="-34" width="86" height="68" rx="13" fill="url(#china)" stroke="#b7996b"/>'
const gap = '<path d="M-40 0H-7M7 0H40" stroke="#77422b" stroke-width="4"/>'
const link = '<path d="M-40 0H40" stroke="#a95c2c" stroke-width="4"/>'
export function cutaway(p: Part, n: Result, j: number) {
  const i = n.amps[p.id] || 0,
    k = p.kind
  const heat =
    k === 'filament'
      ? Math.min(1, (p.temp - 25) / 1500)
      : Math.min(1, (n.power[p.id] || 0) / p.rated)
  const parts: Record<string, string[]> = {
    motor: [
      '<rect x="-38" y="-36" width="76" height="72" rx="14" fill="#223045"/><path stroke="#c24b2f" stroke-width="19" d="M-25 -25V25"/><path stroke="#2867a0" stroke-width="19" d="M25 -25V25"/><text x="-30" y="5" fill="white">N</text><text x="20" y="5" fill="white">S</text>',
      '<g data-rotor="' +
        p.id +
        '">' +
        coil +
        '<circle r="8" fill="url(#post)"/><circle cx="23" r="4" fill="white"/></g>',
      '<g data-rotor="' +
        p.id +
        '"><circle r="23" fill="url(#post)"/><path d="M0 -24V24" stroke="#fff" stroke-width="5"/></g><path stroke="#26354a" stroke-width="13" d="M-40 0H-23M23 0H40"/>',
    ],
    bell: [
      coil,
      '<path stroke="#37475c" fill="none" stroke-width="3" d="M-37 3l6 6 6 -6 6 6 6 -6V-25H-2"/><rect x="-7" y="-26" width="14" height="14" fill="url(#brass)"/><g data-contact><path d="M-35 -9H30" stroke="#425161" stroke-width="6"/></g>',
      '<circle r="32" fill="url(#post)"/><circle r="6" fill="#825124"/><g data-hammer="' +
        p.id +
        '"><path d="M-64 -19H-37" stroke="#343d47" stroke-width="4"/><circle cx="-36" cy="-19" r="8" fill="url(#brass)"/></g>',
    ],
    lamp: [
      '<path d="M-14 30C-14 6 -32 0 -32 -12A32 32 0 0 1 32 -12C32 0 14 6 14 30Z" fill="#dce9ed88" stroke="#8ca3b0" stroke-width="2"/><path d="M-23 -14q0 -14 14 -19" stroke="white" stroke-width="6"/>',
      '<circle data-glow r="42" fill="url(#shine)" opacity="' +
        heat +
        '"/><path d="M-10 33L-27 -8M10 33L27 -8" stroke="#a36f44" stroke-width="2"/><path d="M-27 -8l6 5 6 -5 6 5 ' +
        (p.failed ? 'M10 -3' : ' 6 -5 7 5 6 -5') +
        'l6 5 6 -5 6 5" stroke="#af6225" fill="none" stroke-width="3"/>',
      shell +
        '<rect x="-25" y="-38" width="50" height="54" rx="8" fill="url(#brass)"/>',
    ],
    heater: [
      '<rect x="-42" y="-13" width="84" height="26" rx="13" fill="#213750"/><rect x="25" y="-14" width="9" height="28" fill="url(#brass)"/>',
      '<path d="M-40 0' +
        'l5 -22 10 44 5 -22'.repeat(4) +
        '" stroke="#bc6431" stroke-width="5" fill="none"/>',
      shell +
        '<rect x="-30" y="-20" width="60" height="40" rx="5" fill="#a48158"/>',
    ],
    fuse: [
      '<rect x="-39" y="-21" width="22" height="42" fill="url(#brass)"/><rect x="17" y="-21" width="22" height="42" fill="url(#brass)"/>',
      p.trip ? gap : link,
      '<rect x="-42" y="-15" width="84" height="30" rx="4" fill="#d4e8e888" stroke="#8597a5"/>',
    ],
    coil: [
      shell +
        '<rect x="-29" y="-26" width="58" height="52" rx="5" fill="#cead7b"/>',
      coil,
      '<rect x="-44" y="-11" width="88" height="22" rx="6" stroke="#556171" fill="' +
        (p.core ? '#65717c' : 'transparent') +
        '"/><text text-anchor="middle" y="-20">' +
        (p.core ? 'Iron' : 'Air') +
        '</text>',
    ],
  }
  const layers = parts[k === 'filament' ? 'lamp' : k]
  return (
    '<svg viewBox="-190 -86 380 166" id="exploded"><path d="M-174 0H174" stroke="#b4a078" stroke-dasharray="3 6"/>' +
    layers
      .map(
        (s, t) =>
          '<g data-action="x:piece:' +
          t +
          '" transform="translate(' +
          (t - 1) * 122 +
          ' 0)"><rect x="-53" y="-59" rx="15" width="106" height="118" fill="' +
          (j === t ? '#dceee9' : '#f2ead950') +
          '" stroke="' +
          (j === t ? '#126862' : 'none') +
          '"/>' +
          s +
          '<text y="52" text-anchor="middle" fill="#126862">' +
          (t + 1) +
          '</text></g>',
      )
      .join('') +
    '</svg>'
  )
}
