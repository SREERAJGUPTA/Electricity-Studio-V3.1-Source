import { writeFileSync, mkdirSync } from 'node:fs'
import { preset, parse } from '../src/lessons'
import { lawBench } from '../src/law'
import { part, lead, solve, type Lab } from '../src/model'
import assert from 'node:assert/strict'
mkdirSync('samples/v31', { recursive: true })
function save(l: Lab, name: string) {
  l.seed = 314
  const validated = parse(JSON.stringify(l))
  assert.deepEqual(solve(validated).errors, [])
  writeFileSync(
    'samples/v31/' + name + '.json',
    JSON.stringify(validated, null, 2),
  )
}
save(lawBench(), 'ohm')
const a = lawBench()
delete a.law
Object.assign(a.parts[0], { advanced: true, ac: true, hz: 50, value: 12 })
Object.assign(a.parts[1], { value: 6 })
for (const p of a.parts.filter((p) => p.tips.some(Boolean))) p.metric = 'rms'
save(a, 'sine-12V')
a.parts[0].ac = false
a.parts[0].value = 1
a.parts[1].value = 1e9
a.parts[1].unit = 3
save(a, 'one-nanoamp')
const b = preset(-1)
b.parts = [
  Object.assign(part('supply', 'v', 168, 207), { value: 6, angle: 90 }),
  Object.assign(part('resistor', 'r', 738, 113), { value: 1.45, bands: 5 }),
  Object.assign(part('fuse', 'f', 420, 113), {
    melt: true,
    i2t: 16,
    C: 0.001,
    cooling: 0,
    linkR: 0.05,
  }),
  part('resistor', 'b', 600, 335),
]
for (const [a, c] of [
  ['v.A', 'f.A'],
  ['f.B', 'r.A'],
  ['r.B', 'v.B'],
  ['v.A', 'b.A'],
  ['b.B', 'v.B'],
])
  b.wires.push({ id: 'w' + b.wires.length, a, b: c, bends: [] })
b.wires[2].bends = [
  { x: 900, y: 113 },
  { x: 900, y: 255 },
  { x: 168, y: 255 },
]
b.wires[3].bends = [
  { x: 285, y: 128 },
  { x: 285, y: 335 },
]
b.wires[4].bends = [
  { x: 840, y: 335 },
  { x: 840, y: 412 },
  { x: 168, y: 412 },
]
save(b, 'melting-link')
const t = lawBench()
delete t.law
t.parts[0].value = 6
t.parts[1].value = 2.5
t.wires[1].physical = {
  ...lead(),
  rho: 1e-6,
  area: 2,
  metres: 1,
  alpha: 0,
  thermalMap: true,
  C: 2,
  cooling: 0.08,
}
assert.equal(solve(t).power.outlet, 2)
save(t, 'physical-lead')
