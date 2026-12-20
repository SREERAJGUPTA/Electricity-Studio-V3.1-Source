import {
  fmt,
  lead,
  wireR,
  scope,
  meter,
  sign,
  resistance,
  type Lab,
  type Part,
  type Wire,
  type Result,
} from './model'
import { ohms } from './bands'
import { anchors, distance } from './art'
export const controls = {
  unit: 1,
  fUnit: 1,
  mode: 0,
  cursor: 25,
  span: 1,
  trigger: 1,
  slow: false,
}
const val = (v: number) => +v.toPrecision(12)
export const btn31 = (key: string, text: string, on = false) =>
  `<button class="soft ${on ? 'chosen' : ''}" data-action="lab:${key}">${text}</button>`
export const field31 = (
  key: string,
  title: string,
  v: number,
  min: number,
  max: number,
) =>
  `<label>${title}<input type="number" step="any" data-lab="${key}" value="${val(v)}" min="${min}" max="${max}"></label>`
export const sel31 = (
  key: string,
  title: string,
  v: number,
  labels: string[],
  values?: number[],
) =>
  `<label>${title}<select aria-label="${title || (key === 'unit' ? 'Voltage unit' : 'Frequency unit')}" data-lab="${key}">${labels.map((x, i) => `<option value="${values?.[i] ?? i}" ${v === (values?.[i] ?? i) ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
export const slider31 = (
  key: string,
  title: string,
  v: number,
  min: number,
  max: number,
  step = 0.001,
) =>
  `<input aria-label="${title}" type="range" data-lab="${key}" min="${min}" max="${max}" step="${step}" value="${v}">`
export const multiplier = () => [1, Math.SQRT2, 2 * Math.SQRT2][controls.mode]
export function sourcePanel(p: Part, paused: boolean) {
  const c = controls,
    factor = (p.ac ? multiplier() : 1) / c.unit
  return `<section class="lab31"><div class="row">${btn31('class', '0–24 V', !p.advanced)}${btn31('dc', '± DC', p.advanced && !p.ac)}${btn31('ac', '∿ AC', p.ac)}</div>
 ${
   p.advanced
     ? `<small>Simulation only · ${p.ac ? '0–1000 V RMS' : '±1000 V'}</small>
 ${p.ac ? sel31('mode', 'Voltage', c.mode, ['RMS', 'Peak', 'Peak to peak']) : ''}
 <div class="row">${field31('drive', p.ac ? 'Size' : 'DC', p.value * factor * (p.ac ? 1 : sign(p)), p.ac ? 0 : -1000 * factor, 1000 * factor * (1 + 1e-12))}${sel31('unit', '', c.unit, ['mV', 'V', 'kV'], [0.001, 1, 1000])}</div>
 ${slider31('amp', 'Log voltage', Math.log10(p.value || 0.000001), -6, 3)}
 <div class="row">${btn31('zero', 'Zero') + btn31('scope', 'Open scope')}</div>
 ${
   p.ac
     ? `<div class="row">${field31('hz', 'Rate', p.hz / c.fUnit, 0.1 / c.fUnit, 1000 / c.fUnit)}${sel31('fUnit', '', c.fUnit, ['Hz', 'kHz'], [1, 1000])}</div>
 ${slider31('rate', 'Log frequency', Math.log10(p.hz), -1, 3)}
 ${field31('phase', 'Phase °', p.phase, -360, 360)}
 ${slider31('scrub', 'Pause and scrub phase', p.phase, 0, 360, 0.1)}
 <div id="period31"></div>
 <div class="row">${btn31('slow', c.slow ? 'Real time' : 'Slow cycle')}${btn31('pause', paused ? 'Resume' : 'Pause')}</div>`
     : ''
 }`
     : ''
 }
 </section>`
}
export const metricNames = ['Instant', 'DC mean', 'AC only RMS', 'True RMS']
export const metrics = ['instant', 'mean', 'ac', 'rms'] as const
export function instrument(p: Part, l: Lab, paused: boolean) {
  if (p.kind === 'supply') return sourcePanel(p, paused)
  if (meter(p) && ['V', 'A'].includes(p.mode))
    return `<section class="lab31">${sel31('metric', 'Reading', metrics.indexOf(p.metric), metricNames)}
 ${btn31('extended', p.extended ? 'Virtual range ✓' : 'Use extended range')}<small>${p.mode === 'V' ? (l.real ? '10 MΩ input loads the circuit' : 'Ideal · infinite input resistance') : p.extended ? 'Virtual high-current measurement' : 'Limited range · 10 A fuse'}</small></section>`
  if ((p.kind === 'resistor' && !p.mystery) || p.kind === 'fuse')
    return `<details class="fold lab31"><summary>${p.kind === 'fuse' ? 'Melting element' : 'Body temperature'}</summary>
 ${p.kind === 'fuse' && !p.trip ? btn31('melt', p.melt ? 'Return to legacy fuse' : 'Teaching fuse · I²t') : ''}
 ${p.kind === 'resistor' || p.melt ? thermal(p, p.melt) : ''}</details>`
  return ''
}
type Physical = ReturnType<typeof lead>
function thermal(t: Part | Physical, melt = false) {
  return `${melt ? field31('linkR', 'Link Ω', (t as Part).linkR, 0.0001, 100) + field31('i2t', 'Melt A²s', (t as Part).i2t, 0.01, 1e8) : field31('alpha', 'α / K', t.alpha, 0, 0.01)}
 ${field31('C', 'C · J/K', t.C, 0.000001, 1e6)}${field31('cooling', 'k · W/K', t.cooling, 0, 1e5)}
 ${melt ? '<small>k = 0 models an isolated short pulse. With cooling, the link can sustain rated current.</small>' : btn31('map', t.thermalMap ? 'Hide thermal map' : 'Show thermal map')}
 <output id="heat31"></output>`
}
export function linkedLength(l: Lab, w: Wire) {
  const map = anchors(l),
    pts = [map[w.a], ...w.bends, map[w.b]]
  return Math.max(
    0.001,
    pts.slice(1).reduce((s, p, i) => s + distance(p, pts[i]), 0) / 2000,
  )
}
export function wirePanel(l: Lab, w: Wire) {
  const t = w.physical || lead(),
    length = linkedLength(l, w),
    linked = { ...w, physical: { ...t, metres: length } }
  return `<section class="lab31"><h3>Lead losses</h3>
 <small>${w.physical ? 'Finite conductor' : 'Ideal · 0 Ω · 0 W. Preview ' + ohms(wireR({ ...w, physical: t }))}</small>
 ${btn31('physical', w.physical ? 'Return to ideal' : 'Use physical lead')}
 ${
   w.physical
     ? `${sel31('metal', 'Metal', t.rho, ['Copper', 'Nichrome', 'Aluminium'], [1.72e-8, 1e-6, 2.82e-8])}
 ${!t.linked ? field31('metres', 'Length · m', t.metres, 0.0001, 1e5) : ''}
 ${field31('area', 'Area · mm²', t.area, 0.0001, 1e5)}
 <small>Linked path · ${fmt(length)} m · ${ohms(wireR(linked))}</small>
 ${btn31('linked', t.linked ? 'Use declared length' : 'Link to drawn length')}
 ${thermal(t)}`
     : ''
 }</section>`
}
export function temperatures(l: Lab, n: Result, id: string) {
  const active = document.getElementById('heat31')
  for (const p of [...l.parts, ...l.wires]) {
    const w = 'bends' in p,
      t = w ? p.physical : p
    if (!t || (!w && p.kind !== 'resistor' && !p.melt)) continue
    const f = !w && p.melt,
      ratio = f ? Math.min(1, p.dose / p.i2t) : 0
    if (id === p.id && active) {
      active.textContent =
        ohms(w ? wireR(p) : f ? p.linkR : resistance(p)) +
        ' · ' +
        fmt(t.temp) +
        ' °C · ' +
        fmt(t.temp + 273.15) +
        ' K · ' +
        fmt(n.average[id] || 0) +
        ' W · ' +
        fmt(t.energy) +
        ' J' +
        (f
          ? ' · ' +
            fmt(p.dose) +
            ' A²s · ' +
            (p.trip
              ? 'Melted at ' +
                fmt(p.when) +
                ' s · ' +
                fmt(p.lastI) +
                ' A before trip'
              : ratio > 0.82
                ? 'Necking'
                : ratio > 0.5
                  ? 'Dull glow'
                  : 'Warming')
          : t.thermalMap
            ? ' · False colour, 25–125 °C'
            : '')
    }
    if (f && !p.trip) {
      const line = document.querySelector<SVGPathElement>(
        '[data-link="' + p.id + '"]',
      )
      if (line) {
        line.setAttribute('stroke', ratio > 0.5 ? '#dd5124' : '#925430')
        line.setAttribute('stroke-width', String(4.5 - 4 * ratio))
        line.style.filter = ratio > 0.5 ? 'drop-shadow(0 0 4px #ff6c23)' : ''
      }
    }
    if (t.thermalMap) {
      const el = document.querySelector<SVGElement>(
        w
          ? '[data-wire="' + p.id + '"] .wire'
          : '[data-part="' + p.id + '"] .physical',
      )
      const color =
        'hsl(' + Math.max(0, 215 - (t.temp - 25) * 2.15) + ' 72% 43%)'
      if (el)
        if (w) el.style.stroke = color
        else el.style.filter = 'drop-shadow(0 0 6px ' + color + ')'
    }
  }
}

export function scopeBox(p: Part, paused: boolean) {
  return `<div class="lab31"><div id="trace31"></div>
 ${slider31('cursor', 'Scope time cursor', controls.cursor, 0, 100, 0.25)}
 <div class="row">${sel31('span', 'Cycles', controls.span, ['½', '1', '2', '4'], [0.5, 1, 2, 4])}${sel31('trigger', 'Trigger', controls.trigger, ['Free', 'Rising', 'Falling'])}</div>
 ${p.ac ? slider31('scrub', 'Cycle phase in degrees', p.phase, 0, 360, 0.1) : ''}
 <div class="row">${btn31('pause', paused ? 'Resume' : 'Pause') + (p.ac ? btn31('slow', controls.slow ? 'Real time' : 'Slow cycle') : '')}</div>
 <small>Output current and delivered power are positive into the load. The trace holds the present component states fixed.</small></div>`
}
export function updateScope(l: Lab, p: Part, n: Result) {
  const c = controls
  const summary = document.getElementById('period31'),
    el = document.getElementById('trace31')
  if (summary)
    summary.textContent =
      fmt(p.value * Math.SQRT2) +
      ' V peak · ' +
      fmt(p.value * 2 * Math.SQRT2) +
      ' V p–p · ' +
      fmt(1000 / p.hz) +
      ' ms · ' +
      fmt(-n.average[p.id]) +
      ' W out'
  for (const e of document.querySelectorAll<HTMLInputElement>(
    '[data-lab=scrub],[data-lab=phase]',
  ))
    if (e !== document.activeElement) e.value = String(+p.phase.toFixed(2))
  if (!el || !el.closest('dialog[open]')) return
  const span = c.span / (p.ac ? p.hz : 50),
    offset =
      c.trigger && p.ac
        ? ((c.trigger === 2 ? 0.5 : 0) + (p.rev ? 0.5 : 0) - p.phase / 360) /
          p.hz
        : 0
  const point = (x: number) => {
    const a = scope(l, n, p.id, offset + x * span)
    return [a.v, -a.i, -a.p].map((t) => (isFinite(t) ? t : 0))
  }
  const data = Array.from({ length: 161 }, (_, i) => point(i / 160)),
    at = point(c.cursor / 100)
  const rows = ['V', 'A', 'W']
    .map((u, j) => {
      const y = 46 + j * 72,
        max = Math.max(...data.map((d) => Math.abs(d[j]))) || 1
      return `<path stroke="#56736f" d="M49 ${y}H423"/><text x="9" y="${y - 12}" fill="#f6f4e8">${u}</text><text x="7" y="${y + 7}" fill="#ceded9" font-size="10">±${fmt(max)}</text><polyline fill="none" stroke="${['#9ce4d0', '#ffcc78', '#fff8db'][j]}" stroke-width="2.2" stroke-dasharray="${['none', '8 3', '2 3'][j]}" points="${data.map((d, i) => 49 + i * 2.33 + ',' + (y - (d[j] * 29) / max).toFixed(2)).join(' ')}"/>`
    })
    .join('')
  el.innerHTML = `<svg viewBox="0 0 436 242" class="scope31" role="img" aria-label="Voltage, output current and power against time">${rows}<path d="M${49 + c.cursor * 3.728} 8v210" stroke="#fff"/><text x="49" y="235" fill="white">0</text><text x="420" text-anchor="end" y="235" fill="white">${fmt(span * 1000)} ms</text></svg><output>${fmt(c.cursor * span * 10)} ms · ${fmt(at[0])} V · ${fmt(at[1])} A · ${fmt(at[2])} W</output><small>Output · ${fmt(n.rms[p.id])} A RMS · ${fmt(-n.average[p.id])} W average</small>`
}
