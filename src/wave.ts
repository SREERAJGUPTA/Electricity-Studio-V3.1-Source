import type { Lab, Part, Instant } from './model'
export type Sample = { v: number; i: number; p: number }
type Channel = Record<string, number>
type Statistics = {
  average: Channel
  rms: Channel
  mean: Channel
  vrms: Channel
  vm: Channel
}
type Solve = (l: Lab, drive?: (p: Part) => number, zeroDC?: boolean) => Instant
type Axis = { hz: number; x: Record<string, Sample>; y: Record<string, Sample> }
type Trace = {
  stats: Statistics
  origin: number
  frequency: number
  axes: Axis[]
  dc: Record<string, Sample>
  nonlinear: boolean
  diagnostic: string
}
const rad = 2 * Math.PI
export const voltage = (p: Part, t = 0) => {
  const a = (p.phase / 360 + t * p.hz) % 1
  return (
    p.value *
    Math.SQRT2 *
    (a === 0 || Math.abs(a) === 0.5 ? 0 : Math.sin(rad * a))
  )
}
export function sample(n: Instant, id: string): Sample {
  const v = n.drop[id] ?? 0,
    i = n.amps[id] ?? 0
  return { v, i, p: n.power[id] ?? 0 }
}
function metrics(): Statistics {
  return { average: {}, rms: {}, mean: {}, vrms: {}, vm: {} }
}
const square = (x: number) => x * x
export function response(l: Lab, run: Solve, sources: Part[]): Trace {
  const ids = [...l.parts, ...l.wires].map((p) => p.id),
    frequencies = [...new Set(sources.map((p) => p.hz))],
    frequency = Math.max(...frequencies),
    nonlinear = l.parts.some((p) => p.kind === 'led' || p.kind === 'current')
  const t: Trace = {
    stats: metrics(),
    origin: l.time,
    frequency,
    axes: [],
    dc: {},
    nonlinear,
    diagnostic: '',
  }
  if (nonlinear) {
    // Integrate the actual conducting or blocking solution. Double the number
    // of midpoint samples until the measured powers and RMS converge.
    const span = 1 / Math.min(...frequencies)
    for (let count = 64; count <= 1024; count *= 2) {
      const a = metrics()
      for (const id of ids)
        for (const key of Object.values(a) as Channel[]) key[id] = 0
      for (let j = 0; j < count; j++) {
        const n = run(l, (p) => voltage(p, ((j + 0.5) * span) / count))
        for (const id of ids) {
          const { v, i, p } = sample(n, id)
          a.average[id] += p / count
          a.mean[id] += i / count
          a.vm[id] += v / count
          a.rms[id] += (i * i) / count
          a.vrms[id] += (v * v) / count
        }
      }
      for (const id of ids) {
        a.rms[id] = Math.sqrt(a.rms[id])
        a.vrms[id] = Math.sqrt(a.vrms[id])
      }
      const prev = t.stats
      t.stats = a
      if (
        count >= 128 &&
        ids.every((id) =>
          (['average', 'rms', 'vrms'] as const).every(
            (k) =>
              !(
                Math.abs(a[k][id] - prev[k][id]) >
                1e-11 + Math.abs(a[k][id]) * 4e-4
              ),
          ),
        )
      )
        return t
    }
    t.diagnostic = 'Waveform sampling limit reached · RMS is approximate'
    return t
  }
  const dc = run(l, () => 0)
  for (const id of ids) t.dc[id] = sample(dc, id)
  for (const hz of frequencies) {
    const axis: Axis = { hz, x: {}, y: {} }
    // Responses at phase 0 and a quarter-period later give the cosine and sine
    // coefficients. Null independent DC sources in these two solves to
    // avoid subtracting near-equal large values for tiny AC ripple.
    for (const [j, values] of [axis.x, axis.y].entries()) {
      const n = run(
        l,
        (p) => (p.hz === hz ? voltage(p, (j * 0.25) / hz) : 0),
        true,
      )
      if (n.errors.length) t.diagnostic = n.errors[0]
      for (const id of ids) {
        values[id] = sample(n, id)
      }
    }
    t.axes.push(axis)
  }
  const s = t.stats,
    sliders = new Set(
      l.parts.filter((p) => p.kind === 'slider').map((p) => p.id),
    )
  for (const id of ids) {
    const b = t.dc[id]
    let vv = square(b.v),
      ii = square(b.i),
      p = b.p
    for (const a of t.axes) {
      const x = a.x[id],
        y = a.y[id]
      vv += (square(x.v) + square(y.v)) / 2
      ii += (square(x.i) + square(y.i)) / 2
      // The slider has two track sections. Its measured input current alone
      // does not account for the wiper, so use section dissipation there.
      if (sliders.has(id)) p += (x.p + y.p) / 2
      else if (x.i || y.i) p += (x.v * x.i + y.v * y.i) / 2
    }
    s.mean[id] = b.i
    s.vm[id] = b.v
    s.rms[id] = Math.sqrt(ii)
    s.vrms[id] = Math.sqrt(vv)
    s.average[id] = p
  }
  return t
}
export function atTime(t: Trace, id: string, seconds: number): Sample {
  const b = t.dc[id]
  if (!b) return { v: NaN, i: NaN, p: NaN }
  let { v, i } = b
  for (const a of t.axes) {
    const angle = rad * a.hz * seconds,
      c = Math.cos(angle),
      s = Math.sin(angle)
    v += a.x[id].v * c + a.y[id].v * s
    i += a.x[id].i * c + a.y[id].i * s
  }
  return { v, i, p: i === 0 ? 0 : v * i }
}
export function readings(l: Lab, n: Instant, t?: Trace) {
  const s = t?.stats || metrics()
  if (!t) {
    for (const id in n.power) {
      const i = n.amps[id] ?? 0,
        v = n.drop[id]
      s.average[id] = n.power[id]
      s.mean[id] = i
      s.rms[id] = Math.abs(i)
      s.vrms[id] = Math.abs(v)
      s.vm[id] = v
    }
  }
  for (const p of l.parts)
    if (
      (p.mode === 'A' || p.mode === 'V') &&
      p.metric !== 'instant' &&
      Number.isFinite(n.read[p.id])
    ) {
      const a = p.mode === 'A',
        r = (a ? s.rms : s.vrms)[p.id],
        m = (a ? s.mean : s.vm)[p.id]
      if (p.metric === 'ac' && t && !t.nonlinear) {
        const key = a ? 'i' : 'v'
        n.read[p.id] = Math.sqrt(
          t.axes.reduce(
            (sum, axis) =>
              sum + square(axis.x[p.id][key]) + square(axis.y[p.id][key]),
            0,
          ) / 2,
        )
      } else
        n.read[p.id] =
          p.metric === 'mean'
            ? m
            : p.metric === 'ac'
              ? Math.sqrt(Math.max(0, (r - m) * (r + m)))
              : r
    }
  if (t?.diagnostic) n.warnings.unshift(t.diagnostic)
  return { ...n, ...s, trace: t }
}
// Mean electrical power over the actual subinterval including fractional cycles.
// Exact integral of the DC, fundamental and second harmonic terms.
export function interval(t: Trace, start: number, dt: number, n: Instant) {
  const a = t.axes[0],
    mid = start + 0.5 * dt,
    theta = rad * a.hz * mid,
    half = (rad * a.hz * dt) / 2,
    sinc = (x: number) => (x ? Math.sin(x) / x : 1),
    c = Math.cos(theta) * sinc(half),
    s = Math.sin(theta) * sinc(half),
    cc = (Math.cos(theta * 2) * sinc(2 * half)) / 2,
    ss = (Math.sin(theta * 2) * sinc(2 * half)) / 2
  const power: Channel = {},
    amps: Channel = {},
    drop: Channel = {}
  for (const id in t.dc) {
    const b = t.dc[id],
      x = a.x[id],
      y = a.y[id]
    power[id] =
      t.stats.average[id] +
      (b.v * x.i + b.i * x.v) * c +
      (b.i * y.v + b.v * y.i) * s +
      (x.v * x.i - y.v * y.i) * cc +
      (x.v * y.i + y.v * x.i) * ss
    const ii =
      t.stats.rms[id] ** 2 +
      2 * b.i * (x.i * c + y.i * s) +
      (x.i * x.i - y.i * y.i) * cc +
      2 * x.i * y.i * ss
    amps[id] =
      Math.sign(b.i + x.i * c + y.i * s || 1) * Math.sqrt(Math.max(0, ii))
    drop[id] = b.v + x.v * c + y.v * s
  }
  return { ...n, power, amps, drop }
}
