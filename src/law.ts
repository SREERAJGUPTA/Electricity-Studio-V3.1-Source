import {
  type Lab,
  type Part,
  type Result,
  fmt,
  part,
  resistance,
  sign,
} from './model'
import { preset } from './lessons'
import { field31, slider31, sel31 } from './instruments'
import { ohms } from './bands'

export function lawBench() {
  const l = preset(-1)
  l.law = true
  const s = Object.assign(part('supply', 'source', 137, 271), {
    angle: 90,
    value: 3,
  })
  const q = Object.assign(part('resistor', 'load', 644, 221), { value: 100 })
  const j = part('junction', 'joint', 393, 221)
  const a = Object.assign(part('ammeter', 'amps', 328, 38), {
    tips: ['source.A', 'joint.A'],
  })
  const v = Object.assign(part('voltmeter', 'volts', 668, 38), {
    tips: ['load.A', 'load.B'],
  })
  l.parts = [s, q, j, a, v]
  l.wires = [
    { id: 'inlet', a: 'joint.A', b: 'load.A', bends: [] },
    {
      id: 'outlet',
      a: 'load.B',
      b: 'source.B',
      bends: [
        { x: 916, y: 221 },
        { x: 916, y: 408 },
        { x: 137, y: 408 },
      ],
    },
  ]
  return l
}
export function requestCurrent(
  lockR: boolean,
  i: number,
  v: number,
  r: number,
) {
  if (!isFinite(i)) throw Error('Enter a finite current.')
  if (lockR) {
    const value = i * r
    if (Math.abs(value) > 1000) throw Error('The source is limited to ±1000 V.')
    return { voltage: value }
  }
  if (i === 0)
    throw Error(
      v
        ? 'Open the circuit for exactly zero current at finite voltage.'
        : 'At zero volts, zero current does not determine R.',
    )
  const value = v / i
  if (!v || value < 0.01 || value > 1e9)
    throw Error('No positive resistance in range can meet this target.')
  return { resistance: value }
}
export type Datum = {
  v: number
  i: number
  r: number
  t: number
  temp: number
  model: string
  state: string
  group: string
}
export function datum(l: Lab, n: Result, axis: number): Datum | undefined {
  const p = l.parts.find((p) => p.id === 'load')
  if (
    !p ||
    n.trace ||
    !isFinite(n.drop.load) ||
    !isFinite(n.amps.load) ||
    n.bad.size
  )
    return
  const r = resistance(p),
    v = n.drop.load,
    i = n.amps.load
  const hot = p.kind === 'filament' || !!p.alpha
  const settled =
    !hot ||
    Math.abs(
      n.power.load -
        (p.kind === 'filament' ? 0.003 : p.cooling) * (p.temp - 25),
    ) < 0.0005
  return {
    v,
    i,
    r,
    t: l.time,
    temp: p.temp,
    model: p.kind,
    state: settled ? 'settled' : 'transient',
    group: [
      p.id,
      p.kind,
      p.alpha,
      p.C,
      p.cooling,
      l.real,
      axis < 2 ? 'R' + (p.actual || p.value) : 'V' + v.toPrecision(9),
    ].join('/'),
  }
}
export const experiment = () => ({
  lock: 0,
  axis: 0,
  ma: false,
  prediction: false,
  teacher: false,
  step: 1,
  records: [] as Datum[],
  cursor: 0,
  geometry: {
    rho: 1e-6,
    metres: 10,
    diameter: Math.sqrt(0.4 / Math.PI),
    coupled: false,
  },
})
export type Experiment = ReturnType<typeof experiment>
export function button(key: string, label: string, chosen = false) {
  return `<button type="button" class="soft ${chosen ? 'chosen' : ''}" data-action="law:${key}">${label}</button>`
}
export const axes = [
  'V against I',
  'I against V',
  'I against R',
  'I against 1/R',
]
export const equation = (
  m: Experiment,
) => `<div class="equation" aria-label="Voltage equals current times resistance">${['V', 'I', 'R'].map((x, i) => `${i === 0 ? '' : i === 1 ? '=' : '×'}<button data-action="law:${x}" aria-label="Explain ${x}"><b>${x}</b><span id="bar${x}"></span></button>`).join('')}</div>
<output id="lawEq"></output><small id="deviation"></small><small id="why31">Select a symbol. Brass ticks mark the starting values.</small>
<div class="row">${button('units', m.ma ? 'Use A' : 'Use mA')}${button('graph', 'Graph & table')}</div>`
export function lawPanel(m: Experiment, s: Part, p: Part) {
  const fixed = p.kind === 'resistor'
  return `<div class="lab31 lesson31">${equation(m)}
 ${sel31('lock', 'Find', m.lock, ['I · set V & R', 'V · pin R, set I', 'R · pin V, set I'])}
 ${m.lock === 1 ? '' : field31('voltage', 'Voltage · V', sign(s) * s.value, -1000, 1000) + slider31('voltage', 'Supply voltage', s.value, 0, Math.max(12, s.value), 0.1)}
 ${m.lock === 2 || !fixed ? '' : field31('res', 'Resistance · Ω', p.value, 0.01, 1e9) + slider31('res', 'Resistance in ohms', p.value, 1, Math.max(500, p.value), 1)}
 ${m.lock ? field31('aim', 'Target · mA', 30, -1e8, 1e8) : ''}
 <section class="prediction"><b>Hold one quantity steady</b><p>At 3 V and 100 Ω, what changes if you double the voltage? Then double R.</p>
 <div class="row">${button('twice', '6 V') + button('double', '200 Ω') + button('reset', 'Reset')}</div>
 ${!m.teacher ? button('predict', m.prediction ? 'Hide prediction' : 'Reveal prediction') : ''}
 ${m.prediction && !m.teacher ? '<p>30 → 60 → 30 mA. Doubling both leaves V/R unchanged.</p>' : ''}</section>
 ${button('wire', 'Resistance of a wire') + button('filament', fixed ? 'Compare a filament' : 'Use fixed resistor') + button('teach', m.teacher ? 'Teacher mode ✓' : 'Teacher mode') + button('return', 'Return to my bench')}</div>`
}
function xy(d: Datum, j: number) {
  return j === 0
    ? [d.i * 1000, d.v]
    : [j === 1 ? d.v : j === 2 ? d.r : 1 / d.r, d.i * 1000]
}
export function slope(pts: Datum[], j: number) {
  const pairs = pts.map((o) => xy(o, j))
  if (pairs.length < 2 || j === 2) return NaN
  const means = [0, 1].map(
    (i) => pairs.reduce((a, b) => a + b[i], 0) / pairs.length,
  )
  let cov = 0,
    varX = 0
  for (const [x, y] of pairs) {
    cov += (x - means[0]) * (y - means[1])
    varX += (x - means[0]) ** 2
  }
  return (cov / varX) * (j === 0 ? 1000 : 0.001)
}
export function plot(m: Experiment, live?: Datum) {
  const j = m.axis,
    pts = m.records.filter((o) => o.group === live?.group)
  if (!live) return '<p>Use the DC test circuit with a complete load path.</p>'
  const a = [...pts, live].map((o) => xy(o, j)),
    [cx, cy] = a.at(-1)!
  const x0 = Math.min(0, ...a.map((q) => q[0])),
    y0 = Math.min(0, ...a.map((q) => q[1]))
  const dx = (Math.max(0, ...a.map((q) => q[0])) - x0 || 1) * 1.1,
    dy = (Math.max(0, ...a.map((q) => q[1])) - y0 || 1) * 1.1
  const X = (x: number) => 66 + (396 * (x - x0)) / dx,
    Y = (y: number) => 219 - (183 * (y - y0)) / dy
  const fit = slope(pts, j),
    nonlinear = live.model === 'filament'
  const name = ['ΔV / ΔI', 'ΔI / ΔV', 'Inverse curve', 'ΔI / Δ(1/R)'][j]
  const hint = m.teacher
    ? 'Use rise and run to estimate the slope.'
    : j === 2
      ? 'I = V/R at fixed voltage'
      : isFinite(fit)
        ? name + ' = ' + fmt(fit) + [' Ω', ' S', '', ' V'][j]
        : 'Record two distinct points for ' + name
  const curve =
    j === 2 && live.v && x0 === 0
      ? Array.from({ length: 161 }, (_, i) => {
          const x = (dx * (i + 1)) / 161,
            y = (live.v / x) * 1000
          return y >= y0 && y <= y0 + dy ? X(x) + ',' + Y(y) : ''
        }).join(' ')
      : ''
  const sorted = a.slice(0, -1).sort((a, b) => a[0] - b[0])
  const first = sorted[0],
    last = sorted.at(-1)
  const cursor = pts[m.cursor]
  return `<svg viewBox="0 0 490 268" aria-label="${axes[j]} plot, solid recorded points and a ring for the live value" role="img">
 ${Array.from({ length: 6 }, (_, i) => `<path stroke="#e4dfd4" d="M${66 + 79.2 * i} 36V219M66 ${219 - 36.6 * i}H462"/><text x="${66 + 79.2 * i}" y="238" text-anchor="middle">${fmt(x0 + (dx * i) / 5)}</text><text text-anchor="end" x="58" y="${224 - i * 36.6}">${fmt(y0 + (dy * i) / 5)}</text>`).join('')}
 <path d="M66 28V219H470" stroke="#2b4551" stroke-width="1.6" fill="none"/>
 <text x="65" y="18">${j ? 'Current · mA' : 'Voltage · V'}</text><text x="264" y="261" text-anchor="middle">${['Current · mA', 'Voltage · V', 'Resistance · Ω', 'Conductance · S'][j]}</text>
 <polyline points="${curve || sorted.map(([x, y]) => X(x) + ',' + Y(y)).join(' ')}" stroke="#146e69" fill="none" stroke-width="2.5"/>
 ${last && first && j !== 2 ? `<path d="M${X(first[0])} ${Y(first[1])}H${X(last[0])}V${Y(last[1])}" fill="none" stroke="#a06824" stroke-dasharray="6 3" stroke-width="2"/>` : ''}
 ${cursor ? `<path stroke="#20354c" d="M${X(xy(cursor, j)[0])} 36V219" stroke-dasharray="3 3"/>` : ''}
 ${sorted.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#146e69"/>`).join('')}
 <circle cx="${X(cx)}" cy="${Y(cy)}" r="8" fill="none" stroke="#b35817" stroke-width="3"/></svg>
 <output>${nonlinear && !m.teacher ? 'V/I now = ' + fmt(live.v / live.i) + ' Ω · local ΔV/ΔI ≈ ' + fmt(slope(pts.slice(-2), 0)) + ' Ω' : hint}</output>
 <small>○ Live · ● Recorded · dashed rise/run · ${pts.length} in trace · ${m.records.length} total</small>
 ${cursor ? `<p>Cursor ${m.cursor + 1} · ${fmt(cursor.v)} V · ${fmt(cursor.i * 1000)} mA · ${fmt(cursor.temp)} °C · ${cursor.state}</p>` : ''}`
}
export function dataTable(rows: Datum[]) {
  return `<table><thead><tr><th>s</th><th>V</th><th>mA</th><th>°C</th><th>State</th></tr></thead><tbody>${rows.map((o) => `<tr><td>${fmt(o.t)}</td><td>${fmt(o.v)}</td><td>${fmt(1000 * o.i)}</td><td>${fmt(o.temp)}</td><td>${o.state}</td></tr>`).join('')}</tbody></table>`
}
export function chart(m: Experiment, p: Part, s: Part) {
  return `<div class="lab31 chart31"><div>
 ${sel31('axis', 'Axes', m.axis, axes)}
 <div id="plot31"></div>${slider31('point', 'Graph cursor', m.cursor, 0, Math.max(0, m.records.length - 1), 1)}
 <div class="row">${button('record', 'Record point') + button('clear', 'Clear') + button('csv', 'CSV')}</div>
 </div><div class="tools31">
 ${field31('voltage', 'Source V', s.value * sign(s), -1000, 1000)}
 ${p.kind === 'resistor' ? field31('res', 'Load Ω', p.value, 0.01, 1e9) : ''}
 ${field31('step', 'Step · ' + (m.axis < 2 ? 'V' : 'Ω'), m.step, m.axis < 2 ? 0.001 : 0.01, m.axis < 2 ? 200 : 2e8)}
 <div class="row">${button('sweep', 'Sweep × 5') + button('stop', 'Stop')}</div>
 <div id="table31"></div></div></div>
 <details class="fold challenges"><summary>Three classroom challenges</summary>
 <p>1. Sweep an unknown resistor. What does the rise divided by the run tell you?</p>
 <p>2. At 25 mA, how much voltage keeps the current steady when R rises to 200 Ω?</p>
 <p>3. Repeat the sweep with a warming filament. Compare the ratio at a point with the slope nearby.</p>
 ${m.teacher ? '' : '<details><summary>Worked solutions</summary><p>1. A 4 V rise over 40 mA gives 4/0.040 = 100 Ω. Reversing the axes gives 0.010 S.<br>2. 0.025 A × 200 Ω = 5 V.<br>3. V/I is the slope from the origin. Nearby ΔV/ΔI estimates the tangent for the measured thermal history. The two can differ as the filament warms.</p></details>'}</details>`
}
export const wireOhms = (m: Experiment) =>
  (m.geometry.rho * 1e6 * m.geometry.metres) /
  ((Math.PI * m.geometry.diameter ** 2) / 4)
export function conductor(m: Experiment) {
  const g = m.geometry
  return `<div class="lab31">
 <div id="strand"></div>
 ${sel31('rho', 'Material', g.rho, ['Nichrome', 'Copper', 'Aluminium'], [1e-6, 1.72e-8, 2.82e-8])}
 ${field31('metres', 'Length · m', g.metres, 0.001, 1000) + slider31('metres', 'Length in metres', g.metres, 0.1, 30, 0.1)}
 ${field31('diameter', 'Diameter · mm', g.diameter, 0.001, 10) + slider31('diameter', 'Diameter in mm', g.diameter, 0.01, 2, 0.01)}
 ${field31('area', 'Area · mm²', (Math.PI * g.diameter ** 2) / 4, (Math.PI * 0.001 ** 2) / 4, Math.PI * 25)}
 <div class="row">${button('long', '2× length') + button('thick', '2× diameter')}</div>
 ${button('couple', g.coupled ? 'Heating enabled · return to fixed 25 °C' : 'Couple temperature', g.coupled)}
 <small>At 25 °C, R₀ = ρL/A. Heating adds R = R₀(1 + αΔT).</small>
 ${button('apply', 'Use in this trial') + button('send', 'Use this wire on my bench')}</div>`
}
export function wireDrawing(m: Experiment) {
  const g = m.geometry,
    w = 350 * Math.min(1, g.metres / 30),
    h = 46 * Math.min(1, g.diameter / 2)
  return `<svg viewBox="0 0 394 115"><defs><linearGradient id="copper31" x2="0%" y2="100%"><stop stop-color="#733620"/><stop offset=".28" stop-color="#ffce96"/><stop offset=".57" stop-color="#ca7144"/><stop offset="1" stop-color="#7c3622"/></linearGradient></defs>
 <path d="M20 75v8h350v-8M195 75v8" fill="none" stroke="#857352"/>
 <text y="102" x="20">0</text><text y="102" x="175">15 m</text><text y="102" x="333">30 m</text>
 <rect x="20" y="${40 - h / 2}" width="${w}" height="${h}" fill="url(#copper31)"/><ellipse cx="${20 + w}" cy="40" rx="${h * 0.2}" ry="${h / 2}" fill="#f1b879" stroke="#934423"/></svg>
 <small>Length 0–30 m · diameter 0–2 mm · separate scales, capped</small>
 <output>R = ρL/A = ${ohms(wireOhms(m))}<br>A = πd²/4 = ${fmt((Math.PI * g.diameter ** 2) / 4)} mm² · ρ = ${fmt(g.rho)} Ω m</output>`
}
