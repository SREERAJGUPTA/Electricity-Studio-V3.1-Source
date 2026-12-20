import { response, readings, voltage, atTime, sample, interval } from './wave'
import { network, type Branch } from './network'
import { advanceDevice, thermal, event } from './damage'
import { material } from './materials'
import { ohms } from './bands'
export const catalogue = {
  battery: [
    'Battery',
    3,
    'V',
    'Chemical action separates charge. Emf adds in series. In parallel, matched cells share the load and lower internal resistance. Voltage alone cannot predict run time.',
  ],
  switch: [
    'Switch',
    0,
    '',
    'An open gap can support voltage. A closed contact joins its two nodes.',
  ],
  lamp: [
    'Bulb',
    6,
    'Ω',
    'A constant resistance teaching lamp. Brightness saturates near rated power.',
  ],
  resistor: [
    'Resistor',
    6,
    'Ω',
    'Fixed resistance converts electrical work to heat.',
  ],
  cell: [
    'Cell',
    1.5,
    'V',
    'Chemistry maintains a potential difference. Electrons travel in the external metal, ions carry charge internally.',
  ],
  slider: [
    'Rheostat',
    100,
    'Ω',
    'A to W uses part of the track. A to B always uses the full resistance without a wiper load.',
  ],
  ammeter: [
    'Ammeter',
    0,
    '',
    'Break the path and insert in series. Current entering red is positive.',
  ],
  voltmeter: [
    'Voltmeter',
    0,
    '',
    'Measure across two points. The red potential minus the black potential gives the reading.',
  ],
  heater: [
    'Heater',
    6,
    'Ω',
    'Heat capacity 20 J/K. Cooling to 25 °C at 0.4 W/K continues with the power off.',
  ],
  coil: [
    'Coil',
    6,
    'Ω',
    'An approximate long solenoid. DC only, without inductive transients.',
  ],
  fuse: [
    'Fuse',
    2,
    'A',
    'Virtual protection opens after 0.20 s continuously above the rating. Isolate the fault before replacement.',
  ],
  junction: [
    'Junction',
    0,
    '',
    'A filled dot joins wires. Crossings alone are insulated.',
  ],
  dmm: [
    'Multimeter',
    0,
    '',
    'Match the red plug to the dial. Current mode belongs in series. Virtual low-voltage teaching device only.',
  ],
  supply: [
    'Supply',
    6,
    'V',
    'Ideal adjustable voltage supply. Select advanced simulation for signed DC or sinusoidal AC.',
  ],
  current: [
    'Current source',
    1,
    'A',
    'Drives a target current until the terminal voltage reaches its limit.',
  ],
  filament: [
    'Filament',
    2,
    'Ω',
    'Simplified filament. Cold resistance rises by 0.45% per kelvin up to 2525 °C.',
  ],
  straight: [
    'Test wire',
    0.1,
    'Ω',
    'Use the cross-section to inspect a long straight wire in air.',
  ],
  sample: [
    'Test clips',
    0,
    '',
    'Illustrative samples. A dim lamp alone cannot rule out a small current.',
  ],
  push: ['Push button', 0, '', 'Contact closes while pressed.'],
  bar: [
    'Bar magnet',
    0,
    '',
    'Outside the magnet, field lines point from N to S.',
  ],
  horseshoe: [
    'Horseshoe',
    0,
    '',
    'The two pole faces concentrate the field across the gap.',
  ],
  compass: [
    'Compass',
    0,
    '',
    'North follows the vector sum of the local fields.',
  ],
  vector: [
    'Field probe',
    0,
    '',
    'Components use right and up as positive directions.',
  ],
  motor: [
    'DC motor',
    3,
    'Ω',
    'Quasistatic V = IR + 0.05ω. The commutator switches winding connections every half-turn.',
  ],
  bell: [
    'Bell',
    6,
    'Ω',
    'Current pulls the armature until contact opens. The spring returns it as the field decays.',
  ],
  breaker: [
    'Breaker',
    1,
    'A',
    'Reset only after removing the fault. Virtual lessons only.',
  ],
  led: [
    'LED',
    10,
    'Ω',
    'A to K conducts above the forward threshold. Reverse breakdown is outside this model.',
  ],
  change: ['Changeover', 0, '', 'Connect common A to either B or W.'],
} as const
export type Kind = keyof typeof catalogue
export const modes = ['OFF', 'V', 'A', 'Ω', 'Beep']
export const samples = [0.02, 30, Infinity, 12]
export type Point = { x: number; y: number }
export function modern() {
  return {
    advanced: false,
    ac: false,
    hz: 50,
    phase: 0,
    metric: 'instant' as 'instant' | 'mean' | 'ac' | 'rms',
    extended: false,
    alpha: 0,
    melt: false,
    linkR: 0.05,
    i2t: 16,
    dose: 0,
  }
}
export function lead() {
  return {
    metres: 1,
    area: 0.2,
    rho: 1.72e-8,
    alpha: 0.00393,
    C: 20,
    cooling: 0.4,
    temp: 25,
    energy: 0,
    thermalMap: false,
    linked: false,
  }
}
export function wireR(w: Wire) {
  const h = w.physical
  return h
    ? ((h.rho * 1e6 * h.metres) / h.area) * (1 + h.alpha * (h.temp - 25))
    : 0
}

export function defaults(k: Kind) {
  return {
    ...modern(),
    unit: 0,
    bands: 4,
    tolerance: 5,
    actual: 0,
    mystery: false,
    material: 'copper',
    loose: false,
    plate: k === 'motor',
    ratedV: k === 'motor' ? 6 : 3,
    failures: false,
    failed: false,
    damage: 0,
    reason: '',
    lastV: 0,
    lastI: 0,
    lastW: 0,
    lastRating: 0,
    when: -1,
    C: 20,
    cooling: 0.4,
    geometry: false,
    rho: 1e-6,
    metres: 1,
    area: 0.2,
    thermalMap: false,
    strength: 40,
    omega: 0,
    rotation: 0,
    load: 0.007,
    stalled: false,
    copperHeat: 0,
    held: false,
    contact: true,
    pull: 0,
    strikes: 0,
    curve: false,
    forward: 2,
    target: 10,
    hue: 'Red',
    finite: false,
    capacity: 1,
    used: 0,
    empty: false,
    delivered: 0,
  }
}
export const magnetic = (p: Part) =>
  ['bar', 'horseshoe', 'compass', 'vector'].includes(p.kind)
export function part(kind: Kind, id: string, x = 0, y = 0) {
  return {
    id,
    kind,
    x,
    y,
    ...defaults(kind),
    label: '',
    angle: 0,
    value: Number(catalogue[kind][1]),
    rev: false,
    on: false,
    trip: false,
    over: 0,
    temp: 25,
    energy: 0,
    turns: 500,
    length: 0.25,
    core: false,
    linked: false,
    limit: 24,
    pos: 0.5,
    sample: 0,
    cells: kind === 'battery' ? 2 : 1,
    rated: kind === 'motor' ? 3 : 1.5,
    mode: kind === 'ammeter' ? 'A' : 'V',
    jack: kind === 'ammeter' ? 'A' : 'V',
    com: true,
    tips: ['', ''],
    free: [
      { x: x - 90, y: y + 180 },
      { x: x + 90, y: y + 180 },
    ],
    range: 0,
    hold: '',
    min: null as number | null,
    max: null as number | null,
    record: false,
    pin: false,
  }
}
export type Part = ReturnType<typeof part>
export type Wire = {
  id: string
  a: string
  b: string
  bends: Point[]
  physical?: ReturnType<typeof lead>
}
export type Lab = {
  version: 1 | 2
  law?: boolean
  events?: string[]
  earth?: boolean
  filings?: boolean
  arrows?: boolean
  rate?: number
  revealed?: boolean
  prediction?: string
  parts: Part[]
  wires: Wire[]
  real: boolean
  time: number
  lesson: number
  notes: string
  seed: number
}
export const meter = (p: Part) =>
  ['dmm', 'ammeter', 'voltmeter'].includes(p.kind)
export const source = (p: Part) =>
  ['battery', 'cell', 'supply', 'current'].includes(p.kind)
export const ports = (p: Part) =>
  meter(p) || magnetic(p)
    ? []
    : (p.kind === 'junction'
        ? ['A']
        : ['slider', 'change'].includes(p.kind)
          ? ['A', 'B', 'W']
          : ['A', 'B']
      ).map((k) => p.id + '.' + k)
export function resistance(p: Part) {
  if (p.kind === 'sample')
    return p.loose
      ? Infinity
      : p.material === 'copper' && p.sample
        ? samples[p.sample]
        : material(p.material)[2]
  if (p.kind === 'resistor')
    return (p.actual || p.value) * (1 + p.alpha * (p.temp - 25))
  if (p.kind === 'fuse' && p.melt) return p.linkR
  if (p.kind === 'heater' && p.geometry)
    return (p.rho * p.metres * 1e6) / p.area
  if (p.plate && ['lamp', 'heater', 'filament'].includes(p.kind)) {
    const hot = p.ratedV ** 2 / p.rated
    return p.kind === 'filament'
      ? (hot * (1 + 0.0045 * (p.temp - 25))) / (1 + 0.0045 * 1800)
      : hot
  }
  if (p.kind === 'filament') return p.value * (1 + 0.0045 * (p.temp - 25))
  if (p.kind === 'coil' && p.linked)
    return (1.68e-8 * Math.hypot(0.02 * Math.PI * p.turns, p.length)) / 1e-7
  return p.value
}
export const sign = (p: Part) => (p.rev ? -1 : 1)
export const lossR = (p: Part, real: boolean) =>
  real && ['battery', 'cell'].includes(p.kind) ? 0.2 * p.cells : 0
function instant(l: Lab, drive: (p: Part) => number = voltage, zeroDC = false) {
  const pins = l.parts.flatMap(ports),
    edges: Branch[] = l.wires.map((w) => ({
      id: w.id,
      a: w.a,
      b: w.b,
      r: wireR(w),
    }))
  const meters = l.parts.filter(meter),
    regs = l.parts.filter((p) => p.kind === 'current')
  const warnings: string[] = [],
    status: Record<string, string> = {},
    read: Record<string, number> = {},
    power: Record<string, number> = {},
    drop: Record<string, number> = {}
  for (const p of l.parts) {
    const [a, b, w] = ports(p),
      id = p.id,
      r = resistance(p)
    if (!a) continue
    if (p.kind === 'current' || p.kind === 'junction') continue
    if (
      p.failed ||
      p.empty ||
      p.kind === 'led' ||
      (p.kind === 'bell' && (!p.contact || p.held))
    )
      continue
    if (p.kind === 'motor') {
      edges.push({ id, a, b, r, e: zeroDC ? 0 : 0.05 * p.omega })
      continue
    }
    if (source(p))
      edges.push({
        id,
        a,
        b,
        r: lossR(p, l.real),
        e:
          sign(p) *
          (p.ac && p.kind === 'supply' ? drive(p) : zeroDC ? 0 : p.value),
      })
    else if (p.kind === 'slider')
      edges.push(
        { id, a, b: w, r: p.pos * r },
        { id: id + '.wb', a: w, b, r: (1 - p.pos) * r },
      )
    else if (p.kind === 'change') edges.push({ id, a, b: p.on ? w : b, r: 0 })
    else if (['switch', 'push', 'fuse', 'breaker'].includes(p.kind)) {
      if (p.kind === 'fuse' || p.kind === 'breaker' ? !p.trip : p.on)
        edges.push({ id, a, b, r: p.kind === 'fuse' && p.melt ? p.linkR : 0 })
    } else if (isFinite(r)) edges.push({ id, a, b, r })
  }
  for (const m of meters) {
    const [a, b] = m.tips,
      id = m.id
    const msg =
      m.mode === 'OFF'
        ? 'Off'
        : !m.com
          ? 'Connect black to COM'
          : m.jack !== (m.mode === 'A' ? 'A' : 'V')
            ? 'Move red to ' + (m.mode === 'A' ? 'A' : 'V/Ω')
            : m.mode === 'A' && m.trip
              ? 'Fuse open · disconnect and repair'
              : !a || !b
                ? 'Attach both tips'
                : ''
    status[id] = msg
    if (!msg && m.mode === 'A')
      edges.push({ id, a, b, sensor: true, r: l.real ? 0.05 : 0 })
  }
  // Start at compliance and regulate if the load permits it.
  const regulated = new Set<string>()
  const leds = l.parts.filter((p) => p.kind === 'led')
  function run() {
    const base: Branch[] = [
      ...edges,
      ...regs.map((p) => {
        const [a, b] = ports(p)
        return {
          id: p.id,
          a,
          b,
          r: 0,
          ...(regulated.has(p.id)
            ? { j: -sign(p) * p.value }
            : { e: sign(p) * p.limit }),
        }
      }),
    ]
    // Active-set solve. Verify both conducting current and blocking voltage.
    const active = new Set(leds)
    for (let iter = 0; ; iter++) {
      const net = network(pins, [
        ...base,
        ...[...active].map((p) => {
          const [a, b] = ports(p)
          return { id: p.id, a, b, r: p.value, e: p.forward * sign(p) }
        }),
      ])
      const mismatch = leds.find((p) =>
        active.has(p)
          ? net.amps[p.id] * sign(p) < -1e-12
          : net.diff(p.id + '.A', p.id + '.B') * sign(p) > p.forward + 1e-10,
      )
      if (!mismatch) return net
      if (iter > leds.length * 4) {
        net.errors.push('LED state unresolved')
        return net
      }
      if (active.has(mismatch)) active.delete(mismatch)
      else active.add(mismatch)
    }
  }
  let n = run()
  for (const p of regs) {
    const [a, b] = ports(p)
    if (n.bad.has(a) || -n.amps[p.id] * sign(p) >= p.value) {
      regulated.add(p.id)
      const candidate = run()
      if (
        Number.isFinite(candidate.diff(a, b)) &&
        Math.abs(candidate.diff(a, b)) <= p.limit + 1e-8
      )
        n = candidate
      else regulated.delete(p.id)
    }
    if (!regulated.has(p.id))
      warnings.push('Voltage limit reached · current outside regulation')
  }
  const floating = new Set<string>()
  for (const m of meters)
    if (!status[m.id] && m.mode === 'V') {
      const [a, b] = m.tips
      if (n.group(a) !== n.group(b)) floating.add(m.id)
      else if (l.real) edges.push({ id: m.id, a, b, r: 1e7 })
    }
  if (l.real && meters.length) n = run()
  const sources = l.parts.filter(source)
  for (const [i, p] of sources.entries())
    for (const q of sources.slice(i + 1)) {
      const [a, b] = ports(p).map(n.node),
        [c, d] = ports(q).map(n.node)
      if (
        ((a === c && b === d) || (a === d && b === c)) &&
        p.value * sign(p) !== q.value * sign(q) * (a === c ? 1 : -1)
      )
        warnings.push('Unequal parallel sources · check circulating current')
    }
  for (const p of l.parts) {
    const id = p.id,
      [a, b, w] = meter(p) ? p.tips : ports(p)
    let v = n.diff(a, p.kind === 'change' && p.on ? w : b)
    const i = n.amps[id] ?? 0
    if (p.kind === 'resistor' && p.value < 0.1 && Math.abs(i) > 10)
      warnings.push('Low-resistance path · inspect the bypass')
    if (p.finite && i * sign(p) > 1e-10)
      warnings.push('Reverse charge unsupported · disconnect cell')
    if (
      p.kind === 'led' &&
      (v * sign(p) < -5 || i * sign(p) > p.target / 1000 + 1e-8)
    )
      warnings.push('LED outside rating · check polarity and series resistance')
    drop[id] = v
    power[id] = i === 0 ? 0 : v * i
    if (
      p.kind === 'resistor' ||
      p.kind === 'heater' ||
      p.kind === 'filament' ||
      (p.kind === 'fuse' && p.melt)
    ) {
      const r = resistance(p)
      power[id] = i * i * r
      if (i && r < 0.01) drop[id] = i * r
    }
    if (p.kind === 'slider')
      power[id] =
        resistance(p) * (p.pos * i * i + (1 - p.pos) * n.amps[id + '.wb'] ** 2)
    if (!meter(p) || status[id]) continue
    if (p.mode === 'V') {
      if (floating.has(id)) status[id] = 'Floating networks'
      else read[id] = v
    } else if (p.mode === 'A') {
      read[id] = i
      if (
        sources.some((q) => {
          const [x, y] = ports(q).map(n.node)
          return (
            (x === n.node(a) && y === n.node(b)) ||
            (x === n.node(b) && y === n.node(a))
          )
        })
      )
        warnings.push(
          'Meter across source · remove one tip and insert in series',
        )
    } else {
      const touches = (q: Part) =>
        ports(q).some((t) => [n.group(a), n.group(b)].includes(n.group(t)))
      if (sources.some(touches)) status[id] = 'Disconnect sources first'
      else if (
        l.parts.some(
          (q) =>
            ['filament', 'motor', 'bell', 'led'].includes(q.kind) && touches(q),
        )
      )
        status[id] = 'Remove nonlinear devices'
      else if (n.group(a) !== n.group(b)) status[id] = 'Open path'
      else
        read[id] =
          network(pins, [
            ...n.edges,
            { id: 'stimulus', a: b, b: a, r: 0, j: 0.001 },
          ]).diff(a, b) * 1000
    }
    if (!status[id] && !Number.isFinite(read[id]))
      status[id] = 'Indeterminate · check bypass'
  }
  for (const w of l.wires) {
    const r = wireR(w),
      i = n.amps[w.id]
    drop[w.id] = r ? r * i : 0
    power[w.id] = r ? r * i * i : 0
  }
  if (n.uncertain.size && !n.errors.length)
    warnings.push('Ideal loop · ambiguous current. Add physical leads.')
  return {
    ...n,
    read,
    power,
    drop,
    status,
    warnings: [...new Set([...n.errors, ...warnings])],
    regulated,
  }
}
export type Instant = ReturnType<typeof instant>
function measure(l: Lab, n: Instant) {
  const sources = l.parts.filter((p) => p.ac && p.kind === 'supply')
  return readings(
    l,
    n,
    sources.length ? response(l, instant, sources) : undefined,
  )
}
export function solve(l: Lab) {
  return measure(l, instant(l))
}
export type Result = ReturnType<typeof solve>
export function scope(l: Lab, n: Result, id: string, offsetSeconds: number) {
  const t = n.trace
  if (!t) return sample(n, id)
  return t.nonlinear
    ? sample(
        instant(l, (p) => voltage(p, offsetSeconds)),
        id,
      )
    : atTime(t, id, l.time - t.origin + offsetSeconds)
}
function fuseRate(p: Part) {
  return p.cooling
    ? Math.max(p.cooling / p.C, (1.01 * p.value * p.value) / p.i2t)
    : 0
}
function heatDose(p: Part, i: number, dt: number) {
  const k = fuseRate(p)
  return k
    ? p.dose + ((i * i) / k - p.dose) * -Math.expm1(-k * dt)
    : p.dose + i * i * dt
}
function meltAt(p: Part, i: number) {
  const k = fuseRate(p),
    d = p.i2t - p.dose
  if (d <= 0) return 0
  if (i * i <= k * p.i2t) return Infinity
  return k ? -Math.log1p((-k * d) / (i * i - k * p.dose)) / k : d / (i * i)
}
function advance(l: Lab, n: Instant, dt: number, atEvent?: () => Instant) {
  let dirty = false
  for (const w of l.wires) {
    const h = w.physical
    if (!h) continue
    const i = n.amps[w.id],
      P = Number.isFinite(i) ? i * i * wireR(w) : 0
    const temp = thermal(h.temp, P, h.C, h.cooling, dt)
    if (h.alpha && temp !== h.temp) dirty = true
    h.temp = temp
    h.energy += P * dt
  }
  for (const p of l.parts) {
    const watts = n.power[p.id],
      i = n.amps[p.id] ?? 0
    if (!Number.isFinite(i)) {
      p.over = 0
      continue
    }
    if (n.bad.size && ports(p).some((a) => n.bad.has(a))) continue
    if (
      advanceDevice(
        l,
        p,
        n.drop[p.id],
        i,
        Number.isFinite(watts) ? watts : 0,
        dt,
      )
    )
      dirty = true
    if (p.kind === 'fuse' && p.melt) {
      p.dose = heatDose(p, i, dt)
      p.temp = 25 + (p.linkR * p.dose) / p.C
      if (!p.trip && p.dose >= p.i2t * (1 - 1e-10)) {
        const sample = atEvent?.() ?? n
        p.dose = p.i2t
        p.trip = true
        dirty = true
        p.temp = 25 + (p.linkR * p.i2t) / p.C
        event(
          l,
          p,
          'Fuse melted · thermal I²t threshold',
          sample.drop[p.id] ?? n.drop[p.id],
          sample.amps[p.id] ?? i,
          l.time + dt,
        )
      }
    }
    if (
      (p.kind === 'fuse' && !p.curve && !p.melt) ||
      (meter(p) && p.mode === 'A' && !p.extended)
    ) {
      p.over = Math.abs(i) > (meter(p) ? 10 : p.value) ? p.over + dt : 0
      if (p.over >= 0.2 - 1e-10 && !p.trip) {
        event(
          l,
          p,
          meter(p) ? 'Meter fuse open' : 'Fuse melted',
          n.drop[p.id],
          i,
          l.time + dt,
        )
        p.trip = true
        dirty = true
      }
    }
    const heat = source(p) ? i * i * lossR(p, l.real) : watts
    if (Number.isFinite(heat) && heat > 0) p.energy += heat * dt
    if (p.kind === 'fuse' && p.curve && !p.melt) {
      p.temp = thermal(
        p.temp,
        Math.min(200, (i / p.value) ** 2),
        0.05,
        0.02,
        dt,
      )
    }
    if (p.kind === 'heater' || p.kind === 'filament' || p.kind === 'resistor') {
      const fil = p.kind === 'filament',
        k = fil ? (p.plate ? p.rated / 1800 : 0.003) : p.cooling,
        C = fil ? (p.plate ? k * 0.5 : 0.0015) : p.C,
        prev = p.temp
      p.temp = Math.min(
        fil ? 2525 : Infinity,
        thermal(prev, Number.isFinite(heat) ? Math.max(0, heat) : 0, C, k, dt),
      )
      if ((fil || p.alpha) && prev !== p.temp) dirty = true
    }
  }
  l.time += dt
  return dirty
}
// Limit a thermal coefficient change in explicit feedback. The actual
// temperature update remains exponential, including k=0 and disconnected loads.
function feedbackStep(l: Lab, n: Instant) {
  let bound = Infinity
  function limit(
    alpha: number,
    temp: number,
    watts: number,
    C: number,
    k: number,
  ) {
    if (!alpha || !Number.isFinite(watts)) return
    const rate = Math.abs(watts - k * (temp - 25))
    if (rate > 0)
      bound = Math.min(bound, (0.01 * (1 / alpha + temp - 25) * C) / rate)
  }
  for (const p of l.parts) {
    if (p.kind === 'resistor')
      limit(p.alpha, p.temp, n.power[p.id], p.C, p.cooling)
    if (p.kind === 'filament' && p.temp < 2525) {
      const k = p.plate ? p.rated / 1800 : 0.003
      limit(0.0045, p.temp, n.power[p.id], k * 0.5, k)
    }
  }
  for (const w of l.wires)
    if (w.physical) {
      const h = w.physical
      limit(h.alpha, h.temp, n.power[w.id], h.C, h.cooling)
    }
  return bound
}
export function thermalStep(l: Lab, n: Result, dt: number): Result {
  if (!Number.isFinite(dt) || dt <= 0) return n
  const fuses = l.parts.filter((p) => p.melt && p.kind === 'fuse')
  const feedback =
    l.parts.some(
      (p) => p.kind === 'filament' || (p.kind === 'resistor' && p.alpha),
    ) || l.wires.some((w) => w.physical?.alpha)
  const varying =
    feedback ||
    l.parts.some((p) => p.kind === 'motor' || p.kind === 'bell' || p.failures)
  const sources = l.parts.filter((p) => p.ac && p.kind === 'supply')
  if (!sources.length && !fuses.length && !varying)
    return advance(l, n, dt) ? solve(l) : n
  const frequency = Math.max(0, ...sources.map((p) => p.hz))
  // For invariant linear loads use exact mean-square current over the
  // integration interval. No dependence on a particular display rate.
  const resolved =
    varying ||
    l.parts.some(
      (p) =>
        p.finite ||
        p.kind === 'slider' ||
        p.kind === 'breaker' ||
        (p.kind === 'fuse' && !p.melt),
    ) ||
    n.trace?.axes.length !== 1
  let remaining = dt,
    dirty = false,
    current: Instant = n
  // At a constant nonlinear operating point, full periods repeat. Integrate
  // complete periods from the converged waveform, then resolve any remainder.
  const turns = Math.floor(dt * frequency)
  if (
    turns > 0 &&
    n.trace?.nonlinear &&
    !varying &&
    sources.length === 1 &&
    !l.parts.some(
      (p) =>
        p.finite ||
        p.kind === 'breaker' ||
        p.kind === 'fuse' ||
        (meter(p) && p.mode === 'A' && !p.extended),
    )
  ) {
    const h = turns / frequency
    advance(l, { ...n, amps: n.rms, power: n.average, drop: n.vm }, h)
    remaining -= h
  }
  // Smooth sine forcing at high frequency needs fewer samples per period
  // than switching. A separate feedback bound limits coefficient changes.
  const smooth =
    varying &&
    !n.trace?.nonlinear &&
    !l.parts.some(
      (p) =>
        p.kind === 'bell' ||
        p.kind === 'breaker' ||
        p.kind === 'fuse' ||
        p.failures,
    )
  const samples = smooth
    ? Math.max(12, Math.min(64, Math.ceil(12000 / frequency)))
    : 64
  while (remaining > 1e-13) {
    let h = Math.min(
      remaining,
      varying ? 1 / 240 : dt,
      frequency && resolved ? 1 / (frequency * samples) : dt,
    )
    if (frequency)
      for (const p of fuses)
        if (!p.trip && p.cooling) h = Math.min(h, 1 / (48 * frequency))
    const offset = l.time - (n.trace?.origin ?? 0),
      exact = !!frequency && !resolved && !dirty && n.trace
    const during = (d: number): Instant =>
      !frequency
        ? current
        : exact
          ? interval(exact, offset, d, current)
          : instant(l, (p) => voltage(p, 0.5 * d))
    let m = during(h)
    if (feedback) {
      const bound = feedbackStep(l, m)
      if (bound < h) {
        h = Math.min(h, Math.max(bound, 1e-10))
        m = during(h)
      }
    }
    // Locate the first crossing, apply it, then solve the remaining
    // interval with that branch open. A fuse never waits for a screen paint.
    for (const p of fuses)
      if (!p.trip) {
        const i = m.amps[p.id],
          at = meltAt(p, i)
        if (Number.isFinite(at) && at < h) {
          let end = at
          if (frequency) {
            let lo = 0,
              hi = h
            for (let j = 0; j < 34; j++) {
              const mid = (lo + hi) * 0.5
              if (heatDose(p, during(mid).amps[p.id], mid) < p.i2t) lo = mid
              else hi = mid
            }
            end = hi
          }
          h = Math.min(h, Math.max(end, 1e-13))
          m = during(h)
        }
      }
    const changed = advance(
      l,
      m,
      h,
      frequency ? () => instant(l, (p) => voltage(p, h)) : undefined,
    )
    for (const p of sources)
      p.phase = (((p.phase + 360 * p.hz * h) % 360) + 360) % 360
    remaining -= h
    dirty ||= changed
    if (changed && !frequency && remaining > 1e-13) current = instant(l)
    if (changed && frequency && !resolved && remaining > 1e-13) {
      // Remaining topology can have completely different amplitudes.
      return thermalStep(l, solve(l), remaining)
    }
  }
  if (!frequency) return dirty ? solve(l) : n
  const next = instant(l)
  return dirty ? measure(l, next) : readings(l, next, n.trace)
}
export const wireField = (i: number, cm: number) =>
  (20 * i) / Math.max(0.25, cm)
export function coilField(p: Part, i: number) {
  const micro = (4 * Math.PI * 0.1 * p.turns * sign(p) * i) / p.length
  return p.core ? micro + 50000 * Math.tanh(micro / 1000) : micro
}
export const ranges = (p: Part) =>
  p.mode === 'A'
    ? p.extended
      ? [2, 10, 200, 2000, 200000]
      : [2, 10]
    : p.mode === 'V'
      ? p.extended
        ? [2, 20, 200, 2000]
        : [2, 20, 200]
      : [200, 2000, 20000, 200000, 2000000, 20000000, 200000000, 2000000000]
export const fmt = (v: number) =>
  Number.isFinite(v) ? String(+v.toPrecision(4)) : '—'
export function display(p: Part, n: Result, auto = 0) {
  const v = n.read[p.id],
    s = n.status[p.id],
    unit = p.mode === 'Beep' ? 'Ω' : p.mode
  let index = Math.max(0, Math.min(auto, ranges(p).length - 1))
  while (Math.abs(v) > ranges(p)[index] && index < ranges(p).length - 1) index++
  while (index && Math.abs(v) < ranges(p)[index - 1] * 0.9) index--
  const overflow = Math.abs(v) > (p.range || ranges(p)[index])
  const milli = unit !== 'Ω' && Math.abs(v) < 0.2 && Math.abs(v) > 0
  const num =
    milli && Math.abs(v) < 0.000005
      ? (v * 1000).toExponential(1)
      : (v * (milli ? 1000 : 1))
          .toFixed(milli ? 2 : 3)
          .replace(/^-0\.000$/, '0.000')
  const raw = s
    ? s === 'Open path'
      ? 'OL'
      : '— — —'
    : overflow
      ? 'OL'
      : unit === 'Ω' && Math.abs(v) >= 1000
        ? ohms(v)
        : unit === 'Ω' && Math.abs(v) < 1
          ? +v.toPrecision(7) + ' Ω'
          : milli && Math.abs(v) < 0.001
            ? +(
                v * (Math.abs(v) < 1e-9 ? 1e12 : Math.abs(v) < 1e-6 ? 1e9 : 1e6)
              ).toPrecision(5) +
              (Math.abs(v) < 1e-9 ? ' p' : Math.abs(v) < 1e-6 ? ' n' : ' µ') +
              unit
            : num + ' ' + (milli ? 'm' : '') + unit
  return {
    raw,
    text: p.mode === 'OFF' ? 'OFF' : p.hold || raw,
    index,
    caption:
      s ||
      (overflow
        ? 'Range exceeded'
        : p.mode === 'Beep'
          ? v < 30 - 1e-9
            ? 'Continuity < 30 Ω'
            : 'No tone'
          : 'Connected'),
  }
}
