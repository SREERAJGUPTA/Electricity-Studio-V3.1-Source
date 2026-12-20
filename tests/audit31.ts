import { build } from 'vite'
const { solve } = await import(
  process.env.BEFORE ? '../tmp/v30/src/model' : '../src/model'
)
import sharp from 'sharp'
const before = !!process.env.BEFORE,
  dir = 'docs/v31/' + (before ? 'before' : 'after')
fs.mkdirSync(dir, { recursive: true })
// Private instrumentation build only. No test bridge in the published build.
if (!process.env.PAGES) {
  const probe = `
let rev=0,netRev=0,sig='',prior:any,gesture=0
const lines:any[]=[]
function logFrame(event:string){
const key=lab.wires.map(w=>w.id+w.a+w.b).join('/')+lab.parts.map(p=>p.id+p.on+p.trip).join('/')
if(sig!==key){rev++;sig=key}
if(prior!==n){prior=n;netRev++}
const w=lab.wires[0]
lines.push({event,gesture,rev,netRev,ms:performance.now(),time:lab.time,wire:w?.id,current:w&&n.amps[w.id],phase:w&&drift.get(w.id),renderer:lab.wires.length<20?'svg':'canvas',visible:!document.hidden&&showFlow&&(lab.wires.length<20?!!$('#flow')?.children.length:!canvas.hidden),tracks:tracks.length+dense.length,moving,panel,ohms:lab.parts.find(p=>p.kind==='resistor')?.value,stripe:document.querySelector('[data-part] .stripe')?.getAttribute('fill')})
}
for(const type of ['pointerdown','pointerup','click','keydown','input','change','lostpointercapture','visibilitychange'])document.addEventListener(type,()=>{if(type==='pointerdown')gesture++;logFrame(type)})
Object.assign(window,{lines,inspectStudio:()=>({lab,amps:n.amps,phase:Object.fromEntries(drift),cam:cam()}),watch:(k:number)=>new Promise<void>(done=>{function tick(){logFrame('frame');if(--k)requestAnimationFrame(tick);else done()}requestAnimationFrame(tick)})})
`
  await build({
    root: before ? 'tmp/v30' : '.',
    build: { outDir: resolve('tmp/probe31'), emptyOutDir: true },
    plugins: [
      {
        name: 'inspect',
        enforce: 'pre',
        transform(code, id) {
          if (id.endsWith('/src/main.ts')) return code + '\n' + probe
        },
      },
    ],
  })
  fs.writeFileSync('tmp/probe31/sw.js', '// test-only')
  process.env.PAGES = 'tmp/probe31'
}
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { extname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { preset } from '../src/lessons'
import { part, type Lab } from '../src/model'
const root = '/Electricity-V2-Prompt-Build-1/'
const server = createServer((req, res) => {
  const url = req.url!.split('?')[0],
    file = resolve(
      process.env.PAGES || 'dist',
      url.slice(root.length) || 'index.html',
    )
  if (
    !url.startsWith(root) ||
    !file.startsWith(resolve(process.env.PAGES || 'dist')) ||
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
      } as Record<string, string>
    )[extname(file)] || 'text/plain',
  )
  fs.createReadStream(file).pipe(res)
})
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + (server.address() as any).port + root
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
page.setDefaultTimeout(3000)
const errors: string[] = [],
  log: string[] = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const shot = async (name: string) => {
  await page.waitForTimeout(220)
  await page.screenshot({ path: 'docs/' + name + '.png' })
}
const click = async (key: string) =>
  page
    .locator('[data-action="' + key + '"]')
    .last()
    .click()
const at = async (s: string) => {
  const r = await page.locator(s).first().boundingBox()
  if (!r) throw Error(s)
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
const drag = async (a: string, b: string) => {
  const t = await at(a),
    q = await at(b)
  await page.mouse.move(t.x, t.y)
  await page.mouse.down()
  await page.mouse.move(q.x, q.y, { steps: 10 })
  await page.mouse.up()
}
const ok = (s: string) => {
  log.push(s)
  console.log(s)
}
try {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  const probe = await page.evaluate(() => !!(window as any).watch)
  const watch = async (k = 10) =>
    probe
      ? page.evaluate((k) => (window as any).watch(k), k)
      : page.waitForTimeout(k * 18)
  const upload = async (l: Lab) => {
    await page
      .locator('#file')
      .setInputFiles({
        name: 'trial.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(l)),
      })
    await page.waitForTimeout(200)
  }
  const state = () => page.evaluate(() => JSON.parse(localStorage.studio1))
  const all: any = { chrome: browser.version(), perf: [], checks: {} }
  const check = (name: string, good: boolean) => {
    all.checks[name] = good
    console.log(name, good)
  }
  const enter = async (s: string) => {
    await page.locator(s).first().focus()
    await page.keyboard.press('Enter')
  }
  const capture = async (name: string) =>
    page.screenshot({ path: dir + '/' + name + '.png' })
  const mouse = page.mouse
  const circuit = (count = 5, size = 4) => {
    const l = preset(-1)
    l.parts = [
      part('supply', 's', 180, 200),
      part('resistor', 'r', 500, 95),
      part('resistor', 'q', 500, 325),
      part('switch', 'g', 790, 95),
    ]
    Object.assign(l.parts[0], { angle: 90 })
    l.parts[1].value = 3
    l.parts[3].on = true
    for (const [a, b] of [
      ['s.A', 'q.A'],
      ['q.A', 'r.A'],
      ['r.B', 'g.A'],
      ['g.B', 'q.B'],
      ['q.B', 's.B'],
    ])
      l.wires.push({ id: 'w' + l.wires.length, a, b, bends: [] })
    while (l.wires.length < count) {
      const id = 'p' + l.parts.length
      l.parts.push(part('junction', id, 240 + l.parts.length * 18, 405))
      l.wires.push({
        id: 'w' + l.wires.length,
        a: l.wires.length === 5 ? 's.B' : 'p' + (l.parts.length - 2) + '.A',
        b: id + '.A',
        bends: [],
      })
    }
    while (l.parts.length < size)
      l.parts.push(
        part(
          'resistor',
          'c' + l.parts.length,
          45 + (l.parts.length % 8) * 116,
          35 + Math.floor(l.parts.length / 8) * 108,
        ),
      )
    return l
  }
  await upload(circuit())
  await watch()
  all.bounds = await page.evaluate(() =>
    ['#stage', '#board', '#world', 'canvas'].map((id) => {
      const e = document.querySelector(id)!
      return [
        id,
        e.getBoundingClientRect().toJSON(),
        getComputedStyle(e).overflow,
        e.getAttribute('transform'),
        e.getAttribute('viewBox'),
        getComputedStyle(e).clipPath,
      ]
    }),
  )
  const client = await page.context().newCDPSession(page)
  const film: Buffer[] = []
  client.on('Page.screencastFrame', async (ev) => {
    await client
      .send('Page.screencastFrameAck', { sessionId: ev.sessionId })
      .catch(() => {})
    if (film.length < 90) film.push(Buffer.from(ev.data, 'base64'))
  })
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 82,
    maxWidth: 960,
    maxHeight: 540,
    everyNthFrame: 3,
  })
  await capture('closed')
  const loc = await at('[data-part=r]')
  await mouse.move(loc.x, loc.y)
  await mouse.down()
  await mouse.move(loc.x + 45, loc.y + 26, { steps: 14 })
  await watch(18)
  await capture('drag')
  check('flow during drag', (await page.locator('#flow>g').count()) > 0)
  await page.keyboard.press('Escape')
  await mouse.up()
  await watch()
  await enter('[data-part=r]')
  await page.locator('[data-v3=ohms]').fill('470')
  await watch(16)
  await capture('input')
  check(
    'bands before blur',
    probe
      ? await page.evaluate(
          () => (window as any).inspectStudio().lab.parts[1].value === 470,
        )
      : await page
          .locator('[data-part=r]')
          .innerText()
          .then((x) => x.includes('470')),
  )
  await page.keyboard.press('Enter')
  await click('panel')
  await page.locator('[data-kind=resistor]').click()
  await watch(2)
  await capture('place')
  await client.send('Page.stopScreencast')
  if (film.length > 2)
    await sharp(film, { join: { animated: true } })
      .webp({ quality: 78, delay: 95, loop: 0 })
      .toFile(dir + '/gesture.webp')
  check('placement passive', !(await page.locator('#panel').isVisible()))
  if (await page.locator('#panel').isVisible()) await click('panel')
  const manual = circuit(),
    ends = manual.wires.splice(0)
  await upload(manual)
  for (const w of ends) {
    for (const id of [w.a, w.b]) await enter('[data-port="' + id + '"]')
  }
  await watch()
  if (probe) {
    const values = await page.evaluate(() =>
      Object.values((window as any).inspectStudio().amps),
    )
    check(
      'manual KCL',
      [1, 2, 3].every((i) => values.some((v: any) => Math.abs(v - i) < 1e-8)),
    )
  }
  await enter('[data-part=g]')
  await watch()
  await capture('open')
  await enter('[data-part=g]')
  await watch()
  await click('flow:1')
  await click('view:1')
  await watch()
  await click('view:0')
  await click('flow:0')
  if (probe)
    fs.writeFileSync(
      dir + '/events.json',
      JSON.stringify(await page.evaluate(() => (window as any).lines), null, 1),
    )
  for (const [count, size] of [
    [5, 4],
    [19, 18],
    [20, 19],
    [21, 20],
    [75, 50],
    [200, 200],
  ]) {
    const l = circuit(Math.min(21, count), size)
    if (count >= 75) {
      l.parts = l.parts.slice(0, 4)
      l.wires = l.wires.slice(0, 5)
      while (l.parts.length < size) {
        const i = l.parts.length,
          p = part(
            'resistor',
            't' + i,
            60 + (i % 10) * 100,
            10 + Math.floor(i / 10) * 90,
          )
        l.parts.push(p)
        for (const end of ['A', 'B'])
          if (l.wires.length < count)
            l.wires.push({
              id: 'w' + l.wires.length,
              a: p.id + '.' + end,
              b: 's.' + end,
              bends: [],
            })
      }
    }
    await upload(l)
    await click('fit')
    await page.waitForTimeout(600)
    const costs = []
    for (let j = 0; j < 35; j++) {
      let t = performance.now()
      solve(l)
      costs.push(performance.now() - t)
    }
    const data = await page.evaluate(async () => {
      const a: any = window,
        lt: number[] = [],
        observer = new PerformanceObserver((list) =>
          lt.push(...list.getEntries().map((e) => e.duration)),
        )
      observer.observe({ type: 'longtask' })
      const start = a.inspectStudio?.().phase.w0,
        frames: number[] = []
      let last = 0
      for (let k = 0; k < 64; k++) {
        const t = await new Promise<number>((r) => requestAnimationFrame(r))
        if (last) frames.push(t - last)
        last = t
      }
      observer.disconnect()
      return {
        frames,
        lt,
        start,
        end: a.inspectStudio?.().phase.w0,
        zoom: document.querySelector('#percent')?.textContent,
      }
    })
    const pct = (v: number[], p = 0.95) =>
      +v.sort((a, b) => a - b)[Math.floor(v.length * p)].toFixed(3)
    if (probe) check('drift ' + count, data.start !== data.end)
    all.perf.push({
      count,
      size,
      ms50: pct(data.frames, 0.5),
      ms95: pct(data.frames),
      longTasks: data.lt,
      solver95: pct(costs),
      zoom: data.zoom,
    })
  }
  await sharp(
    ['closed', 'drag', 'input', 'place', 'open'].map(
      (x) => dir + '/' + x + '.png',
    ),
    { join: { animated: true } },
  )
    .webp({ delay: 950, loop: 0 })
    .toFile(dir + '/audit.webp')
  fs.writeFileSync(
    dir + '/results.json',
    JSON.stringify({ ...all, errors }, null, 2),
  )
  console.log(all, errors)
  if (!before)
    assert.deepEqual(
      Object.values(all.checks).filter((x) => !x),
      [],
    )
} finally {
  await browser.close()
  server.close()
}
