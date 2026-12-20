import { lessons, preset, parse } from '../src/lessons'
import fs from 'node:fs'
fs.mkdirSync('samples/v3', { recursive: true })
for (let i = 9; i < lessons.length; i++)
  for (const [v, name] of lessons[i][4].entries()) {
    const l = preset(i, v, 241)
    fs.writeFileSync(
      'samples/v3/' + (i + 1) + '-' + (v + 1) + '.json',
      JSON.stringify(parse(JSON.stringify(l)), null, 2),
    )
  }
