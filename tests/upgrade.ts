import { chromium } from 'playwright'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { resolve, extname } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const root = '/Electricity-V2-Prompt-Build-1/'
let folder = process.env.FROM_V3
  ? 'tmp/v30/dist'
  : fs.existsSync('tmp/baseline/dist')
    ? 'tmp/baseline/dist'
    : process.env.PAGES || 'dist'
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
  const f = await page.screenshot({ path: 'docs/v3-' + name + '.png' })
  frames.push(f)
}
const state = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('studio1')!))
const select = async (id: string) => {
  const el = page.locator('[data-part="' + id + '"]')
  await el.focus()
  await el.press('Enter')
}
const preset = async (i: number, v: number) => {
  await click('lessons')
  await click('preset:' + i + ':0')
  if (v) await click('preset:' + i + ':' + v)
  await click('x:reveal')
}
const input = async (k: string, v: string) => {
  const e = page.locator('[data-v3=' + k + ']')
  await e.fill(v)
  await e.press('Enter')
}
try {
  await page.addInitScript('window.__name=f=>f')
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  if (folder.startsWith('tmp/baseline') || process.env.FROM_V3) {
    await click('lessons')
    await click('preset:1:0')
    await click('guide')
    await click('preset:1:1')
    assert.equal((await state()).version, process.env.FROM_V3 ? 2 : 1)
    folder = process.env.PAGES || 'dist'
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.ready
      await r.update()
      await new Promise<void>((ok, fail) => {
        const t = setTimeout(() => fail('No controller change'), 12000)
        navigator.serviceWorker.oncontrollerchange = () => {
          clearTimeout(t)
          ok()
        }
        const tryActivate = () => {
          if (r.waiting) r.waiting.postMessage('activate')
          else setTimeout(tryActivate, 25)
        }
        tryActivate()
      })
    })
    await page.reload()
    await click('view:1')
    await click('view:0')
    assert.equal(await page.locator('[data-part=q]').count(), 1)
    await page.context().setOffline(true)
    await page.reload()
    await page.waitForSelector('[data-part=q]')
    await page.context().setOffline(false)
    console.log(
      'Cached ' +
        (process.env.FROM_V3 ? 'V3' : 'V2') +
        ' to V3.1 with saved two-lamp scene, then offline reload OK',
    )
  }
  if (process.env.CACHE_ONLY) {
    await browser.close()
    server.close()
    process.exit(0)
  }
  await preset(9, 1)
  await click('pause')
  await select('load')
  const before = await state()
  await shot('220')
  const slider = page.locator('[data-v3=log]')
  await slider.focus()
  await slider.evaluate((s: any) => {
    s.value = Math.log10(470)
    s.dispatchEvent(new Event('input', { bubbles: true }))
  })
  assert.match((await page.locator('[data-digit=m]').textContent())!, /12.77/)
  await slider.evaluate((s) =>
    s.dispatchEvent(new Event('change', { bubbles: true })),
  )
  assert.equal((await state()).parts[1].value, 470)
  await shot('470')
  await slider.press('ArrowRight')
  assert.ok((await state()).parts[1].value > 470)
  await page.keyboard.press('ArrowLeft')
  assert.equal((await state()).parts[1].value, 470)
  console.log('Keyboard slider leaves and returns to a preferred value OK')
  await click('x:read')
  await shot('reader')
  assert.match(await page.locator('#modal').innerText(), /47 × 10/)
  await click('x:colour:2')
  assert.equal((await state()).parts[1].value, 270)
  await click('close')
  await click('undo')
  assert.equal((await state()).parts[1].value, 470)
  await input('ohms', '237')
  assert.equal((await state()).parts[1].value, 237)
  await click('x:read')
  await click('x:five')
  await click('close')
  assert.deepEqual((await state()).wires, before.wires)
  await page.locator('[data-part=load]').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal((await state()).parts[1].x, before.parts[1].x + 10)
  await page.locator('[data-v3=unit]').selectOption('3')
  await input('ohms', '1')
  assert.equal((await state()).parts[1].value, 1e9)
  await page.locator('[data-v3=unit]').selectOption('0')
  await input('ohms', '0.01')
  assert.equal((await state()).parts[1].value, 0.01)
  console.log(
    'Scrub, live A, colour change, exact 237, keyboard movement, units and extreme inputs OK',
  )
  await preset(10, 2)
  await shot('overload')
  await page.waitForTimeout(950)
  await shot('burnout')
  await select('load')
  await click('x:repair')
  assert.ok(!(await state()).parts[1].failed)
  await preset(13, 0)
  await select('gate')
  await click('x:material:damp')
  assert.equal((await state()).parts[2].material, 'damp')
  await shot('materials')
  await preset(15, 0)
  await shot('field')
  await select('s')
  await click('reverse')
  await click('panel')
  await shot('reversed')
  await select('mag')
  await click('x:filings')
  await shot('filings')
  await preset(16, 0)
  await select('load')
  await click('x:inside')
  await shot('bell')
  await click('close')
  await preset(16, 2)
  await shot('motor')
  await preset(17, 0)
  await select('load')
  await shot('energy')
  console.log(
    'Burnout and replacement, material swap, combined field, bell, motor and energy OK',
  )
  await sharp(frames, { join: { animated: true } })
    .webp({ quality: 75, delay: 1100, loop: 0 })
    .toFile('docs/v3-demo.webp')
  for (const width of [1024, 390]) {
    const mobile = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 768 },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    mobile.setDefaultTimeout(3500)
    mobile.on('pageerror', (e) => errors.push(e.message))
    await mobile.goto(url)
    const tap = async (a: string) =>
      mobile
        .locator('[data-action="' + a + '"]')
        .last()
        .tap()
    await tap('lessons')
    await tap('preset:9:0')
    await tap('preset:9:1')
    await tap('x:reveal')
    await mobile.locator('[data-part=load] image').tap()
    await mobile.locator('[data-v3=preferred]').selectOption('12')
    await tap('x:read')
    await mobile.screenshot({ path: 'docs/v3-touch' + width + '.png' })
    await tap('close')
    if (width === 390) await tap('panel')
    const pos = await mobile.locator('[data-part=load] image').boundingBox()
    const c = await mobile.context().newCDPSession(mobile)
    for (const [type, dx] of [
      ['touchStart', 0],
      ['touchMove', 30],
      ['touchEnd', 30],
    ] as const)
      await c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd'
            ? []
            : [
                {
                  x: pos!.x + pos!.width / 2 + dx,
                  y: pos!.y + pos!.height / 2,
                },
              ],
      })
    await mobile.waitForTimeout(200)
    const p = await mobile.evaluate(() =>
      JSON.parse(localStorage.getItem('studio1')!),
    )
    assert.ok(p.parts[1].x > 384)
    assert.equal(p.parts[1].value, 470)
    assert.equal(p.wires.length, 2)
    await mobile.close()
    console.log('Touch emulation with reduced motion', width, 'OK')
  }
  for (const f of fs.readdirSync('samples/v3')) {
    const data = fs.readFileSync('samples/v3/' + f)
    await page.setInputFiles('#file', {
      name: f,
      mimeType: 'application/json',
      buffer: data,
    })
    await click('x:reveal')
    await click('pause')
    const current = await state()
    assert.equal(current.lesson, JSON.parse(data.toString()).lesson)
    await click('files')
    const save = page.waitForEvent('download')
    await click('save')
    const saved = await save
    await click('close')
    await page.setInputFiles('#file', await saved.path()!)
    await page.waitForTimeout(50)
    assert.deepEqual((await state()).wires, current.wires)
    await click('view:1')
    await click('view:0')
    await click('reset')
  }
  console.log(
    'All exported V3 fixtures imported, revealed, saved, reopened, switched views and reset.',
  )
  assert.deepEqual(errors, [])
} catch (e) {
  await page.screenshot({ path: 'tmp/v3-failure.png' })
  throw e
} finally {
  await browser.close()
  server.close()
}
