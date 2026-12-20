import { chromium } from 'playwright'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { resolve, extname } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const root = '/Electricity-V2-Prompt-Build-1/'
let folder = process.env.PAGES || 'dist'
const server = createServer((req, res) => {
  const path = req.url!.split('?')[0],
    file = resolve(folder, path.slice(root.length) || 'index.html')
  if (
    !path.startsWith(root) ||
    !file.startsWith(
      resolve(folder) +
        '/'.replace('/', process.platform === 'win32' ? '\\' : '/'),
    ) ||
    !fs.existsSync(file)
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    (
      {
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp',
        '.woff2': 'font/woff2',
      } as any
    )[extname(file)] || 'text/plain',
  )
  res.setHeader('Cache-Control', 'no-cache')
  fs.createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', () => r(true)))
const url = 'http://127.0.0.1:' + (server.address() as any).port + root
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
page.setDefaultTimeout(4000)
const errors: string[] = [],
  frames: Buffer[] = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
const click = (a: string) =>
  page
    .locator('[data-action="' + a + '"]')
    .last()
    .click()
const shot = async (name: string) => {
  await page.waitForTimeout(220)
  const f = await page.screenshot({ path: 'docs/v31/' + name + '.png' })
  frames.push(f)
}
const state = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('studio1')!))
const select = async (id: string) => {
  const el = page.locator('[data-part="' + id + '"]')
  await el.focus()
  await el.press('Enter')
}
import { preset as bench } from '../src/lessons'
import { part } from '../src/model'
const l = bench(-1)
l.parts = [part('supply', 'src', 200, 200), part('resistor', 'load', 620, 200)]
l.parts[0].angle = 90
l.wires = [
  { id: 'plus', a: 'src.A', b: 'load.A', bends: [{ x: 541, y: 121 }] },
  { id: 'minus', a: 'src.B', b: 'load.B', bends: [{ x: 699, y: 279 }] },
]
const saved = async () => {
  const o = await state()
  return o.parts[0]
}
const fill = async (key: string, x: number, s = '#panel') => {
  const e = page.locator(s + ' [data-lab=' + key + '][type=number]')
  await e.fill(String(x))
  await e.press('Enter')
  await page.waitForTimeout(110)
}
const choose = async (key: string, x: number, s = '#panel') =>
  page.locator(s + ' [data-lab=' + key + ']').selectOption(String(x))
const law = (a: string) => click('law:' + a)
const q = (a: string) => click('lab:' + a)
try {
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await shot('opening')
  await page
    .locator('#file')
    .setInputFiles({
      name: 'circuit.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(l)),
    })
  await select('src')
  await q('dc')
  await fill('drive', -1000)
  assert.ok((await saved()).rev)
  assert.equal((await saved()).value, 1000)
  await q('ac')
  await click('reverse')
  await fill('drive', 12)
  await choose('mode', 1)
  await choose('unit', 0.001)
  await fill('drive', 12000 * Math.SQRT2)
  await choose('fUnit', 1000)
  await fill('hz', 0.05)
  assert.equal((await saved()).hz, 50)
  await choose('mode', 0)
  await choose('unit', 1)
  await shot('ac')
  await q('scope')
  assert.match(await page.locator('#trace31').innerText(), /24 W average/)
  await shot('scope')
  await q('pause')
  await page.locator('#modal [data-lab=scrub]').fill('90')
  await shot('phase')
  await q('slow')
  await click('close')
  await shot('slow')
  await q('class')
  await page.locator('[data-wire=plus]').press('Enter')
  await q('physical')
  await fill('metres', 2)
  await q('map')
  await shot('wire')
  console.log(
    'Advanced signed DC, AC, unit conversion, 50 Hz scope, phase, slow play and wire OK',
  )
  await click('lessons')
  await law('start')
  await shot('lab')
  const eq = () => page.locator('#lawEq').innerText()
  assert.match(await eq(), /0.030 A/)
  await law('twice')
  assert.match(await eq(), /0.060 A/)
  await law('double')
  assert.match(await eq(), /0.030 A/)
  await choose('lock', 1)
  await fill('aim', 25)
  assert.equal((await saved()).value, 5)
  await choose('lock', 2)
  await fill('aim', 50)
  assert.equal((await state()).parts[1].value, 100)
  await law('units')
  await law('graph')
  await law('sweep')
  await page.waitForTimeout(2600)
  await shot('graph')
  assert.equal(await page.locator('#table31 tbody tr').count(), 5)
  assert.match(await page.locator('#plot31').innerText(), /100 Ω/)
  await choose('axis', 1, '#modal')
  assert.match(await page.locator('#plot31').innerText(), /0.01 S/)
  const csv = page.waitForEvent('download')
  await law('csv')
  assert.equal((await csv).suggestedFilename(), 'Ohm-trials.csv')
  await choose('axis', 2, '#modal')
  await law('sweep')
  await page.waitForTimeout(2580)
  await shot('inverse')
  await choose('axis', 3, '#modal')
  await shot('conductance')
  await click('close')
  await law('wire')
  await law('long')
  assert.match(await page.locator('#strand').innerText(), /200 Ω/)
  await law('thick')
  assert.match(await page.locator('#strand').innerText(), /50 Ω/)
  await shot('strand')
  await law('apply')
  assert.equal(Math.round((await state()).parts[1].value), 50)
  await law('filament')
  await law('graph')
  await law('sweep')
  await page.waitForTimeout(2600)
  await shot('filament')
  await click('close')
  await law('return')
  assert.equal((await saved()).id, 'src')
  for (const [width, height] of [
    [1024, 768],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await click('lessons')
    await law('start')
    await shot('lab' + width)
    await law('graph')
    await shot('graph' + width)
    await click('close')
    await law('return')
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  const f = bench(-1)
  f.parts = [
    Object.assign(part('supply', 'v', 168, 207), { value: 6, angle: 90 }),
    Object.assign(part('resistor', 'r', 738, 113), { value: 1.45 }),
    Object.assign(part('fuse', 'f', 420, 113), {
      melt: true,
      i2t: 16,
      C: 0.001,
      cooling: 0,
      linkR: 0.05,
    }),
    part('resistor', 'b', 600, 335),
  ]
  for (const [a, b] of [
    ['v.A', 'f.A'],
    ['f.B', 'r.A'],
    ['r.B', 'v.B'],
    ['v.A', 'b.A'],
    ['b.B', 'v.B'],
  ])
    f.wires.push({ id: 'w' + f.wires.length, a, b, bends: [] })
  f.wires[2].bends = [
    { x: 900, y: 113 },
    { x: 900, y: 255 },
    { x: 168, y: 255 },
  ]
  f.wires[3].bends = [
    { x: 285, y: 128 },
    { x: 285, y: 335 },
  ]
  f.wires[4].bends = [
    { x: 840, y: 335 },
    { x: 840, y: 412 },
    { x: 168, y: 412 },
  ]
  await page
    .locator('#file')
    .setInputFiles({
      name: 'fuse.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(f)),
    })
  await page.waitForSelector('[data-link=f]', { state: 'attached' })
  await click('pause')
  assert.ok(
    Number(await page.locator('[data-link=f]').getAttribute('stroke-width')) >
      0,
  )
  await select('f')
  await page.locator('.lab31.fold summary').click()
  await click('pause')
  await page.waitForTimeout(290)
  await shot('heating')
  await page.waitForSelector('[data-part=f].fault')
  await page.locator('#heat31').scrollIntoViewIfNeeded()
  await shot('melted')
  assert.equal((await state()).parts[2].trip, true)
  assert.ok(Math.abs((await state()).parts[2].when - 1) < 1e-7)
  await page.reload()
  await page.waitForSelector('[data-part=f].fault')
  await select('f')
  await click('replace')
  assert.equal((await state()).parts[2].trip, true)
  await select('v')
  await page.locator('input[type=number][data-key=value]').fill('1')
  await page.keyboard.press('Enter')
  await select('f')
  await click('replace')
  assert.equal((await state()).parts[2].trip, false)
  console.log(
    'Fuse reaches 16 A²s at 1 s, reload retains open state, overload blocks replacement and corrected supply permits it',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Ohm trial, 30/60/30, both inverse targets, slope, CSV, wire, filament, return and sizes OK',
  )
} catch (err) {
  await shot('failure')
  throw err
} finally {
  await browser.close()
  server.close()
}
