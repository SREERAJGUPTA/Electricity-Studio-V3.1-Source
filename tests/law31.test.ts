import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  lawBench,
  experiment,
  requestCurrent,
  wireOhms,
  datum,
  slope,
} from '../src/law'
import { solve } from '../src/model'
import { parse } from '../src/lessons'
test('Ohm bench uses measured currents, voltages, targets and intercepts', () => {
  const l = lawBench(),
    s = l.parts[0],
    r = l.parts[1]
  for (const [v, load, i] of [
    [3, 100, 0.03],
    [6, 100, 0.06],
    [6, 200, 0.03],
    [6, 300, 0.02],
  ]) {
    s.value = v
    r.value = load
    const n = solve(parse(JSON.stringify(l)))
    assert.ok(Math.abs(n.read.amps - i) < 1e-12)
    assert.ok(Math.abs(n.read.volts - v) < 1e-12)
  }
  assert.equal(requestCurrent(true, 0.025, 1, 200).voltage, 5)
  assert.equal(requestCurrent(false, 0.02, 6, 1).resistance, 300)
  assert.equal(requestCurrent(true, 0, 6, 100).voltage, 0)
  for (const [v, i] of [
    [0, 0],
    [6, 0],
    [0, 0.01],
    [6, -1],
    [6, 1e-12],
  ])
    assert.throws(() => requestCurrent(false, i, v, 100))
  assert.throws(() => requestCurrent(true, 20, 100, 100))
})
test('SI slopes, reciprocal and separate traces, excluding AC', () => {
  const l = lawBench(),
    p = l.parts[1],
    s = l.parts[0]
  const a = [1, 2, 3, 4, 5].map((v) => {
    s.value = v
    return datum(l, solve(l), 0)!
  })
  assert.deepEqual(
    a.map((o) => Math.round(o.i * 1000)),
    [10, 20, 30, 40, 50],
  )
  assert.ok(Math.abs(slope(a, 0) - 100) < 1e-9)
  assert.ok(Math.abs(slope(a, 1) - 0.01) < 1e-10)
  s.value = 6
  const b = [100, 200, 300, 400, 500].map((r) => {
    p.value = r
    return datum(l, solve(l), 3)!
  })
  assert.ok(Math.abs(slope(b, 3) - 6) < 1e-10)
  assert.notEqual(b[0].group, a[0].group)
  p.alpha = 0.001
  assert.notEqual(b[0].group, datum(l, solve(l), 3)!.group)
  s.ac = s.advanced = true
  assert.equal(datum(l, solve(l), 1), undefined)
})
test('uniform conductor length and diameter scaling', () => {
  const trial = experiment(),
    r = wireOhms(trial)
  trial.geometry.metres *= 2
  assert.equal(wireOhms(trial), 2 * r)
  trial.geometry.metres /= 2
  trial.geometry.diameter *= 2
  assert.equal(wireOhms(trial), r / 4)
})
