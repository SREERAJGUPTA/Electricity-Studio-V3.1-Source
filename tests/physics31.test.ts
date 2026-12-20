import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  part,
  solve,
  scope,
  resistance,
  thermalStep,
  lead,
  wireR,
  display,
  type Lab,
} from '../src/model'
import { parse, preset } from '../src/lessons'
import { network } from '../src/network'
const close = (x: number, y: number, d = Math.abs(y) * 0.0001 || 1e-11) =>
  assert.ok(Math.abs(x - y) <= d, x + ' ≠ ' + y + ' within ' + d)
const round = (l: Lab) => parse(JSON.stringify(l))
function bench(ac = true) {
  const l = preset(-1),
    s = part('supply', 's'),
    r = part('resistor', 'r'),
    v = part('voltmeter', 'v'),
    a = part('ammeter', 'a')
  l.parts = [s, r, v, a]
  Object.assign(s, { value: 12, ac, advanced: true })
  a.tips = ['s.A', 'r.A']
  v.tips = ['r.A', 'r.B']
  a.metric = v.metric = 'rms'
  const link = (a: string, b: string) => {
    const w = { a, b, id: 'w' + l.wires.length, bends: [] }
    l.wires.push(w)
    return w
  }
  link('r.B', 's.B')
  return { l, s, r, v, a, link }
}
test('50 Hz sine, meter modes, phase continuity, power and elapsed energy', () => {
  const { l, s, r, v, a } = bench()
  const n = solve(l)
  close(n.read.a, 2)
  close(n.read.v, 12)
  close(n.average.r, 24)
  close(n.average.s, -24)
  close(scope(l, n, 'r', 0.005).v, Math.SQRT2 * 12)
  close(scope(l, n, 'r', 0.005).v - scope(l, n, 'r', 0.015).v, Math.SQRT2 * 24)
  for (let k = 0; k < 400; k++) {
    const t = k * 0.00005,
      u = scope(l, n, 'r', t)
    close(u.v, scope(l, n, 'r', t + 0.02).v, 1e-10)
    close(u.i, -scope(l, n, 'r', t + 0.01).i, 1e-10)
    close(u.p, scope(l, n, 'r', t + 0.01).p, 1e-10)
    assert.ok(u.p >= 0)
  }
  v.metric = 'instant'
  a.metric = 'mean'
  const m = thermalStep(l, n, 0.005)
  close(m.read.v, 12 * Math.SQRT2)
  close(m.read.a, 0)
  close(r.energy, 0.12)
  close(s.phase, 90)
  s.hz = 1000
  close(solve(l).read.v, m.read.v)
  const q = thermalStep(l, solve(l), 0.0005)
  close(q.read.v, -m.read.v)
  a.metric = 'ac'
  close(solve(round(l)).read.a, 2)
})
test('DC + AC series superposition, true RMS versus AC-only and signed DC', () => {
  const { l, v, a, link } = bench()
  l.wires = []
  const bias = part('cell', 'b')
  bias.value = 5
  l.parts.push(bias)
  link('r.B', 'b.B')
  link('b.A', 's.B')
  const n = solve(l)
  close(n.read.v, 13)
  close(n.read.a, 13 / 6)
  close(n.average.r, 169 / 6)
  v.metric = 'ac'
  a.metric = 'mean'
  const m = solve(l)
  close(m.read.v, 12)
  close(m.read.a, 5 / 6)
  bias.rev = true
  close(solve(l).read.a, -5 / 6)
})
test('Cycle integral versus independently sampled power across display rates', () => {
  for (const hz of [0.1, 50, 1000])
    for (const rate of [30, 60, 120]) {
      const { l, r, s } = bench()
      s.hz = hz
      s.phase = 37
      const duration = 0.1
      let n = solve(l),
        reference = 0
      for (let k = 0; k < Math.round(duration * rate); k++)
        n = thermalStep(l, n, 1 / rate)
      for (let k = 0; k < 24000; k++) {
        const v =
          12 *
          Math.SQRT2 *
          Math.sin(
            (2 * Math.PI * hz * duration * (k + 0.5)) / 24000 +
              (37 * Math.PI) / 180,
          )
        reference += (duration * v * v) / 6 / 24000
      }
      close(r.energy, reference)
      close(s.delivered, reference)
    }
})
test('Numerical source boundaries, signed current, pA and virtual meter OL', () => {
  const { s, l, r, a } = bench(false)
  a.metric = 'instant'
  s.value = 1
  r.value = 1e9
  close(solve(l).read.a, 1e-9)
  s.value = 0.001
  const n = solve(l)
  close(n.read.a, 1e-12)
  assert.match(display(a, n).raw, /pA/)
  s.value = 1
  r.value = 0.01
  close(solve(l).read.a, 100)
  assert.equal(display(a, solve(l)).raw, 'OL')
  a.extended = true
  assert.notEqual(display(a, solve(l)).raw, 'OL')
  s.value = 1000
  s.rev = true
  close(solve(round(l)).read.a, -100000)
  thermalStep(l, solve(l), 0.4)
  assert.equal(a.trip, false)
  s.value = 1000.1
  assert.throws(() => round(l))
  s.value = 1000
  s.hz = 0.099
  assert.throws(() => round(l))
  s.hz = 1000.1
  assert.throws(() => round(l))
  s.hz = 50
  s.advanced = false
  assert.throws(() => round(l))
})
test('Physical and ideal leads, coupled resistance, cooling and geometry independence', () => {
  const { l, s, r } = bench(false)
  s.value = 13
  const w = l.wires[0]
  w.physical = { ...lead(), metres: 0.5, rho: 1e-6, area: 1, alpha: 0 }
  close(wireR(w), 0.5)
  s.x += 1400
  close(wireR(w), 0.5)
  let n = solve(l)
  close(n.amps.w0, 2)
  close(n.power.w0, 2)
  thermalStep(l, n, 10)
  close(w.physical.energy, 20)
  close(r.energy, 240)
  w.physical.alpha = 0.004
  r.alpha = 0.004
  assert.ok(wireR(w) > 0.5 && resistance(r) > 6)
  n = thermalStep(l, solve(l), 0.02)
  assert.ok(n.amps.w0 < 2)
  const { temp, energy } = w.physical
  s.value = 0
  thermalStep(l, solve(l), 1)
  assert.ok(w.physical.temp < temp)
  close(w.physical.energy, energy)
  assert.deepEqual(round(l).wires, l.wires)
  w.physical.area = 0
  assert.throws(() => round(l))
  delete w.physical
  close(solve(l).power.w0, 0)
})
function fuseLoop() {
  const { l, s, r, link } = bench(false),
    f = part('fuse', 'f'),
    other = part('resistor', 'other')
  l.parts.push(f, other)
  Object.assign(f, { melt: true, linkR: 0.05, C: 0.001, cooling: 0, i2t: 16 })
  r.value = 2.95
  l.wires = []
  link('r.B', 'f.A')
  link('f.B', 's.B')
  link('s.A', 'other.A')
  link('s.B', 'other.B')
  return { l, s, f, r }
}
test('Thermal fuse opens inside step, instant recomputation isolates only its branch', () => {
  const { l, f, r } = fuseLoop()
  close(solve(l).amps.f, 4)
  const n = thermalStep(l, solve(l), 1.25)
  assert.ok(f.trip && round(l).parts[4].trip)
  close(f.when, 1)
  close(f.lastI, 4)
  close(r.energy, 4 ** 2 * 2.95)
  close(n.amps.r, 0)
  close(n.amps.other, 2)
  close(n.amps.s, -2)
  assert.match(f.reason, /thermal/)
})
test('Short pulse, cooled restart and indefinitely sustainable rated current', () => {
  const { l, s, f } = fuseLoop()
  f.cooling = 0.0004
  thermalStep(l, solve(l), 0.25)
  assert.ok(!f.trip && f.dose > 3)
  s.value = 0
  thermalStep(l, solve(l), 40)
  assert.ok(f.dose < 0.001 && !f.trip)
  s.value = 6
  thermalStep(l, solve(l), 10000)
  assert.ok(f.dose < 16 && !f.trip)
  s.value = 12
  thermalStep(l, solve(l), 1.5)
  assert.ok(f.trip)
})
test('Conflicting ideal voltage sources, ambiguous ideal wires and finite recovery', () => {
  const e = { a: 'A', b: 'B', id: 'e', r: 0 },
    f = { ...e, id: 'f' }
  const n = network(['A', 'B'], [e, f])
  assert.equal(n.uncertain.size, 2)
  assert.ok(Number.isNaN(n.amps.e))
  assert.ok(
    network(
      ['A', 'B'],
      [
        { ...e, e: 6 },
        { ...f, e: 5 },
      ],
    ).errors.length,
  )
  const m = network(
    ['A', 'B'],
    [
      { ...e, e: 6 },
      { ...f, r: 3 },
    ],
  )
  close(m.amps.f, 2)
  close(m.amps.e, -2)
})
test('Nonlinear AC diode load changes conduction state and blocks the negative half-cycle', () => {
  const { l, r } = bench()
  r.kind = 'led'
  r.value = 100
  const n = solve(l)
  close(scope(l, n, 'r', 0.005).i, (12 * Math.SQRT2 - 2) / 100)
  close(scope(l, n, 'r', 0.015).i, 0)
  let sum = 0
  for (let j = 0; j < 24000; j++)
    sum +=
      (Math.max(0, 12 * Math.SQRT2 * Math.sin((2 * Math.PI * j) / 24000) - 2) /
        100) **
      2
  close(n.rms.r, Math.sqrt(sum / 24000), 1e-5)
})
test('Series lead with high-impedance load retains the same through current across extreme ratios', () => {
  const { l, s, r } = bench(false)
  r.value = 1e9
  s.value = 1
  const w = l.wires[0]
  w.physical = { ...lead(), metres: 0.01, rho: 1.72e-8, area: 100, alpha: 0 }
  const n = solve(l)
  close(n.amps.w0, 1e-9, 1e-12)
  close(n.read.a, 1e-9, 1e-12)
  close(n.power.w0, wireR(w) * 1e-18, wireR(w) * 1e-21)
})
test('AC zero-cooling fuse locates a fractional-cycle event and preserves the other branch', () => {
  const { l, f, s, r } = fuseLoop()
  s.hz = 50
  s.ac = true
  // Halfway through a quarter cycle, integral 16·(t − sin(2ωt)/2ω).
  const at = 0.0025
  f.i2t = 16 * (at - 1 / (200 * Math.PI))
  const n = thermalStep(l, solve(l), 0.02)
  assert.ok(f.trip)
  close(f.when, at, 1e-10)
  close(f.lastI, 4)
  close(n.rms.other, 2)
  close(r.energy, r.value * f.i2t)
})
test('Thermal response with an evolving resistor agrees with the no-cooling analytical solution', () => {
  const { l, r, s } = bench(false)
  r.alpha = 0.004
  r.C = 0.05
  r.cooling = 0
  s.value = 12
  const t = 2
  thermalStep(l, solve(l), t)
  const expected =
    (Math.sqrt(1 + (2 * r.alpha * s.value ** 2 * t) / (r.value * r.C)) - 1) /
    r.alpha
  close(r.temp - 25, expected, expected * 0.001)
})
test('Topology and factors change after finite resistors, source reversal, switching and conductance edits', () => {
  const { l, r, s } = bench(false)
  const w = l.wires[0]
  const n = solve(l)
  close(n.amps.r, 2)
  r.value = 3
  close(solve(l).amps.r, 4)
  s.rev = true
  close(solve(l).amps.r, -4)
  w.physical = { ...lead(), rho: 1e-6, metres: 1, area: 1 }
  close(solve(l).amps.r, -3)
  const before = solve(l)
  l.wires = []
  close(solve(l).amps.r, 0)
  close(before.amps.r, -3)
  close(n.amps.r, 2)
})
test('1 kHz dynamic heating and nonlinear power versus independent refined integrations', () => {
  const { l, s, r, a } = bench()
  s.hz = 1000
  r.kind = 'filament'
  r.value = 2
  a.extended = true
  let n = solve(l)
  for (let j = 0; j < 10; j++) n = thermalStep(l, n, 1 / 60)
  let temp = 25,
    energy = 0,
    ledEnergy = 0
  const count = 100000,
    dt = 1 / (6 * count)
  for (let j = 0; j < count; j++) {
    const v = 12 * Math.SQRT2 * Math.sin(2 * Math.PI * 1000 * (j + 0.5) * dt)
    const power = (t: number) => (v * v) / (2 * (1 + 0.0045 * (t - 25)))
    const dT = (t: number) => (power(t) - 0.003 * (t - 25)) / 0.0015
    const mid = temp + 0.5 * dT(temp) * dt
    energy += dt * power(mid)
    temp += dT(mid) * dt
    ledEnergy += dt * v * Math.max(0, (v - 2) / 10)
  }
  close(r.energy, energy, energy * 0.001)
  close(r.temp, temp, temp * 0.001)
  const d = bench()
  d.s.hz = 1000
  d.r.kind = 'led'
  d.r.value = 10
  d.a.extended = true
  let q = solve(d.l)
  for (let j = 0; j < 10; j++) q = thermalStep(d.l, q, 1 / 60)
  close(d.r.energy, ledEnergy, ledEnergy * 0.001)
})
test('AC-only meter retains a small ripple atop a much larger DC offset', () => {
  const { l, s, v, link } = bench()
  const bias = part('supply', 'bias')
  Object.assign(bias, { value: 1000, advanced: true })
  s.value = 1e-6
  l.parts.push(bias)
  l.wires = []
  link('r.B', 'bias.B')
  link('bias.A', 's.B')
  v.metric = 'ac'
  const n = solve(l)
  close(n.read.v, 1e-6)
  close(n.vm.v, 1000)
})
test('AC sources add coherently and follow polarity', () => {
  const { l, s, link } = bench()
  const q = { ...s, id: 'q', phase: 90 }
  l.parts.push(q)
  l.wires = []
  link('r.B', 'q.B')
  link('q.A', 's.B')
  close(solve(l).vrms.r, 12 * Math.SQRT2)
  q.phase = 0
  q.rev = true
  close(solve(l).vrms.r, 0)
  q.hz = 100
  close(solve(l).vrms.r, 12 * Math.SQRT2)
})
