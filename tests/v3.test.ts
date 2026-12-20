import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  part,
  solve,
  thermalStep,
  resistance,
  wireField,
  display,
  type Lab,
} from '../src/model'
import { parse, preset, lessons } from '../src/lessons'
import { bands, decode, shift, trial } from '../src/bands'
import { cost, seriesR } from '../src/damage'
import { fieldAt } from '../src/magnetism'
import { equivalent } from '../src/equivalent'
import { correct } from '../src/trials'
const near = (a: number, b: number, t = Math.abs(b) * 0.001 || 1e-10) =>
  assert.ok(Math.abs(a - b) <= t, a + ' versus ' + b)
const round = (l: Lab) => parse(JSON.stringify(l))
function run(l: Lab, t: number, hz = 60) {
  let n = solve(l),
    clock = 0
  for (let f = 0; f < t * hz; f++) {
    clock += 60 / hz
    while (clock >= 1) {
      clock--
      n = thermalStep(l, n, 1 / 60)
    }
  }
  return n
}
test('legacy fixtures migrate without changes in saved data', () => {
  for (const f of fs
    .readdirSync('samples')
    .filter((x) => x.endsWith('.json'))) {
    const raw = fs.readFileSync('samples/' + f, 'utf8'),
      l = parse(raw)
    for (const [j, p] of JSON.parse(raw).parts.entries())
      for (const key of Object.keys(p))
        assert.deepEqual((l.parts[j] as any)[key], p[key])
    assert.deepEqual(round(l), l)
  }
  for (let i = 0; i < 4; i++) {
    const l = preset(13)
    l.version = 1
    l.parts[2].sample = i
    assert.equal(resistance(round(l).parts[2]), [0.02, 30, Infinity, 12][i])
  }
})
test('all V3 variants, alternative answers and invalid edits', () => {
  const valid = [
    '209.1',
    '0.333',
    'wire',
    '12.01',
    'wet wood',
    '300.5',
    '10.01',
    '2.001',
    '.3841',
  ]
  for (let i = 9; i < lessons.length; i++)
    for (let j = 0; j < lessons[i][4].length; j++) {
      const l = preset(i, j, 2)
      assert.deepEqual(round(l), l)
      assert.equal(solve(l).errors.length, 0)
      assert.ok(!correct(l, 'xyz'))
      assert.ok(correct(l, valid[i - 9]))
      assert.deepEqual(round(l), l)
      l.parts[0].x++
      run(l, 0.2)
      assert.deepEqual(round(l), l)
    }
  const l = preset(9)
  l.parts[0].tolerance = -1
  assert.throws(() => round(l))
})
test('decimal band codes, tolerance and seeded persistence', () => {
  for (const [v, d, t, code] of [
    [220, 4, 5, [2, 2, 1, 10]],
    [470, 4, 5, [4, 7, 1, 10]],
    [4700, 4, 5, [4, 7, 2, 10]],
    [237, 5, 1, [2, 3, 7, 0, 1]],
    [0.47, 4, 5, [4, 7, 11, 10]],
    [1e9, 4, 5, [1, 0, 8, 10]],
  ] as const) {
    const b = bands(v, d, t)
    assert.deepEqual(b.code, code)
    assert.equal(decode(b.code), v)
  }
  assert.deepEqual(bands(237, 4, 5).code, [])
  assert.equal(bands(237, 4, 5).nearest, 240)
  const l = preset(9)
  const r = l.parts[0]
  assert.equal(trial(r, l.seed), r.actual)
  assert.ok(r.actual >= 209 && r.actual <= 231)
  near(solve(round(l)).read.m, r.actual)
  r.actual = 0
  r.value = 237
  near(solve(l).read.m, 237)
})
test('mixed decade and meter loading', () => {
  const l = preset(10)
  const a = l.parts[1],
    b = l.parts[4]
  a.kind = b.kind = 'resistor'
  a.plate = b.plate = false
  for (const x of [0.01, 1e9]) {
    a.value = x
    b.value = 1e9 + 0.01 - x
    const n = solve(l)
    near(n.amps.load, 6 / (1e9 + 0.01))
    near(n.amps.second, 6 / (1e9 + 0.01))
  }
  const m = l.parts[3]
  m.tips = ['load.A', 'load.B']
  l.real = true
  const req = 1 / (1 / a.value + 1 / 1e7)
  near(solve(l).read.m, (6 * req) / (b.value + req))
})
test('0.01 Ω to 1 GΩ through meter, unit shifts and current solver', () => {
  for (const v of [0.01, 0.01001, 0.1, 1, 237, 4700, 1e6, 1e8, 1e9]) {
    for (let u = 0; u <= 3; u++) near(shift(shift(v, -3 * u), 3 * u), v)
    const l = preset(9),
      r = l.parts[0],
      m = l.parts[1]
    r.value = v
    r.actual = 0
    const n = solve(round(l))
    near(n.read.m, v)
    assert.notEqual(display(m, n).text, 'OL')
    const q = preset(9, 1)
    q.parts[1].value = v
    near(solve(round(q)).read.m, 6 / v)
  }
  const q = preset(9, 1)
  q.parts[1].value = 1e9
  assert.match(display(q.parts[3], solve(q)).text, /nA/)
})
test('nameplate series and parallel, hot rating stable from cold', () => {
  const l = preset(10),
    a = solve(l),
    b = solve(preset(10, 1))
  near(a.amps.load, 1 / 3)
  near(a.power.load, 4 / 3)
  near(a.power.second, 2 / 3)
  near(b.amps.load, 0.5)
  near(b.amps.second, 1)
  const f = preset(0, 1),
    p = f.parts[1]
  p.kind = 'filament'
  p.failures = p.plate = true
  near(run(f, 8).power.load, 1.5)
  assert.ok(!p.failed)
})
test('8/9 second failure and isolation at 30, 60 and 120 Hz', () => {
  for (const hz of [30, 60, 120]) {
    const l = preset(10, 2),
      p = l.parts[1]
    near(solve(l).power.load, 6)
    near(solve(l).amps.load, 1)
    const n = run(l, 1, hz)
    near(p.when, 8 / 9)
    assert.ok(round(l).parts[1].failed)
    near(n.amps.second, 1)
    near(-n.amps.s, 1)
    const s = preset(10)
    s.parts[1].failed = true
    near(solve(s).amps.second, 0)
    const h = preset(12)
    run(h, 10, hz)
    near(h.parts[1].temp, 27.72)
    near(h.parts[1].energy, 60)
  }
})
test('thermal modes, geometry and sealed clips', () => {
  for (const j of [0, 1]) {
    const l = preset(12, j)
    near(solve(l).power.load, 6)
    l.parts[1].value = 12
    near(solve(l).power.load, j ? 12 : 3)
  }
  const l = preset(12)
  l.parts[1].cooling = 0
  run(l, 10)
  near(l.parts[1].temp, 28)
  near(resistance(preset(12, 2).parts[1]), 5)
  const m = preset(13)
  m.parts[4].kind = 'switch'
  m.parts[4].on = true
  for (const [material, i] of [
    ['graphite', 3 / 130],
    ['damp', 3 / 100100],
    ['empty', 0],
  ] as const) {
    m.parts[2].material = material
    near(solve(m).read.m, i)
  }
})
test('magnet, background and signed wire superpose', () => {
  near(wireField(1, 2), 10)
  near(wireField(1, 4), 5)
  const l = preset(15)
  l.earth = true
  const pos = { x: 424, y: 113 },
    a = fieldAt(l, solve(l), pos)
  l.parts[0].rev = true
  const b = fieldAt(l, solve(l), pos)
  near(b.y - a.y, 20)
  l.parts[2].on = false
  const c = fieldAt(l, solve(l), pos)
  near(c.y, (a.y + b.y) / 2)
  l.parts[3].rev = true
  assert.notEqual(fieldAt(round(l), solve(l), pos).x, c.x)
})
test('motor, bell and contact persistence', () => {
  const l = preset(16, 1)
  near(solve(l).amps.load, 2)
  l.parts[1].stalled = false
  l.parts[1].omega = 90
  near(solve(l).amps.load, 0.5)
  const b = preset(16)
  run(b, 0.1)
  assert.ok(!round(b).parts[1].contact)
  const s = b.parts[1].strikes
  b.parts[1].held = true
  run(b, 1)
  assert.equal(b.parts[1].strikes, s)
})
test('piecewise LED, trip, fault and repair', () => {
  const l = preset(14)
  near(solve(l).amps.load, 0.01)
  l.parts[4].value = 10
  l.parts[1].value = seriesR(5, 2, 10, 10)
  near(l.parts[1].value, 290)
  near(solve(l).amps.load, 0.01)
  l.parts[4].rev = true
  near(solve(l).amps.load, 0)
  const b = preset(14, 2)
  assert.ok(!round(b).parts[2].trip)
  run(b, 2)
  assert.ok(round(b).parts[2].trip)
  near(solve(b).amps.load, 0)
  const f = preset(10, 1)
  f.parts.find((p) => p.id === 'second')!.kind = 'breaker'
  const q = f.parts.find((p) => p.id === 'second')!
  q.trip = true
  near(solve(f).amps.load, 0.5)
})
test('equivalent resistance, energy, cost, capacity', () => {
  const l = preset(-1)
  l.parts = [
    part('resistor', 'a'),
    part('resistor', 'b'),
    part('resistor', 'c'),
  ]
  l.parts[1].value = 3
  l.parts[2].value = 4
  l.wires = [
    ['a.A', 'b.A'],
    ['a.B', 'b.B'],
    ['b.B', 'c.A'],
  ].map(([a, b], j) => ({ a, b, id: 'w' + j, bends: [] }))
  near(equivalent(l, 'a.A', 'a.B').result, 2)
  near(equivalent(l, 'a.A', 'c.B').result, 6)
  const h = preset(17)
  thermalStep(h, solve(h), 7200)
  near(h.parts[1].energy / 36e5, 0.048)
  near(cost(h.parts[1].energy, 8), 0.384)
  const b = preset(17, 1)
  thermalStep(b, solve(b), 3600)
  near(b.parts[0].used, 0.5)
})
