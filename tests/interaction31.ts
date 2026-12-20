import { chromium } from 'playwright'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { resolve, extname } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const root = '/Electricity-V2-Prompt-Build-1/'
const folder = process.env.PAGES || 'dist'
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
import type { Page } from 'playwright'
import { part, solve, type Lab, type Point } from '../src/model'
import { preset } from '../src/lessons'
import sharp from 'sharp'
const dir = 'docs/v31/interaction/'
fs.mkdirSync(dir, { recursive: true })
const result: any = {
  version: browser.version(),
  checks: {},
  exceptions: [],
  dimensions: [],
  flow: [],
}
const desktop = { width: 1366, height: 768 }
const parallel = (n = 5) => {
  const l = preset(-1, 0, 7)
  l.parts = [
    Object.assign(part('battery', 's', 180, 195), { value: 6, angle: 90 }),
    Object.assign(part('resistor', 'r', 425, 116), { value: 3 }),
    part('resistor', 'q', 425, 280),
    Object.assign(part('switch', 'gate', 740, 116), { on: true }),
  ]
  for (const [a, b] of [
    ['s.A', 'r.A'],
    ['r.A', 'q.A'],
    ['r.B', 'gate.A'],
    ['gate.B', 'q.B'],
    ['q.B', 's.B'],
  ].slice(0, n))
    l.wires.push({ id: 'w' + l.wires.length, a, b, bends: [] })
  while (l.wires.length < n) {
    const j = l.wires.length,
      id = 't' + j
    l.parts.push(part('junction', id, 240 + 30 * (j - 5), 405))
    l.wires.push({
      id: 'w' + j,
      a: j === 5 ? 's.B' : 't' + (j - 1) + '.A',
      b: id + '.A',
      bends: [],
    })
  }
  return l
}
const run = async (
  name: string,
  test: (h: ReturnType<typeof harness>) => Promise<void>,
  width = 1366,
  touch = false,
  scale = 1,
) => {
  if (process.env.ONLY && !name.match(process.env.ONLY)) return
  const page = await browser.newPage({
    viewport: {
      width,
      height: width === 390 ? 844 : Math.round(desktop.height / scale),
    },
    hasTouch: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
    deviceScaleFactor: scale,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(3200)
  page.on('pageerror', (e) => {
    console.error(e)
    result.exceptions.push([name, e.message])
  })
  await page.addInitScript(
    'window.__name = f=>f; window.addEventListener("pointerdown", e=>window.pointerTest=e.pointerId, true)',
  )
  const h = harness(page)
  try {
    await page.goto(url)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForSelector('[data-part=s]')
    await test(h)
    result.checks[name] = 'passed'
    console.log(name, 'passed')
  } catch (e) {
    result.checks[name] = String(e)
    console.log(name, e)
    await h.shot('failed-' + name)
  } finally {
    await page.close()
  }
}
const harness = (p: Page) => {
  const m = p.mouse,
    loc = (s: string) => p.locator(s).first(),
    action = (a: string) => p.locator('[data-action="' + a + '"]').last(),
    click = async (a: string) => action(a).click(),
    enter = async (s: string) => {
      await loc(s).focus()
      await p.keyboard.press('Enter')
    },
    state = () => p.evaluate<Lab>(() => JSON.parse(localStorage.studio1)),
    load = async (l: Lab) => {
      await p.setInputFiles('#file', {
        name: 'test.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(l)),
      })
      await p.waitForFunction(
        (seed) =>
          localStorage.studio1 &&
          JSON.parse(localStorage.studio1).seed === seed,
        l.seed,
      )
      await p.waitForTimeout(120)
    },
    shot = async (n: string) => {
      await p.waitForTimeout(100)
      await p.screenshot({ path: dir + n + '.png' })
    },
    at = async (s: string) => {
      const b = await loc(s).boundingBox()
      assert(b, s)
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    },
    world = (x: number, y: number) =>
      p.evaluate(
        ({ x, y }) => {
          const q = new DOMPoint(x, y).matrixTransform(
            document
              .querySelector<SVGGraphicsElement>('#world')!
              .getScreenCTM()!,
          )
          return { x: q.x, y: q.y }
        },
        { x, y },
      ),
    drag = async (a: Point, b: Point, release = true) => {
      await m.move(a.x, a.y)
      await m.down()
      await m.move(b.x, b.y, { steps: 4 })
      if (release) await m.up()
    },
    pin = (id: string) => '[data-port="' + id + '"]',
    object = (id: string) => '[data-part="' + id + '"]'
  const motion = async () =>
    p.evaluate(async () => {
      const path = document.querySelector<SVGPathElement>('#wires .wire')!,
        g = document.querySelector<SVGGElement>('#flow>g>g')!
      if (!g || getComputedStyle(g).display === 'none') return 0
      const a = path.getPointAtLength(0),
        b = path.getPointAtLength(path.getTotalLength()),
        length = path.getTotalLength(),
        period = length / g.parentElement!.children.length
      let before = 0,
        s = 0
      for (let k = 0; k < 10; k++) {
        await new Promise((r) => requestAnimationFrame(r))
        const t = g.transform.baseVal[0].matrix,
          v = ((b.x - a.x) * t.e + (b.y - a.y) * t.f) / length
        if (k) s += v - before - Math.round((v - before) / period) * period
        before = v
      }
      return s
    })
  return {
    p,
    m,
    loc,
    action,
    click,
    enter,
    state,
    load,
    shot,
    at,
    world,
    drag,
    pin,
    object,
    motion,
  }
}
try {
  await run(
    'placement',
    async ({
      p,
      m,
      loc,
      click,
      enter,
      state,
      shot,
      at,
      world,
      drag,
      pin,
      object,
    }) => {
      await click('lessons')
      await click('blank')
      await p.evaluate(() => {
        ;(window as any).opened = 0
        new MutationObserver((records) => {
          for (const record of records)
            if (
              record.oldValue !== null &&
              !(record.target as HTMLElement).hidden
            )
              (window as any).opened++
        }).observe(document.querySelector('#panel')!, {
          attributeFilter: ['hidden'],
          attributeOldValue: true,
        })
      })
      const tile = '[data-kind=resistor]'
      await loc(tile).click()
      await enter('[data-kind=switch]')
      assert.equal((await state()).parts.length, 2)
      assert(!(await loc('#panel').isVisible()))
      for (let j = 0; j < 8; j++) {
        const q = await world(100 + (j % 4) * 270, j < 4 ? 38 : 377)
        await drag(await at(tile), q)
        const l = await state()
        assert.equal(l.parts.length, j + 3)
        assert(await loc('#tray').isVisible())
        assert(!(await loc('#panel').isVisible()))
      }
      await shot('ten-parts')
      const l = await state()
      for (const a of l.parts) {
        const q = await world(a.x, a.y)
        await drag(q, { x: q.x + 9, y: q.y + 9 })
        const next = (await state()).parts.find((u) => u.id === a.id)!
        assert(
          next.x > a.x,
          'failed to move ' + a.id + ' at ' + a.x + ',' + a.y,
        )
      }
      await drag(
        await at(pin(l.parts[2].id + '.B')),
        await at(pin(l.parts[3].id + '.A')),
      )
      assert.equal((await state()).wires.length, 1)
      const s = (await state()).parts[1],
        q = await world(s.x, s.y)
      await m.click(q.x, q.y)
      assert.equal((await state()).parts[1].on, true)
      assert.equal(await p.evaluate(() => (window as any).opened), 0)
      const a = (await state()).parts[0],
        b = await world(a.x, a.y)
      await m.click(b.x, b.y)
      assert.equal(await p.evaluate(() => (window as any).opened), 1)
      assert(await loc('#panel').isVisible())
      assert(await loc('#tray').isVisible())
      const sel = await loc('#panel').getAttribute('data-selection')
      await loc(tile).click()
      assert.equal((await state()).parts.length, 11)
      assert.equal(await loc('#panel').getAttribute('data-selection'), sel)
      await p.keyboard.press('Escape')
      assert(!(await loc('#panel').isVisible()))
    },
  )
  await run(
    'parallel',
    async ({
      p,
      click,
      enter,
      state,
      load,
      shot,
      at,
      drag,
      pin,
      object,
      motion,
      loc,
    }) => {
      await load(parallel(0))
      for (const [j, w] of parallel().wires.entries()) {
        if (j % 2 === 1) {
          await enter(pin(w.a))
          await enter(pin(w.b))
        } else await drag(await at(pin(w.a)), await at(pin(w.b)))
        assert.equal((await state()).wires.length, j + 1)
      }
      const read = async () => {
        const l = await state(),
          n = solve(l)
        return [n.amps[l.wires[0].id], n.amps.r || 0, n.amps.q]
      }
      assert.deepEqual(await read(), [3, 2, 1])
      assert((await motion()) > 0)
      await shot('parallel')
      await loc('[data-part=gate] image').click()
      assert.deepEqual(await read(), [1, 0, 1])
      await shot('one-branch')
      await click('undo')
      assert.deepEqual(await read(), [3, 2, 1])
      await click('redo')
      assert.deepEqual(await read(), [1, 0, 1])
      await enter(object('s'))
      await click('reverse')
      await click('panel')
      assert.deepEqual(await read(), [-1, 0, -1])
      assert((await motion()) < 0)
      await click('view:1')
      assert((await motion()) < 0)
      await click('flow:1')
      assert((await motion()) > 0)
      await shot('reverse-electrons')
      await p.reload()
      await p.waitForSelector('#flow>g>g')
      assert.deepEqual(await read(), [-1, 0, -1])
      assert((await motion()) < 0)
    },
  )
  await run(
    'interruption',
    async ({ p, m, load, world, drag, state, motion, shot, loc }) => {
      await load(parallel())
      const q = await world(425, 116)
      for (const exit of ['escape', 'capture', 'hidden']) {
        await drag(q, { x: q.x + 70, y: q.y - 33 }, false)
        assert((await motion()) > 0)
        if (exit === 'escape') await p.keyboard.press('Escape')
        if (exit === 'capture') {
          await p.evaluate(() =>
            document
              .querySelector('#board')!
              .releasePointerCapture((window as any).pointerTest),
          )
          await m.move(q.x + 75, q.y - 33)
        }
        if (exit === 'hidden') {
          const cdp = await p.context().newCDPSession(p)
          await p.evaluate(() => {
            ;(window as any).life = []
            for (const k of ['freeze', 'visibilitychange', 'resume'])
              document.addEventListener(k, () =>
                (window as any).life.push([k, document.hidden]),
              )
          })
          await cdp.send('Page.setWebLifecycleState', { state: 'frozen' })
          await new Promise((r) => setTimeout(r, 150))
          await cdp.send('Page.setWebLifecycleState', { state: 'active' })
          await cdp.detach()
          result.lifecycle = await p.evaluate(() => {
            if (!(window as any).life.length) {
              ;(window as any).life.push('emulated visibility')
              Object.defineProperty(document, 'hidden', {
                value: true,
                configurable: true,
              })
              document.dispatchEvent(new Event('visibilitychange'))
              delete (document as any).hidden
              document.dispatchEvent(new Event('visibilitychange'))
            }
            return (window as any).life
          })
          console.log('lifecycle', result.lifecycle)
        }
        await m.up()
        await p.waitForTimeout(100)
        assert.equal((await state()).parts[1].x, 425, exit)
        assert.match(
          (await loc('[data-part=r]').getAttribute('transform'))!,
          /425[ ,]+116/,
        )
        assert((await motion()) > 0)
      }
      await shot('restored')
    },
  )
  for (const n of [19, 20, 21])
    await run(
      'renderer' + n,
      async ({ p, load, motion, shot, loc, click, world, drag, m }) => {
        await load(parallel(n))
        const dense = n >= 20
        assert.equal(await loc('canvas').isVisible(), dense)
        const movement = async () =>
          dense
            ? p.evaluate(async () => {
                const c = document.querySelector('canvas')!,
                  x = c.getContext('2d')!,
                  read = () => x.getImageData(0, 0, c.width, c.height).data,
                  a = read()
                await new Promise((r) => setTimeout(r, 120))
                const b = read()
                let delta = 0
                for (let j = 3; j < b.length; j += 4) if (b[j] !== a[j]) delta++
                return delta
              })
            : Math.abs(await motion())
        for (const mode of [0, 1]) {
          if (mode) await click('flow:1')
          assert((await movement()) > 0)
          const q = await world(425, 116)
          await drag(q, { x: q.x + 15, y: q.y + 5 }, false)
          assert((await movement()) > 0)
          await m.up()
          assert((await movement()) > 0)
        }
        await shot('renderer' + n)
        result.flow.push({
          n,
          renderer: dense ? 'canvas' : 'svg',
          conventional: true,
          electrons: true,
        })
      },
    )
  await run(
    'held',
    async ({ p, m, loc, enter, load, state, shot, at, click }) => {
      const l = parallel()
      l.parts[1].value = 990
      await load(l)
      await enter('[data-part=r]')
      const box = loc('[data-v3=ohms]'),
        plus = '[data-stepohm="1"]'
      await loc(plus).scrollIntoViewIfNeeded()
      const b = await at(plus),
        before = await state()
      await p.evaluate(() => {
        const obs: any = window
        obs.readings = []
        const poll = () => {
          const el =
              document.querySelector<HTMLInputElement>('[data-v3=ohms]')!,
            unit = document.querySelector<HTMLSelectElement>('[data-v3=unit]')!,
            value = Number(el.value) * 10 ** (3 * Number(unit.value))
          if (obs.readings.at(-1)?.value !== value)
            obs.readings.push({
              ms: performance.now(),
              value,
              bands: [
                ...document.querySelectorAll('[data-part=r] .stripe'),
              ].map((t) => t.getAttribute('fill')),
            })
          obs.req = requestAnimationFrame(poll)
        }
        poll()
      })
      const stills: Buffer[] = []
      await m.move(b.x, b.y)
      await m.down()
      await p.waitForTimeout(60)
      for (let j = 0; j < 3; j++) {
        stills.push(await p.screenshot({ path: dir + 'held-' + j + '.png' }))
        await p.waitForTimeout(135)
      }
      result.held = await p.evaluate(() => {
        cancelAnimationFrame((window as any).req)
        return (window as any).readings
      })
      await m.up()
      assert(result.held.length >= 3)
      assert.equal(result.held[0].value, 990)
      assert.equal(result.held[1].value, 1000)
      assert.notDeepEqual(result.held[1].bands, result.held[0].bands)
      await sharp(stills, { join: { animated: true } })
        .webp({ delay: 450, loop: 0 })
        .toFile(dir + 'held.webp')
      await click('undo')
      assert.equal((await state()).parts[1].value, before.parts[1].value)
      await box.fill('470')
      await p.waitForTimeout(55)
      assert.match((await loc('[data-part=r]').textContent())!, /470/)
      await box.press('Enter')
      await loc('[data-v3=unit]').selectOption('3')
      await box.fill('1')
      await box.press('Enter')
      assert.equal((await state()).parts[1].value, 1e9)
      const bands = await p
        .locator('[data-part=r] .stripe title')
        .allTextContents()
      assert(
        ['Brown', 'Black', 'Grey', 'Gold'].every((k, j) =>
          bands[j].includes(k),
        ),
      )
      await shot('giga')
    },
  )
  for (const width of [1024, 390])
    await run(
      'touch' + width,
      async ({ p, action, loc, shot, load, state, world, motion }) => {
        const tap = async (a: string) => action(a).tap()
        await shot('bench-' + width)
        if (width === 390) await tap('tray')
        await loc('[data-kind=resistor]').tap()
        assert(await loc('#tray').isVisible())
        assert(!(await loc('#panel').isVisible()))
        await shot('tray-' + width)
        const cd = await p.context().newCDPSession(p)
        const icon = await world(415, 0),
          thumb = loc('[data-kind=switch] svg'),
          spot = await thumb.boundingBox()
        assert(spot)
        const from = {
            x: spot.x + spot.width / 2,
            y: spot.y + spot.height / 2,
          },
          to = width === 390 ? { x: 285, y: 390 } : icon
        const finger = async (a: Point, b: Point) => {
          for (let i = 0; i <= 7; i++)
            await cd.send('Input.dispatchTouchEvent', {
              type: i === 0 ? 'touchStart' : i === 7 ? 'touchEnd' : 'touchMove',
              touchPoints:
                i === 7
                  ? []
                  : [
                      {
                        x: a.x + (i * (b.x - a.x)) / 6,
                        y: a.y + (i * (b.y - a.y)) / 6,
                      },
                    ],
            })
        }
        const count = (await state()).parts.length
        await finger(from, to)
        assert.equal(
          (await state()).parts.length,
          count + 1,
          'Drag part from thumbnail',
        )
        assert(await loc('#tray').isVisible())
        await shot('drop-' + width)
        const cap = await loc('[data-kind=resistor]').boundingBox()
        assert(cap)
        const sw = { x: cap.x + cap.width / 2, y: cap.y + cap.height - 12 }
        await finger(sw, { x: sw.x, y: sw.y - 130 })
        await p.waitForTimeout(120)
        assert(
          (await loc('.parts').evaluate((e) => e.scrollTop)) > 0,
          'Tray scroll from label',
        )
        await cd.detach()
        if (width === 390) await tap('tray')
        await load(parallel())
        assert.equal(await motion(), 0)
        assert(await loc('#flow>g>g').isVisible())
        const q = await world(425, 116)
        await p.touchscreen.tap(q.x, q.y)
        assert(await loc('#panel').isVisible())
        await shot('resistor-' + width)
        await loc('[data-stepohm="1"]').tap()
        assert((await state()).parts[1].value > 3)
        await tap('panel')
        await loc('#bottom [data-action=immerse]').tap()
        await tap('enterFull')
        await p.waitForTimeout(150)
        assert(!(await loc('header').isVisible()))
        await shot('immersive-' + width)
        await p.touchscreen.tap(width / 2, 7)
        assert(await loc('header').isVisible())
        await p.evaluate(
          () =>
            new Promise<void>((ok) =>
              requestAnimationFrame(() => requestAnimationFrame(() => ok())),
            ),
        )
        const cdp = await p.context().newCDPSession(p)
        const before = await state(),
          s = await world(425, 116)
        for (const type of ['touchStart', 'touchMove', 'touchEnd'] as const)
          await cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints:
              type === 'touchEnd'
                ? []
                : [{ x: s.x + (type === 'touchMove' ? 35 : 0), y: s.y }],
          })
        assert((await state()).parts[1].x > before.parts[1].x)
        await cdp.detach()
      },
      width,
      true,
    )
  for (const scale of [0.5, 1, 2])
    await run(
      'viewport' + scale,
      async ({
        p,
        m,
        loc,
        action,
        enter,
        click,
        world,
        load,
        shot,
        state,
        drag,
        pin,
        at,
      }) => {
        const l = parallel(0)
        await load(l)
        await shot('workspace-' + scale)
        const stage = await loc('#stage').boundingBox(),
          board = await loc('#board').boundingBox()
        assert(stage && board)
        for (const k of ['x', 'y', 'width', 'height'] as const)
          assert(Math.abs(stage[k] - board[k]) < 1, k)
        result.dimensions.push({ scale, stage, board })
        await p.keyboard.press('f')
        await click('enterFull')
        await p.waitForTimeout(120)
        assert(!(await loc('#toolbar').isVisible()))
        assert(!(await loc('#panel').isVisible()))
        assert(!(await loc('#bottom').isVisible()))
        const cw = Math.round(desktop.width / scale),
          ch = Math.round(desktop.height / scale)
        await m.move(cw / 2, ch / 2)
        await m.wheel(0, Math.log(2) / 0.0014)
        await p.waitForTimeout(150)
        for (const [k, a] of l.parts.entries()) {
          const q = await world(a.x, a.y),
            t = [
              { x: 65, y: ch * 0.5 },
              { x: cw * 0.5, y: 45 },
              { x: cw * 0.5, y: ch - 45 },
              { x: cw - 65, y: ch * 0.5 },
            ][k]
          await drag(q, t)
          const next = (await state()).parts[k],
            after = await world(next.x, next.y)
          assert(
            Math.hypot(t.x - after.x, t.y - after.y) < 2,
            'offset ' + JSON.stringify([q, t, after]),
          )
        }
        const saved = await state()
        assert(
          saved.parts[0].x < 0 &&
            saved.parts[1].y < 0 &&
            saved.parts[2].y > 510 &&
            saved.parts[3].x > 1020,
        )
        await drag(await at(pin('s.A')), await at(pin('r.A')))
        assert.equal((await state()).wires.length, 1)
        await shot('edges-' + scale)
        await p.keyboard.press('Escape')
        await click('fit')
        await p.waitForTimeout(150)
        const pos = await world(saved.parts[1].x, saved.parts[1].y)
        await p.reload()
        await p.waitForSelector('[data-part=r]')
        await p.waitForTimeout(120)
        const actual = await world(saved.parts[1].x, saved.parts[1].y)
        assert(Math.hypot(actual.x - pos.x, actual.y - pos.y) < 2)
        assert.equal((await state()).wires.length, 1)
        await enter('[data-part=r]')
        assert(await loc('#panel').isVisible())
        await shot('fit-' + scale)
      },
      Math.round(1366 / scale),
      false,
      scale,
    )
  await run(
    'navigation',
    async ({ p, m, loc, load, state, world, drag, shot, click, enter }) => {
      await load(parallel())
      const q = await world(425, 116),
        saved = await state()
      const a = await world(870, 295)
      await drag(a, { x: a.x + 35, y: a.y - 40 })
      let after = await world(425, 116)
      assert(Math.abs(after.x - q.x - 35) < 2)
      await loc('#board').focus()
      await p.keyboard.down('Space')
      await drag(after, { x: after.x - 45, y: after.y + 20 })
      await p.keyboard.up('Space')
      let b = await world(425, 116)
      assert(Math.abs(b.x - after.x + 45) < 2)
      assert.equal((await state()).parts[1].x, saved.parts[1].x)
      await m.move(b.x, b.y)
      await m.wheel(12, 7)
      await p.waitForTimeout(140)
      after = await world(425, 116)
      assert(Math.abs(b.x - after.x - 12) < 2)
      await m.move(after.x, after.y)
      await m.wheel(0, -180)
      await p.waitForTimeout(140)
      b = await world(425, 116)
      assert(Math.hypot(b.x - after.x, b.y - after.y) < 2)
      await enter('[data-part=r]')
      await click('centre')
      after = await world(425, 116)
      const area = await loc('#area').boundingBox()
      assert(area)
      assert(Math.abs(after.x - area.x - area.width / 2) < 2)
      await shot('centre')
    },
  )
  await run(
    'tablet-stress',
    async ({ p, load, click, shot }) => {
      const l = parallel()
      for (let i = 4; i < 50; i++) {
        const id = 'a' + i
        l.parts.push({
          ...part(
            'resistor',
            id,
            60 + (i % 5) * 200,
            490 + Math.floor(i / 5) * 100,
          ),
          angle: 90,
        })
        for (const x of ['A', 'B'])
          if (l.wires.length < 75)
            l.wires.push({
              id: 'w' + l.wires.length,
              a: 's.' + x,
              b: id + '.' + x,
              bends: [],
            })
      }
      await load(l)
      await click('fit')
      await p.waitForTimeout(350)
      const stats = await p.evaluate(async () => {
        const times: number[] = []
        for (let i = 0; i < 121; i++)
          times.push(await new Promise<number>((r) => requestAnimationFrame(r)))
        const delta = times
          .slice(1)
          .map((t, j) => t - times[j])
          .sort((a, b) => a - b)
        return {
          fps: +(120000 / (times.at(-1)! - times[0])).toFixed(2),
          p95: +delta[113].toFixed(2),
          p50: +delta[59].toFixed(2),
          over25: delta.filter((v) => v > 25).length,
        }
      })
      result.tablet = {
        ...stats,
        parts: l.parts.length,
        wires: l.wires.length,
        viewport: '1024 x 768, emulated on desktop Chrome',
      }
      console.log(result.tablet)
      assert(stats.fps >= 30)
      await shot('tablet-stress')
    },
    1024,
  )

  await run(
    'pinch',
    async ({ p, load, loc, shot, state }) => {
      await load(parallel())
      const before = await state()
      const c = await p.context().newCDPSession(p)
      const zoom = () =>
        loc('#world').evaluate(
          (g) => (g as SVGGraphicsElement).getScreenCTM()!.a,
        )
      const start = await zoom()
      for (let i = 0; i < 6; i++) {
        const coords = [
          { id: 4, x: 530 - i * 23, y: 610 },
          { id: 5, x: 680 + i * 23, y: 610 },
        ]
        await c.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: coords,
        })
        await p.waitForTimeout(55)
      }
      await c.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      await c.detach()
      await p.waitForTimeout(125)
      const end = await zoom()
      result.pinch = { start, end }
      assert(end > 1.6 * start)
      assert.deepEqual((await state()).wires, before.wires)
      await shot('pinch')
    },
    1024,
    true,
  )
  await run('tiny', async ({ p, load, state, motion, click, shot }) => {
    const l = parallel(0)
    l.parts = l.parts.slice(0, 2)
    l.parts[0].value = 1
    l.parts[1].value = 1e9
    l.wires = [
      { id: 'w0', a: 's.A', b: 'r.A', bends: [] },
      {
        id: 'w1',
        a: 'r.B',
        b: 's.B',
        bends: [
          { x: 660, y: 116 },
          { x: 660, y: 274 },
        ],
      },
    ]
    await load(l)
    assert(Math.abs(solve(await state()).amps.w0 - 1e-9) < 1e-18)
    assert((await motion()) > 0)
    await click('flow:1')
    assert((await motion()) < 0)
    await shot('nanoamp')
    l.seed = 9
    l.wires.push({ ...l.wires[0], id: 'w2' })
    await load(l)
    assert(Number.isNaN(solve(await state()).amps.w0))
    await shot('ideal-loop')
  })
} finally {
  await browser.close()
  server.close()
  fs.writeFileSync(
    dir + (process.env.ONLY ? 'recheck' : 'results') + '.json',
    JSON.stringify(result, null, 2),
  )
}
assert.deepEqual(result.exceptions, [])
assert.equal(
  Object.values(result.checks).filter((x) => x !== 'passed').length,
  0,
)
