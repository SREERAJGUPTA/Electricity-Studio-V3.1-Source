import { type Part, type Lab, type Result, fmt, sign, coilField } from './model'
import { material } from './materials'
import { paint } from './bands'
import { fieldAt, mapField } from './magnetism'
const text = (s: string, x = 0, y = 5, c = '#15283d') =>
  `<text x="${x}" y="${y}" fill="${c}" font-size="15" font-weight="700" text-anchor="middle">${s}</text>`
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  c = 'url(#china)',
  r = 7,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`
const disk = (x: number, y: number, r: number, c = 'url(#post)') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const stem = '<path d="M-79 0H79" stroke="#7b633f" stroke-width="6"/>'
export function apparatus(p: Part, diagram = false) {
  const k = p.kind
  if (p.failed)
    return (
      '<path d="M-52 0H-18M18 0H52" stroke="#15283d" stroke-width="4"/>' +
      disk(-18, 0, 5) +
      disk(18, 0, 5) +
      text('Burnt out', 0, -21, '#a33521')
    )
  if (k === 'bar' || k === 'horseshoe') {
    const a = p.rev ? '#284977' : '#b44230',
      b = p.rev ? '#b44230' : '#284977'
    const half = (s: number, c: string) =>
      k === 'bar'
        ? box(s < 0 ? -72 : 0, -24, 72, 48, c, 3) +
          text(s * sign(p) < 0 ? 'N' : 'S', s * 50, 6, 'white')
        : `<path d="M55 ${s * 38}H-13Q-61 ${s * 38} -61 0" fill="none" stroke="${c}" stroke-width="30"/>` +
          text(s * sign(p) < 0 ? 'N' : 'S', 39, s * 38 + 5, 'white')
    return (
      half(-1, a) +
      half(1, b) +
      (k === 'bar'
        ? box(-71, -22, 142, 5, '#ffffff44')
        : box(-78, -13, 34, 26, 'url(#brass)'))
    )
  }
  if (k === 'vector' || k === 'compass')
    return (
      disk(0, 0, 46) +
      disk(0, 0, 41, '#fffaf0') +
      Array.from(
        { length: 24 },
        (_, i) =>
          `<path transform="rotate(${15 * i})" d="M0 -39V-34" stroke="#9b8264"/>`,
      ).join('') +
      `<g data-needle="${p.id}"><path fill="#ba422e" d="M34 0L-1 9V-9Z"/><path fill="#15283d" d="M-34 0L1 9V-9Z"/>${disk(0, 0, 6)}${text('N', 24, -9)}</g><g data-vector="${p.id}"></g>`
    )
  if (diagram) {
    if (k === 'supply' && p.ac)
      return (
        stem +
        disk(0, 0, 31, '#15283d') +
        disk(0, 0, 28, '#fffcf3') +
        '<path d="M-20 0q10 -23 20 0t20 0" fill="none" stroke="#126862" stroke-width="4"/>'
      )
    if (k === 'led')
      return (
        stem +
        `<g transform="scale(${sign(p)} 1)"><path d="M-17 -18V18L17 0Z" fill="#15283d"/><path d="M17 -19V19M0 -18l12 -12h-6m15 10l12 -12h-6" stroke="#15283d" stroke-width="3" fill="none"/></g>`
      )
    if (k === 'motor' || k === 'bell')
      return (
        stem +
        disk(0, 0, 29, '#15283d') +
        disk(0, 0, 26, '#fffcf6') +
        text(k === 'motor' ? 'M' : 'Bell')
      )
    if (k === 'breaker' || p.trip)
      return (
        '<path stroke="#15283d" stroke-width="4" d="M-79 0H-20L20 ' +
        (p.trip ? -28 : 0) +
        'M20 0H79"/>' +
        text(k === 'breaker' ? 'CB' : 'Fuse', 0, -36)
      )
    return ''
  }
  if (k === 'resistor') return paint(p)
  if (k === 'sample') {
    const [, name, , index] = material(p.material)
    return (
      box(-84, 17, 168, 12) +
      (index >= 0
        ? `<image x="-64" y="-38" width="128" height="76" preserveAspectRatio="none" href="./kit/object${index}.webp"/>`
        : text(p.material === 'empty' ? 'Gap' : name)) +
      [-1, 1]
        .map(
          (s) =>
            `<g class="jaw" style="transform:translate(${s * 61}px,0) rotate(${s > 0 && p.loose ? 45 : 0}deg)">${box(-16, -9, 32, 18, 'url(#brass)', 3)}${disk(0, 0, 5)}</g>`,
        )
        .join('')
    )
  }
  if (k === 'led')
    return (
      stem +
      box(-28, -8, 56, 27, '#8b857d') +
      disk(0, -3, 27, '#27313d') +
      `<g data-led="${p.id}">${disk(0, -5, 24, ({ Red: '#fa331d', Blue: '#386efa', Green: '#10cd86' } as Record<string, string>)[p.hue])}</g>` +
      disk(-9, -16, 6, '#ffffffaa')
    )
  if (k === 'breaker')
    return (
      box(-78, -33, 156, 66) +
      box(-24, -25, 48, 50, '#252f38') +
      box(-27, p.trip ? 3 : -20, 54, 17, p.trip ? '#bb432c' : '#237269') +
      text(p.trip ? 'TRIP' : 'ON', 48, 6)
    )
  if (k === 'motor')
    return (
      stem +
      box(-76, -42, 152, 84, undefined, 23) +
      box(-61, -31, 24, 62, '#b6422c') +
      box(37, -31, 24, 62, '#294a75') +
      text('N', -49, 6, 'white') +
      text('S', 49, 6, 'white') +
      disk(0, 0, 38, '#172736') +
      `<g data-rotor="${p.id}">${box(-14, -32, 28, 64, 'url(#brass)')}${Array.from({ length: 8 }, (_, i) => box(-18, -22 + i * 6, 36, 4, i % 2 ? '#bb6120' : '#de8838')).join('')}${disk(0, 0, 12)}${box(-2, -12, 4, 24, '#272b31')}${disk(0, -27, 4, '#fff')}</g>`
    )
  if (k === 'bell')
    return (
      box(-80, -46, 160, 92) +
      disk(38, -7, 35) +
      disk(38, -7, 5, '#925c25') +
      '<image href="./kit/coil.webp" x="-68" y="-4" width="54" height="40"/>' +
      box(-65, -33, 11, 21, 'url(#brass)') +
      `<g data-hammer="${p.id}">${box(-70, -16, 69, 5, '#364455')}${disk(-3, -14, 9)}</g><path d="M-68 -31l8 -6 6 6 6 -6 6 6" fill="none" stroke="#764e28" stroke-width="2"/>`
    )
  if (k === 'fuse' && p.melt && !p.trip)
    return (
      box(-69, -20, 138, 40) +
      box(-70, -20, 24, 40, 'url(#brass)') +
      box(46, -20, 24, 40, 'url(#brass)') +
      '<path d="M-47 0H-14M14 0H47" stroke="#956e49" stroke-width="5"/><path data-link="' +
      p.id +
      '" d="M-15 0h30" stroke="#925430" stroke-width="4"/>'
    )
  if (k === 'fuse' && p.trip)
    return (
      box(-69, -20, 138, 40) +
      box(-70, -20, 24, 40, 'url(#brass)') +
      box(46, -20, 24, 40, 'url(#brass)') +
      '<path d="M-48 0L-9 4M12 -3L48 0" stroke="#592d16" stroke-width="4"/>'
    )
  return ''
}
export function redrawPhysics(
  l: Lab,
  n: Result,
  reduced: boolean,
  field = true,
) {
  const get = (s: string) => document.querySelector<SVGElement>(s)
  const group = get('#magnetic')
  if (field && group && (l.arrows || l.filings))
    group.innerHTML = mapField(l, n)
  for (const p of l.parts) {
    const id = p.id
    if (p.kind === 'compass' || p.kind === 'vector') {
      const f = fieldAt(l, n, p),
        el = get('[data-needle="' + id + '"]')
      if (el) {
        const old = +(el.dataset.a || 0),
          a = f.a - p.angle
        const next = old + ((((a - old) % 360) + 540) % 360) - 180
        el.dataset.a = String(next)
        el.style.opacity = f.b > 1e-8 ? '1' : '0'
        el.style.transition = reduced ? 'none' : 'transform .16s ease-out'
        el.style.transform = 'rotate(' + next + 'deg)'
        const info = get('[data-vector="' + id + '"]')!
        info.innerHTML =
          f.b < 1e-8
            ? text('No preferred direction')
            : p.kind === 'vector'
              ? text(fmt(f.b) + ' µT', 0, -56)
              : ''
      }
    }
    if (
      p.kind === 'motor' ||
      p.kind === 'bell' ||
      p.kind === 'led' ||
      p.kind === 'coil'
    ) {
      const attr =
        p.kind === 'motor'
          ? 'rotor'
          : p.kind === 'bell'
            ? 'hammer'
            : p.kind === 'led'
              ? 'led'
              : 'poles'
      document
        .querySelectorAll<SVGElement>('[data-' + attr + '="' + id + '"]')
        .forEach((el) => {
          if (attr === 'led')
            el.style.opacity = String(
              0.19 +
                0.81 *
                  Math.min(
                    1,
                    (Math.abs(
                      (n.trace && n.trace.frequency > 3
                        ? n.rms[id]
                        : n.amps[id]) || 0,
                    ) *
                      1000) /
                      p.target,
                  ),
            )
          if (attr === 'rotor')
            el.setAttribute(
              'transform',
              'rotate(' + (reduced ? 0 : (p.rotation * 180) / Math.PI) + ')',
            )
          if (attr === 'hammer')
            el.setAttribute(
              'transform',
              'rotate(' + (reduced ? 0 : p.pull * 14) + ' -69 -13)',
            )
          if (attr === 'poles') {
            const b = coilField(p, n.amps[id] || 0)
            el.innerHTML = b
              ? text(b > 0 ? 'S' : 'N', -52, -55) +
                text(b > 0 ? 'N' : 'S', 52, -55)
              : ''
          }
        })
    }
  }
}
