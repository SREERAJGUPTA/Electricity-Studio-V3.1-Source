import {
  wireField,
  coilField,
  sign,
  fmt,
  type Lab,
  type Part,
  type Result,
  type Point,
} from './model'
export function poles(p: Part) {
  const angle = (p.angle * Math.PI) / 180,
    horse = p.kind === 'horseshoe'
  return [1, -1].map((s) => {
    const a = horse ? 48 : -s * 60,
      b = horse ? -s * 38 : 0
    return {
      x: p.x + a * Math.cos(angle) - b * Math.sin(angle),
      y: p.y + b * Math.cos(angle) + a * Math.sin(angle),
      s: s * sign(p),
    }
  })
}
export function fieldAt(l: Lab, n: Result, t: Point) {
  let x = 0,
    y = l.earth ? -20 : 0,
    near = false
  for (const p of l.parts) {
    const dx = t.x - p.x,
      dy = t.y - p.y,
      d = Math.hypot(dx, dy),
      i = n.amps[p.id] || 0
    if (p.kind === 'straight' && d) {
      const b = wireField(i, d / 20)
      x += (b * dy) / d
      y -= (b * dx) / d
    }
    if (!['bar', 'horseshoe', 'coil'].includes(p.kind)) continue
    if (p.kind === 'coil' && d < 22) {
      const b = coilField(p, i),
        a = (p.angle * Math.PI) / 180
      x += b * Math.cos(a)
      y += b * Math.sin(a)
      continue
    }
    // Opposite faces of one magnet, softened inside the pole region.
    const m = p.kind === 'coil' ? -coilField(p, i) * sign(p) * 0.08 : p.strength
    for (const q of poles(p)) {
      const u = t.x - q.x,
        v = t.y - q.y,
        r = u * u + v * v
      near ||= r < 625
      const f = (m * q.s * 2500) / (r + 400) ** 1.5
      x += u * f
      y += v * f
    }
  }
  return {
    x,
    y,
    near,
    b: Math.hypot(x, y),
    a: (Math.atan2(y, x) * 180) / Math.PI,
  }
}
export function interaction(l: Lab, p: Part) {
  let best = Infinity,
    relation = ''
  for (const m of l.parts)
    if (m !== p && ['bar', 'horseshoe'].includes(m.kind))
      for (const a of poles(p))
        for (const b of poles(m)) {
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (d < best) {
            best = d
            relation = a.s === b.s ? 'Like poles repel' : 'Unlike poles attract'
          }
        }
  return relation
}
export function mapField(l: Lab, n: Result) {
  if (!l.filings && !l.arrows) return ''
  let s = ''
  for (let x = 12; x < 1020; x += 32)
    for (let y = 0; y < 470; y += 32) {
      const { a, b } = fieldAt(l, n, { x, y })
      if (b < 1e-8) continue
      s +=
        '<path transform="translate(' +
        x +
        ' ' +
        y +
        ') rotate(' +
        a +
        ')" d="M-7 0H7' +
        (l.arrows ? 'L2 -4M7 0L2 4' : '') +
        '"/>'
    }
  return (
    '<g pointer-events="none" fill="none" stroke="' +
    (l.arrows ? '#126862' : '#766453') +
    '" opacity=".55" stroke-width="1.6">' +
    s +
    '</g>'
  )
}
export function vectorText(l: Lab, n: Result, t: Point) {
  const f = fieldAt(l, n, t)
  return !f.b
    ? 'No preferred direction'
    : fmt(f.b) +
        ' µT · (' +
        fmt(f.x) +
        ', ' +
        fmt(-f.y) +
        ')' +
        (f.near ? ' · qualitative' : '')
}
