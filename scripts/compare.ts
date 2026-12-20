import * as old from '../tmp/baseline/src/model'
import {
  preset as before,
  parse as original,
  lessons,
} from '../tmp/baseline/src/lessons'
import { solve } from '../src/model'
import { preset, parse } from '../src/lessons'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const rows: string[] = []
function compare(ref: old.Lab, name: string, native = false, variant = 0) {
  const a = old.solve(ref)
  const migrated = parse(JSON.stringify(ref))
  const b = solve(parse(JSON.stringify(migrated)))
  let count = 0
  function near(x: number, y: number) {
    assert.ok(
      (isNaN(x) && isNaN(y)) || Math.abs(x - y) < 1e-10,
      name + ' ' + x + ' ' + y,
    )
    count++
  }
  const pins = ref.parts.flatMap(old.ports)
  for (const x of pins) for (const y of pins) near(a.diff(x, y), b.diff(x, y))
  for (const [id, i] of Object.entries(a.amps)) near(i, b.amps[id])
  for (const [id, v] of Object.entries(a.read)) near(v, b.read[id])
  if (native) {
    const c = solve(preset(ref.lesson, variant, ref.seed))
    for (const x of pins) for (const y of pins) near(a.diff(x, y), c.diff(x, y))
    for (const [id, i] of Object.entries(a.amps)) near(i, c.amps[id])
  }
  rows.push(name + ' · ' + count + ' assertions passed')
}
for (const f of fs.readdirSync('samples').filter((f) => f.endsWith('.json')))
  compare(original(fs.readFileSync('samples/' + f, 'utf8')), f)
for (const [i, l] of lessons.entries())
  for (let v = 0; v < l[4].length; v++)
    for (const seed of i === 8 ? [0, 1, 2] : [0])
      compare(before(i, v, seed), l[0] + ' ' + l[4][v] + ' ' + seed, true, v)
console.log(rows.length + ' V2 comparisons passed')
fs.writeFileSync('docs/compatibility.txt', rows.join('\n'))
