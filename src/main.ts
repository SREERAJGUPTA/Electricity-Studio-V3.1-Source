/// <reference types="vite/client" />

import './theme.css'
import './studio.css'
import {
  part,
  catalogue,
  ports,
  solve,
  thermalStep,
  type Lab,
  type Part,
  type Point,
  type Kind,
  type Result,
  type Wire,
  meter,
  source,
  sign,
  fmt,
  display,
  resistance,
  ranges,
  modes,
  lossR,
} from './model'
import {
  anchors,
  body,
  defs,
  esc,
  xy,
  distance,
  renderPart,
  sockets,
  rounded,
  lead,
  name,
  plug,
  dialAngles,
  symbol,
  label,
} from './art'
import { lessons, preset, parse, bounds, check } from './lessons'
import { btn as B, icon } from './icons'
import { compass, field } from './field'
const $ = <T extends Element = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!
const html = (s: string, h: string) => {
  const e = $(s)
  if (e) e.innerHTML = h
}
const put = (s: string, h: string) => {
  const e = $(s)
  if (e && e.textContent !== h) e.textContent = h
}
const board = $<SVGSVGElement>('#board'),
  world = $<SVGGElement>('#world'),
  modal = $<HTMLDialogElement>('#modal')
board.querySelector('defs')!.outerHTML = defs
function arrange(l: Lab) {
  const m = l.parts.find((p) => p.id === 'm')
  if (m && innerWidth <= 760) {
    m.x = 436
    m.y = 653
    m.free = [
      { x: 215, y: 643 },
      { x: 274, y: 643 },
    ]
  }
  return l
}
let lab = arrange(preset()),
  n = solve(lab),
  base = '',
  sel = '',
  depth = 0,
  diagram = false,
  electron = false,
  showFlow = true,
  paused = false,
  speed = 1,
  panel = false,
  tray = innerWidth > 760,
  first = '',
  probe = '',
  trace = '',
  hint = false,
  variant = 0,
  quiet = true,
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
  phase = 0,
  focused = '',
  join = '',
  dock = false
let map = anchors(lab)
const uid = () => 'u' + crypto.randomUUID().slice(0, 8)
const get = (id: string) => lab.parts.find((p) => p.id === id)
const wire = (id: string) => lab.wires.find((w) => w.id === id)
const selected = () => get(sel)
const snapshot = () => JSON.stringify(lab)
const undo: string[] = [],
  redo: string[] = []
type Row = {
  t: number
  id: string
  i: number
  v: number
  p: number
  e: number
  temp: number
}
let history: Row[] = [],
  captures: Row[] = [],
  lastSample = 0
const stacked = () =>
  innerWidth <= 760 && (lab.parts.find((p) => p.id === 'm')?.y || 0) > 480
const initial = () =>
  stacked() ? { x: 345, y: 437, z: 1 } : { x: 510, y: 209, z: 1 }
let cameras = [initial(), initial()]
const cam = () => cameras[+diagram]
const mobile = () => innerWidth <= 760
const accent = (a: boolean) => (a ? 'active' : '')
const disabled = (a: boolean) => (a ? 'disabled' : '')
const split = '<i class="split"></i>'
const seg = (s: string) => '<div class="seg">' + s + '</div>'
const row = (s: string) => '<div class="row">' + s + '</div>'
const title = (s: string, close = 'close') =>
  row('<h2>' + s + '</h2>' + B(close, 'X', '', 'Close'))
const action = (key: string, text: string, i = '') =>
  B(key, i, text, '', 'soft')
function toast(msg: string) {
  put('#feedback', msg)
  clearTimeout(timer)
  timer = window.setTimeout(() => put('#feedback', ''), 3900)
}
let timer = 0
try {
  const saved = localStorage.getItem('studio1')
  if (saved) {
    lab = parse(saved)
    if (
      JSON.parse(saved).version === 1 &&
      !localStorage.getItem('studio1-v2-backup')
    )
      localStorage.setItem('studio1-v2-backup', saved)
    cameras = [initial(), initial()]
    const view = JSON.parse(localStorage.getItem('camera31') || 'null')
    if (
      Array.isArray(view) &&
      view.length === 2 &&
      view.every(
        (c) =>
          Number.isFinite(c.x) && Number.isFinite(c.y) && c.z > 0 && c.z <= 5,
      )
    )
      cameras = view
  }
} catch {
  toast('Could not restore this save. Opening the starter circuit.')
}
base = snapshot()
function persist() {
  try {
    localStorage.setItem('studio1', snapshot())
    localStorage.setItem('camera31', JSON.stringify(cameras))
  } catch {
    toast('Storage unavailable. Export a JSON copy.')
  }
}
function commit(before: string, full = true) {
  for (const w of lab.wires)
    if (w.physical?.linked) w.physical.metres = linkedLength(lab, w)
  if (before !== snapshot()) {
    undo.push(before)
    if (undo.length > 80) undo.shift()
    redo.length = 0
  }
  if (!scrub) first = probe = trace = join = ''
  refresh(full)
  persist()
}
function edit(fn: () => void, full = true) {
  const b = snapshot()
  fn()
  commit(b, full)
}
function restore(from: string[], to: string[]) {
  if (!from.length) return
  to.push(snapshot())
  lab = JSON.parse(from.pop()!)
  if (!get(sel) && !wire(sel)) sel = ''
  first = probe = trace = join = ''
  history = history.filter((s) => s.t <= lab.time)
  refresh()
  persist()
}
function load(next: Lab, v = 0) {
  clearTimeout(timer)
  put('#feedback', '')
  if (
    next.lesson === lab.lesson &&
    next.seed === lab.seed &&
    next.lesson >= 0 &&
    !next.notes
  )
    next.notes = lab.notes
  undo.push(snapshot())
  redo.length = 0
  lab = next
  teaching = !!lab.law
  endSweep()
  trialEdit = instrumentStart = ''
  compare = []
  base = snapshot()
  variant = v
  history = []
  captures = []
  lastSample = 0
  phase = 0
  drift.clear()
  sel = first = probe = trace = join = ''
  cameras = [initial(), initial()]
  hint = paused = dock = false
  speed = 1
  acUI.slow = false
  panel = teaching || depth > 0 || [6, 7].includes(lab.lesson)
  if (panel) sel = get('load')?.id || lab.parts[0]?.id || ''
  modal.close()
  refresh()
  persist()
  if (locked()) guide()
}
function zoom() {
  return (
    Math.min(
      ($('#area').clientWidth || board.clientWidth) / (stacked() ? 700 : 1020),
      ($('#area').clientHeight || board.clientHeight) / (stacked() ? 960 : 510),
    ) * cam().z || 1
  )
}
const originY = () => $('#area').offsetTop + $('#area').clientHeight / 2
function camera() {
  const { x, y } = cam(),
    z = zoom()
  world.setAttribute(
    'transform',
    'translate(' +
      board.clientWidth / 2 +
      ' ' +
      originY() +
      ') scale(' +
      z +
      ') translate(' +
      -x +
      ' ' +
      -y +
      ')',
  )
  const stage = $('#stage'),
    pitch = 23 * z * 2 ** Math.max(0, Math.ceil(Math.log2(14 / (23 * z))))
  stage.style.setProperty('--world-scale', String(z))
  stage.style.backgroundSize = pitch + 'px ' + pitch + 'px,auto,cover,auto'
  stage.style.backgroundPosition =
    board.clientWidth / 2 -
    x * z -
    pitch / 2 +
    'px ' +
    (originY() - y * z - pitch / 2) +
    'px,center,center,center'
  if (dense.length) denseFrame()
  put('#percent', Math.round(cam().z * 100) + '%')
}
function fit() {
  const pts = [
    ...lab.parts,
    ...lab.wires.flatMap((w) => w.bends),
    ...lab.parts
      .filter(meter)
      .flatMap((p) => p.free.filter((_, i) => !p.tips[i])),
  ]
  if (!pts.length) {
    cameras[+diagram] = initial()
    camera()
    return
  }
  const xs = pts.map((t) => t.x),
    ys = pts.map((t) => t.y),
    x = Math.min(...xs) - 120,
    y = Math.min(...ys) - 155,
    w = Math.max(...xs) + 130 - x,
    h = Math.max(...ys) + 175 - y
  const c = cam()
  c.x = x + w / 2
  c.y = y + h / 2
  c.z = 1
  c.z = Math.min(
    3,
    Math.min($('#area').clientWidth / w, $('#area').clientHeight / h) / zoom(),
  )
  camera()
}
function point(e: { clientX: number; clientY: number }) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    world.getScreenCTM()!.inverse(),
  )
  return { x: p.x, y: p.y }
}
function zoomBy(f: number, at?: Point) {
  const c = cam(),
    old = c.z
  c.z = Math.min(5, Math.max(0.18, c.z * f))
  if (at) {
    c.x += (at.x - c.x) * (1 - old / c.z)
    c.y += (at.y - c.y) * (1 - old / c.z)
  }
  camera()
}
let immersed = false,
  space = false,
  priorFocus: HTMLElement | null = null,
  priorSelection = ''
function immerse() {
  if (!immersed) {
    priorFocus = document.activeElement as HTMLElement
    priorSelection = sel
    if (!sessionStorage.getItem('exit31')) {
      open(
        'Immersive workbench',
        '<p>Press F or Escape, or tap the upper edge to return. Your circuit keeps running.</p>' +
          action('enterFull', 'Enter immersive mode', 'Maximize'),
      )
      return
    }
  }
  immersed = !immersed
  document.body.classList.toggle('immersed', immersed)
  $('#leave').hidden = !immersed
  if (immersed) board.focus({ preventScroll: true })
  else {
    sel = priorSelection
    scene()
    if (priorFocus?.isConnected) priorFocus.focus({ preventScroll: true })
    else
      (
        document.querySelector<HTMLElement>('[data-part="' + sel + '"]') ||
        board
      ).focus({ preventScroll: true })
  }
  sizeStage()
}
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') space = false
})
function centre() {
  const p = selected() || (wire(sel) && midway(wire(sel)!))
  if (!p) return
  cam().x = p.x
  cam().y = p.y
  if (mobile() && panel) cam().y += ($('#panel').clientHeight * 0.5) / zoom()
  camera()
}
function sizeStage() {
  const area = $('#area'),
    stage = $('#stage')
  const offset = area.offsetTop
  for (const el of [board, canvas]) {
    el.style.top = -offset + 'px'
    el.style.left = -area.offsetLeft + 'px'
    el.style.width = stage.clientWidth + 'px'
    el.style.height = stage.clientHeight + 'px'
  }
  camera()
}
const resize = new ResizeObserver(sizeStage)
for (const id of ['#stage', '#area', '#question', '#toolbar'])
  resize.observe($(id))
import {
  resistanceControls,
  extras,
  outputs,
  reader,
  preferred,
  plates,
  ledPresets,
  equivalentPanel,
  inside,
  button,
} from './inspector'
import {
  bands,
  decode,
  tolerances,
  trial,
  autoUnit,
  shift,
  ohms,
} from './bands'
import { redrawPhysics } from './apparatus'
import { materials } from './materials'
import { prompts, correct } from './trials'
import { magnetic } from './model'
import './v3.css'
import './polish.css'
let stripe = 0,
  scrub = '',
  compare: Row[] = []
const locked = () => lab.lesson >= 9 && !lab.revealed
function reveal() {
  lab.revealed = true
  for (const q of lab.parts) q.mystery = false
}
function expandAction(a: string, b: string, p: Part) {
  const index = Number(b)
  if (a === 'predict') {
    lab.prediction = $<HTMLInputElement>('#answer').value
    put(
      '#grade',
      correct(lab, lab.prediction)
        ? 'That fits the model. Try changing the circuit.'
        : lessons[lab.lesson][2],
    )
    persist()
    return
  }
  if (a === 'reveal') {
    const answer = $<HTMLInputElement>('#answer')?.value
    edit(() => {
      if (answer) lab.prediction = answer
      reveal()
    })
    modal.close()
    last = 0
    return
  }
  if (a === 'timeline') {
    open(
      'Events',
      (lab.events || []).map((x) => '<p>' + esc(x) + '</p>').join(''),
    )
    return
  }
  if (a === 'read') {
    stripe = 0
    open('Read bands', reader(p))
    return
  }
  if (a === 'stripe') {
    stripe = index
    open('Read bands', reader(p, stripe))
    return
  }
  if (a === 'four' || a === 'five' || a === 'nearest' || a === 'colour') {
    const data = bands(p.value, p.bands, p.tolerance),
      code = data.code
    if (a === 'colour') {
      code[stripe] = index
      if (decode(code) > 1e9) {
        put('#bandError', 'Maximum 1 GΩ')
        return
      }
    }
    edit(() => {
      if (a === 'four' || a === 'five') {
        p.bands = a === 'four' ? 4 : 5
        p.tolerance = a === 'four' ? 5 : 1
        stripe = 0
      } else {
        p.value = a === 'nearest' ? data.nearest : decode(code)
        p.unit = autoUnit(p.value)
        if (a === 'colour') p.tolerance = tolerances[code.at(-1)!]
      }
      if (p.actual) p.actual = trial(p, lab.seed)
    })
    open('Read bands', reader(p, stripe))
    return
  }
  if (a === 'cause') {
    open(
      'Why did it fail?',
      '<p>At ' +
        fmt(p.when) +
        ' s the branch carried ' +
        fmt(p.lastI) +
        ' A at ' +
        fmt(p.lastV) +
        ' V. Input was ' +
        fmt(p.lastW) +
        ' W against ' +
        p.lastRating +
        ' W rated. Accumulated overload separated the filament.</p><p>Reduce voltage or choose a suitable lamp before replacement. Trip times are illustrative.</p>',
    )
    return
  }
  if (a === 'inside' || a === 'piece') {
    open('Inspect inside', inside(p, n, index || 0))
    live()
    return
  }
  if (a === 'equiv') {
    const tip = part('dmm', 'test')
    tip.tips = p.tips.slice()
    const show = () => {
      const passive = { ...lab, parts: lab.parts.filter((q) => q !== p) }
      open('Equivalent resistance', equivalentPanel(passive, tip))
      for (const el of modal.querySelectorAll<HTMLSelectElement>(
        '[data-v3^=eq]',
      ))
        el.onchange = (e) => {
          e.stopPropagation()
          tip.tips[Number(el.dataset.v3![2])] =
            lab.parts.flatMap(ports)[+el.value - 1] || ''
          show()
        }
    }
    show()
    return
  }
  if (a === 'audio') {
    act('sound')
    return
  }
  if (a === 'slow') {
    speed = speed === 0.2 ? 1 : 0.2
    chrome()
    live()
    return
  }
  if (a === 'compare') {
    compare = history.filter((t) => t.id === p.id)
    quantity = 4
    depth = 1
    act('history')
    toast('Previous run in brass. Change a setting to compare.')
    return
  }
  if (a === 'material' && !materials.some((m) => m[0] === b)) return
  const openFolds = Array.from(
    document.querySelectorAll<HTMLDetailsElement>('.fold'),
  ).map((i) => i.open)
  edit(() => {
    switch (a) {
      case 'flag':
        if (
          [
            'finite',
            'plate',
            'stalled',
            'held',
            'loose',
            'geometry',
            'thermalMap',
            'curve',
            'failures',
          ].includes(b)
        ) {
          Object.assign(p, { [b]: !p[b as keyof Part] })
          if (b === 'plate' && p.plate) p.geometry = false
          if (b === 'geometry' && p.geometry) p.plate = false
          if (b === 'stalled' && p.stalled) p.omega = 0
          if (b === 'failures' && p.kind === 'filament' && p.failures)
            p.plate = true
          if (b === 'finite' && !p.finite) p.empty = false
          if (b === 'held') p.contact = !p.held
        }
        break
      case 'repair':
        Object.assign(p, {
          failed: false,
          damage: 0,
          reason: '',
          temp: 25,
          energy: 0,
        })
        break
      case 'fresh':
        p.used = 0
        p.empty = false
        p.reason = ''
        break
      case 'material':
        p.material = b
        p.sample = 0
        p.loose = false
        break
      case 'copper':
      case 'nichrome':
        p.rho = a === 'copper' ? 1.72e-8 : 1e-6
        p.geometry = true
        p.plate = false
        break
      case 'trial':
        p.actual = p.actual ? 0 : trial(p, lab.seed)
        break
      case 'hide':
        p.mystery = true
        break
      case 'earth':
        lab.earth = !lab.earth
        break
      case 'filings':
        lab.filings = !lab.filings
        lab.arrows = false
        break
      case 'arrows':
        lab.arrows = !lab.arrows
        lab.filings = false
        break
    }
  })
  document
    .querySelectorAll<HTMLDetailsElement>('.fold')
    .forEach((f, i) => (f.open = openFolds[i]))
}
function v3Input(el: HTMLInputElement, key: string) {
  const p = selected(),
    v = Number(el.value)
  if (!p) return
  if (key === 'scope' || key === 'hours') {
    outputs(p, lab, n)
    return
  }
  if (
    !el.value ||
    !el.validity.valid ||
    !Number.isFinite(v) ||
    (key === 'capacity' && v < p.used)
  ) {
    if (key === 'ohms' && scrub) cancelScrub()
    toast('Enter a valid value in range')
    drawPanel()
    live()
    return
  }
  if (key === 'ohms' && scrub) {
    const old = scrub
    scrub = ''
    p.unit = autoUnit(p.value)
    commit(old)
    return
  }
  if (key === 'log') {
    if (scrub) {
      const old = scrub
      commit(old)
      scrub = ''
      $('[data-v3=log]')?.focus({ preventScroll: true })
    }
    return
  }
  const folds = Array.from(
    document.querySelectorAll<HTMLDetailsElement>('.fold'),
  ).map((i) => i.open)
  edit(() => {
    if (key === 'unit') p.unit = v
    else if (key === 'ohms' || (key === 'preferred' && v)) {
      p.value = key === 'ohms' ? shift(v, 3 * p.unit) : preferred[v - 1]
      p.unit = autoUnit(p.value)
      p.plate = p.geometry = false
      if (p.actual) p.actual = trial(p, lab.seed)
    } else if (key === 'plate' && v) {
      ;[p.ratedV, p.rated] = plates[v - 1]
      p.plate = true
      p.geometry = false
    } else if (key === 'hue') {
      p.hue = ledPresets[v][0]
      p.forward = ledPresets[v][1]
    } else if (key === 'diameter') p.area = (Math.PI * v * v) / 4
    else if (key === 'rate') lab.rate = v
    else if (
      [
        'rated',
        'ratedV',
        'C',
        'cooling',
        'metres',
        'rho',
        'area',
        'strength',
        'capacity',
        'load',
        'target',
        'forward',
      ].includes(key)
    )
      Object.assign(p, { [key]: v })
  })

  document
    .querySelectorAll<HTMLDetailsElement>('.fold')
    .forEach((f, i) => (f.open = folds[i]))
}
let repeat = 0,
  held = 0
function stopRepeat() {
  clearTimeout(repeat)
  if (!held) return
  held = 0
  if (scrub) {
    const old = scrub
    scrub = ''
    commit(old)
  }
}
function bump(by: number) {
  const p = selected()
  if (!p || !$('[data-v3=ohms]')) return
  const d = Math.floor(Math.log10(p.value * (by < 0 ? 1 - 1e-12 : 1))) - 1
  const v = shift(Math.round(shift(p.value, -d)) + by, d)
  liveOhms(p, Math.max(0.01, Math.min(1e9, v)))
}
document.addEventListener('pointerdown', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-stepohm]')
  if (!btn || e.button || held) return
  e.preventDefault()
  btn.setPointerCapture(e.pointerId)
  held = e.pointerId
  const by = Number(btn.dataset.stepohm)
  function tick() {
    if (held) {
      bump(by)
      repeat = window.setTimeout(tick, 92)
    }
  }
  bump(by)
  repeat = window.setTimeout(tick, 340)
  btn.onlostpointercapture = stopRepeat
})
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-stepohm]')
  if (btn && !e.detail) {
    bump(Number(btn.dataset.stepohm))
    if (scrub) {
      const old = scrub
      scrub = ''
      commit(old)
    }
    $<HTMLElement>('[data-stepohm="' + btn.dataset.stepohm + '"]')?.focus({
      preventScroll: true,
    })
  }
})
for (const type of ['pointerup', 'pointercancel'])
  window.addEventListener(
    type,
    (e) => {
      if ((e as PointerEvent).pointerId === held) stopRepeat()
    },
    true,
  )
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  const p = selected()
  if (!p) return
  if (el.dataset.v3 === 'ohms') {
    if (!el.value || !el.validity.valid) return
    const v = shift(Number(el.value), 3 * p.unit)
    if (v >= 0.01 && v <= 1e9) liveOhms(p, v, true)
    return
  }
  if (el.dataset.v3 !== 'log') return
  const raw = 10 ** Number(el.value),
    snap = preferred.find((a) => Math.abs(a / raw - 1) < 0.016)
  liveOhms(p, snap || +raw.toPrecision(4), false, true)
})
function liveOhms(p: Part, v: number, typing = false, sliding = false) {
  scrub ||= snapshot()
  p.value = v
  if (!typing) p.unit = autoUnit(v)
  p.plate = p.geometry = false
  if (p.actual) p.actual = trial(p, lab.seed)
  const box = $<HTMLInputElement>('[data-v3=ohms]')
  if (!typing) {
    box.min = String(shift(0.01, -3 * p.unit))
    box.max = String(shift(1e9, -3 * p.unit))
    box.value = String(shift(v, -3 * p.unit))
  }
  if (!sliding)
    $<HTMLInputElement>('[data-v3=log]').value = String(Math.log10(v))
  $<HTMLSelectElement>('[data-v3=unit]').value = String(p.unit)
  n = solve(lab)
  const g = $('[data-part="' + p.id + '"]')
  const view = renderPart(p, diagram, n, sel, false)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.innerHTML = view
  const old = g.querySelectorAll('.stripe'),
    next = svg.querySelectorAll('.stripe')
  old.forEach((a, i) => {
    a.setAttribute('fill', next[i].getAttribute('fill')!)
    a.setAttribute('x', next[i].getAttribute('x')!)
    a.innerHTML = next[i].innerHTML
  })
  const tag = g.querySelector(':scope > g:nth-child(2)'),
    updated = svg.firstElementChild?.children[1]
  if (tag && updated) tag.innerHTML = updated.innerHTML
  g.setAttribute(
    'aria-label',
    svg.firstElementChild?.getAttribute('aria-label') || 'Resistor',
  )
  live()
  animateFlow()
}
function cancelScrub() {
  if (scrub) {
    lab = JSON.parse(scrub)
    scrub = ''
    refresh()
  }
}
document.addEventListener('pointercancel', cancelScrub)
document.addEventListener('dragstart', (e) => {
  const id = (e.target as Element).closest<HTMLElement>('[data-material]')
    ?.dataset.material
  if (id) e.dataTransfer?.setData('text/plain', id)
})
board.addEventListener('dragover', (e) => e.preventDefault())
board.addEventListener('drop', (e) => {
  e.preventDefault()
  const id = e.dataTransfer?.getData('text/plain'),
    p = selected()
  if (id && p?.kind === 'sample' && distance(point(e), p) < 90)
    expandAction('material', id, p)
})

function drawTray() {
  $('#tray').hidden = !tray
  html(
    '#tray',
    title('Parts', 'tray').replace(icon('X'), icon('PanelLeftClose')) +
      '<div class="parts">' +
      (Object.keys(catalogue) as Kind[])
        .filter(
          (k) =>
            ![
              'bar',
              'horseshoe',
              'vector',
              'compass',
              'led',
              'breaker',
              'motor',
              'bell',
              'sample',
            ].includes(k),
        )
        .map((k) => {
          const p = part(k, 'preview'),
            m = meter(p)
          return (
            '<button data-kind="' +
            k +
            '" title="Add ' +
            (k === 'supply' ? 'AC / DC supply' : catalogue[k][0]) +
            '"><svg viewBox="' +
            (k === 'lamp' || k === 'filament'
              ? '-100 -138 200 188'
              : k === 'switch'
                ? '-105 -84 210 144'
                : '-100 -65 200 130') +
            '">' +
            (m
              ? k === 'dmm'
                ? '<image href="./kit/meter.webp" x="-49" width="98" height="130" y="-65"/><image href="./kit/dial.webp" x="-24" width="48" height="48" y="-5"/>'
                : '<circle r="59" fill="url(#post)"/><circle r="49" fill="#fff8e8"/>' +
                  label(k === 'ammeter' ? 'A' : 'V', 0, 24, 70)
              : body(p).replace('data-light="preview"', 'opacity="0"')) +
            '</svg>' +
            catalogue[k][0] +
            '</button>'
          )
        })
        .join('') +
      Object.entries({
        Materials: ['sample'],
        Magnets: ['bar', 'horseshoe', 'compass', 'vector'],
        Appliances: ['led', 'breaker', 'motor', 'bell'],
      })
        .map(
          ([title, keys]) =>
            '<details class="kitgroup"><summary>' +
            title +
            '</summary>' +
            keys
              .map(
                (k) =>
                  '<button data-kind="' +
                  k +
                  '"><svg viewBox="-100 -74 200 148">' +
                  body(part(k as Kind, 'mini')) +
                  '</svg>' +
                  catalogue[k as Kind][0] +
                  '</button>',
              )
              .join('') +
            '</details>',
        )
        .join('') +
      '</div>' +
      B('blank', 'Plus', 'Blank bench', '', 'blank'),
  )
}
import { lead as makeLead, wireR } from './model'
import {
  controls as acUI,
  metricNames,
  metrics,
  sourcePanel,
  multiplier,
  instrument,
  wirePanel,
  linkedLength,
  temperatures,
  scopeBox,
  updateScope,
} from './instruments'
let instrumentStart = ''
function scopeModal(p: Part) {
  open('Oscilloscope', scopeBox(p, paused))
  updateScope(lab, p, n)
}
function setInstrument(key: string, p: Part, w: Wire) {
  if (key === 'scope') {
    scopeModal(p)
    return
  }
  if (key === 'pause' || key === 'slow') {
    if (key === 'pause') paused = !paused
    else {
      acUI.slow = !acUI.slow
      paused = false
      speed = 1
    }
    chrome()
    if (modal.open) scopeModal(p)
    animateFlow()
    live()
    return
  }
  edit(() => {
    if (key === 'physical') {
      if (w.physical) delete w.physical
      else w.physical = makeLead()
    }
    if (key === 'linked' && w.physical) w.physical.linked = !w.physical.linked
    if (key === 'map') {
      const h = w?.physical || p
      h.thermalMap = !h.thermalMap
    }
    if (key === 'melt' && !p.trip)
      Object.assign(p, {
        melt: !p.melt,
        curve: false,
        C: 0.001,
        cooling: 0.0004,
        temp: 25,
        dose: 0,
        over: 0,
        energy: 0,
      })
    if (key === 'extended') {
      p.extended = !p.extended
      p.range = 0
      p.hold = ''
    }
    if (key === 'zero') p.value = 0
    if (['dc', 'ac', 'class'].includes(key)) {
      if (key === 'class' && p.value > 24) {
        toast('Set 24 V or less to return to the classroom range')
        return
      }
      p.advanced = key !== 'class'
      p.ac = key === 'ac'
      acUI.slow = false
    }
  })
  const group = $<HTMLDetailsElement>('.lab31.fold')
  if (group) group.open = true
}
function updateInstrument(el: HTMLInputElement, commitNow: boolean) {
  if (
    el.closest('.lesson31,.chart31') ||
    (el.closest('#modal') && $('#strand'))
  ) {
    lawInput(el, commitNow)
    return
  }
  const key = el.dataset.lab!,
    p = selected()!,
    w = wire(sel)!,
    h = w?.physical || p,
    v = Number(el.value)
  if (!el.value || !el.validity.valid || !Number.isFinite(v)) {
    if (commitNow) toast('Check the range shown')
    return
  }
  if (['unit', 'fUnit', 'mode', 'cursor', 'span', 'trigger'].includes(key)) {
    Object.assign(acUI, { [key]: v })
    if (!modal.open) drawPanel()
    if (p) updateScope(lab, p, n)
    return
  }
  instrumentStart ||= snapshot()
  if (key === 'metric') {
    p.metric = metrics[v]
    p.hold = ''
    p.min = p.max = null
  } else if (key === 'drive') {
    const volts = (v * acUI.unit) / (p.ac ? multiplier() : 1)
    if (!p.ac) p.rev = volts < 0
    p.value = Math.min(1000, Math.abs(volts))
  } else if (key === 'amp') p.value = +Math.pow(10, v).toPrecision(6)
  else if (key === 'hz' || key === 'rate')
    p.hz = key === 'hz' ? v * acUI.fUnit : +Math.pow(10, v).toPrecision(6)
  else if (key === 'phase' || key === 'scrub') {
    p.phase = (v + 360) % 360
    paused = true
  } else if (key === 'metal' && w.physical) {
    w.physical.rho = v
    w.physical.alpha = v === 1e-6 ? 0.0004 : v === 1.72e-8 ? 0.00393 : 0.004
  } else if (
    ['C', 'cooling', 'metres', 'area', 'alpha', 'linkR', 'i2t'].includes(key)
  )
    Object.assign(h, { [key]: v })
  if (commitNow) {
    const wasOpen = $<HTMLDetailsElement>('.lab31.fold')?.open
    commit(instrumentStart)
    instrumentStart = ''
    if (wasOpen && $('.lab31.fold'))
      $<HTMLDetailsElement>('.lab31.fold').open = true
    if (modal.open && key === 'scrub') scopeModal(p)
  } else {
    n = solve(lab)
    if (p?.kind === 'supply') {
      const value = $<HTMLInputElement>(
        key === 'rate' ? '[data-lab=hz]' : '[data-lab=drive]',
      )
      if (value && key === 'amp')
        value.value = String(
          +(
            (p.value * (p.ac ? multiplier() : sign(p))) /
            acUI.unit
          ).toPrecision(8),
        )
      if (value && key === 'rate') value.value = String(p.hz / acUI.fUnit)
      const g = $('[data-part="' + p.id + '"]')
      if (g) g.outerHTML = renderPart(p, diagram, n, sel, false)
    }
    live()
    animateFlow()
  }
}
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.dataset.lab && el.type === 'range') updateInstrument(el, false)
})
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement
  if (el.dataset.lab) updateInstrument(el, true)
})
function rapid() {
  return !paused && !acUI.slow && !!n.trace && n.trace.frequency * speed > 3
}
function alternating(id: string) {
  return rapid() && n.rms[id] > Math.abs(n.mean[id] || 0) * 1.000001
}
function effectiveCurrent(id: string) {
  return alternating(id) ? n.rms[id] : n.amps[id]
}

import * as Law from './law'
import './law.css'
let model = Law.experiment(),
  teaching = !!lab.law,
  sweep = 0,
  trialEdit = '',
  lastPlot = ''
const lawReady = () =>
  !!(
    lab.law &&
    get('source')?.kind === 'supply' &&
    ['resistor', 'filament'].includes(get('load')?.kind || '')
  )
function lawQuestion() {
  return `<div><button class="eyebrow" data-action="law:panel">19 · Ohm’s law ${icon('ChevronRight', 15)}</button><h1>What sets the current?</h1></div>
 <div class="row">${B('law:graph', 'ChartLine', 'Graph', 'Graph and data') + B('law:return', 'ArrowLeft', '', 'Return to my bench')}</div>`
}
function trialPoints() {
  const live = Law.datum(lab, n, model.axis)
  return model.records.filter((o) => o.group === live?.group)
}
function updateLaw() {
  if (!lawReady()) return
  const p = get('load')!,
    d = Law.datum(lab, n, model.axis),
    V = n.drop.load,
    I = n.amps.load,
    R = resistance(p)
  if ($('#lawEq')) {
    const aim = $<HTMLInputElement>('.lesson31 [data-lab=aim]')
    if (aim && aim !== document.activeElement && isFinite(I))
      aim.value = String(+((I || 0) * 1000).toPrecision(9))

    put(
      '#lawEq',
      !d
        ? 'Reconnect the DC path to measure current.'
        : fmt(V) +
            ' V = ' +
            (model.ma
              ? fmt(I * 1000) + ' mA'
              : I && Math.abs(I) < 0.001
                ? fmt(I) + ' A'
                : I.toFixed(3) + ' A') +
            ' × ' +
            fmt(model.ma ? R / 1000 : R) +
            (model.ma ? ' kΩ' : ' Ω'),
    )
    for (const [key, q] of [
      ['V', V / 6],
      ['I', I / 0.06],
      ['R', R / 200],
    ] as const) {
      const b = $('#bar' + key)
      b.style.setProperty('--q', Math.min(100, 100 * Math.abs(q || 0)) + '%')
      b.parentElement!.style.fontWeight = String(
        Math.round(450 + 350 * Math.min(1, Math.abs(q || 0))),
      )
    }
    put(
      '#deviation',
      p.alpha || p.kind === 'filament'
        ? fmt(p.temp) + ' °C · ' + ohms(R) + ' at this temperature'
        : '',
    )
  }
  if (modal.open && $('#plot31')) {
    const rows = trialPoints(),
      key = JSON.stringify([
        d?.v,
        d?.i,
        d?.temp,
        model.cursor,
        model.axis,
        model.records.length,
        model.teacher,
      ])
    if (key !== lastPlot) {
      lastPlot = key
      html('#plot31', Law.plot(model, d))
      html('#table31', Law.dataTable(rows))
      const cursor = $<HTMLInputElement>('[data-lab=point]')
      cursor.max = String(Math.max(0, rows.length - 1))
      cursor.value = String(model.cursor)
    }
  }
}
function markLaw() {
  const d = Law.datum(lab, n, model.axis)
  if (!d) {
    put('#plot31', 'Restore a closed DC path before recording.')
    return
  }
  model.records.push(d)
  model.cursor = trialPoints().length - 1
  updateLaw()
}
function endSweep() {
  clearInterval(sweep)
  sweep = 0
}
function trialPanel() {
  $('#panel').scrollTop = 0
  if (!lawReady()) {
    toast('Restore the original source and load, or reset this trial.')
    return
  }
  teaching = panel = true
  tray = false
  chrome()
  live()
}
function graphLaw() {
  endSweep()
  if (!lawReady()) {
    toast('Restore the source and load or reset this trial.')
    return
  }
  lastPlot = ''
  open(
    'Measure the relationship',
    Law.chart(model, get('load')!, get('source')!),
  )
  updateLaw()
}
function wireLab() {
  open('Resistance of a wire', Law.conductor(model))
  html('#strand', Law.wireDrawing(model))
}
function launchTrial() {
  if (!lab.law)
    try {
      sessionStorage.setItem(
        'lawReturn',
        JSON.stringify({
          lab,
          cameras,
          base,
          sel,
          panel,
          tray,
          paused,
          diagram,
          depth,
          speed,
          variant,
        }),
      )
    } catch {}
  model = Law.experiment()
  depth = 0
  diagram = false
  tray = false
  load(Law.lawBench())
  trialPanel()
  $('#panel').scrollTop = 0
}
function backToBench() {
  const saved = sessionStorage.getItem('lawReturn')
  if (!saved) {
    load(preset(-1))
    return
  }
  const o = JSON.parse(saved)
  load(parse(JSON.stringify(o.lab)), o.variant)
  cameras = o.cameras
  base = o.base
  sel = o.sel
  panel = o.panel
  tray = o.tray
  paused = o.paused
  diagram = o.diagram
  depth = o.depth
  speed = o.speed
  refresh()
  persist()
}
function setDrive(s: Part, v: number) {
  s.value = Math.abs(v)
  s.rev = v < 0
  s.advanced = Math.abs(v) > 24 || v < 0
}
function setResistance(p: Part, r: number) {
  p.value = r
  p.unit = autoUnit(r)
  p.actual = 0
  p.alpha = 0
}
function syncTrial() {
  for (const k of ['voltage', 'res']) {
    const current =
      k === 'voltage'
        ? get('source')!.value * sign(get('source')!)
        : get('load')!.value
    for (const el of document.querySelectorAll<HTMLInputElement>(
      '[data-lab=' + k + ']',
    ))
      if (el !== document.activeElement) el.value = String(current)
  }
}
function lawAction(a: string) {
  const s = get('source')!,
    p = get('load')!
  switch (a) {
    case 'start':
      launchTrial()
      return
    case 'return':
      backToBench()
      return
    case 'reset':
      launchTrial()
      return
    case 'panel':
      trialPanel()
      return
    case 'graph':
      graphLaw()
      return
    case 'record':
      markLaw()
      return
    case 'clear':
      model.records = []
      model.cursor = 0
      endSweep()
      updateLaw()
      return
    case 'csv':
      download(
        'Ohm-trials.csv',
        new Blob(
          [
            't_s,V_V,I_A,R_ohms,temp_C,load,state,trace\n' +
              model.records
                .map((d) =>
                  [d.t, d.v, d.i, d.r, d.temp, d.model, d.state, d.group].join(
                    ',',
                  ),
                )
                .join('\n'),
          ],
          { type: 'text/csv' },
        ),
      )
      return
    case 'units':
      model.ma = !model.ma
      break
    case 'predict':
      model.prediction = !model.prediction
      break
    case 'teach':
      model.teacher = !model.teacher
      break
    case 'twice':
      edit(() => setDrive(s, 6))
      return
    case 'double':
      edit(() => setResistance(p, 200))
      return
    case 'wire':
      wireLab()
      return
    case 'long':
      model.geometry.metres = Math.min(1000, 2 * model.geometry.metres)
      wireLab()
      return
    case 'thick':
      model.geometry.diameter = Math.min(10, 2 * model.geometry.diameter)
      wireLab()
      return
    case 'couple':
      model.geometry.coupled = !model.geometry.coupled
      wireLab()
      return
    case 'apply':
    case 'send': {
      const r = Law.wireOhms(model),
        g = model.geometry
      if (r < 0.01 || r > 1e9) {
        put('#strand', 'Outside 0.01 Ω–1 GΩ. Adjust the dimensions.')
        return
      }
      modal.close()
      if (a === 'send') backToBench()
      edit(() => {
        const q = a === 'send' ? place('resistor') : p
        q.kind = 'resistor'
        setResistance(q, r)
        q.temp = 25
        q.energy = 0
        q.alpha = g.coupled
          ? g.rho === 1e-6
            ? 0.0004
            : g.rho === 1.72e-8
              ? 0.00393
              : 0.004
          : 0
        q.C = 2
        q.cooling = 0.08
      })
      return
    }
    case 'filament':
      model.lock = 0
      edit(() => {
        const fixed = p.kind === 'resistor'
        p.kind = fixed ? 'filament' : 'resistor'
        setResistance(p, fixed ? 12 : 100)
        p.temp = 25
        p.energy = 0
      })
      return
    case 'V':
    case 'I':
    case 'R': {
      const id = a === 'V' ? 'volts' : a === 'I' ? 'amps' : 'load'
      document
        .querySelectorAll('.linked31')
        .forEach((e) => e.classList.remove('linked31'))
      $('[data-part="' + id + '"]')?.classList.add('linked31')
      put(
        '#why31',
        a === 'V'
          ? 'V measures potential difference across the load.'
          : a === 'I'
            ? 'I is the current through the load. The ammeter is in series.'
            : 'R measures opposition to current, in ohms.',
      )
      return
    }
    case 'stop':
      endSweep()
      return
    case 'sweep': {
      endSweep()
      if (
        !lawReady() ||
        n.trace ||
        s.ac ||
        (model.axis >= 2 && p.kind !== 'resistor')
      ) {
        put('#plot31', 'Choose DC and a fixed resistor for this sweep.')
        return
      }
      let k = 0
      const initial = snapshot()
      const next = () => {
        if (
          !modal.open ||
          !$('#plot31') ||
          s !== get('source') ||
          p !== get('load')
        ) {
          endSweep()
          return
        }
        if (k) markLaw()
        if (k === 5) {
          endSweep()
          return
        }
        const v = ++k * model.step
        if (model.axis < 2) setDrive(s, v)
        else setResistance(p, v)
        if (k === 1) commit(initial)
        else {
          refresh()
          persist()
        }
        syncTrial()
      }
      sweep = window.setInterval(next, 440)
      next()
      return
    }
  }
  trialPanel()
}
modal.addEventListener('close', endSweep)
function lawInput(el: HTMLInputElement, done: boolean) {
  const key = el.dataset.lab!,
    v = +el.value,
    p = get('load')!,
    s = get('source')!
  if (!el.value || !el.validity.valid || !isFinite(v)) return
  if (key === 'lock') {
    if (v && p.kind !== 'resistor') {
      put('#why31', 'Use the fixed resistor for a target current.')
      el.value = '0'
      return
    }
    model.lock = v
    trialPanel()
    return
  }
  if (key === 'axis') {
    endSweep()
    model.axis = v
    model.cursor = 0
    model.step = v < 2 ? 1 : 100
    graphLaw()
    return
  }
  if (key === 'step') {
    endSweep()
    model.step = v
    return
  }
  if (key === 'point') {
    model.cursor = v
    updateLaw()
    return
  }
  if ($('#strand')) {
    const g = model.geometry
    if (key === 'area') g.diameter = Math.sqrt((4 * v) / Math.PI)
    else Object.assign(g, { [key]: v })
    html('#strand', Law.wireDrawing(model))
    for (const k of ['diameter', 'metres', 'area'] as const)
      for (const e of document.querySelectorAll<HTMLInputElement>(
        '#modal [data-lab=' + k + ']',
      ))
        if (e !== el)
          e.value = String(
            +(
              k === 'area' ? (Math.PI * g.diameter ** 2) / 4 : g[k]
            ).toPrecision(9),
          )
    return
  }
  endSweep()
  if (!lawReady() || s.ac) return
  trialEdit ||= snapshot()
  if (key === 'voltage') setDrive(s, v)
  if (key === 'res') setResistance(p, v)
  if (key === 'aim') {
    try {
      if (
        p.kind !== 'resistor' ||
        p.alpha ||
        lab.real ||
        lab.parts.length !== 5 ||
        lab.wires.length !== 2 ||
        get('amps')?.tips.join('/') !== 'source.A/joint.A' ||
        !lab.wires.some((w) => w.a === 'joint.A' && w.b === 'load.A') ||
        !lab.wires.some((w) => w.a === 'load.B' && w.b === 'source.B') ||
        lab.wires.some((w) => w.physical)
      )
        throw Error('Restore the ideal DC trial to solve for a target.')
      const q = Law.requestCurrent(
        model.lock === 1,
        v / 1000,
        n.drop.load,
        resistance(p),
      )
      if (q.voltage !== undefined) setDrive(s, q.voltage)
      else if (q.resistance !== undefined) setResistance(p, q.resistance)
    } catch (err) {
      put('#why31', (err as Error).message)
      trialEdit = ''
      return
    }
  }
  if (done) {
    const old = trialEdit
    trialEdit = ''
    commit(old)
    if (key === 'aim') {
      const aim = $<HTMLInputElement>('[data-lab=aim]')
      if (aim) aim.value = String(v)
    }
  } else {
    n = solve(lab)
    for (const q of [s, p])
      $('[data-part="' + q.id + '"]').outerHTML = renderPart(
        q,
        diagram,
        n,
        sel,
        false,
      )
    syncTrial()
    live()
    animateFlow()
  }
}

function chrome() {
  document.body.classList.toggle('challenge', locked())
  document.body.classList.toggle('lawSheet', !!lab.law && teaching && panel)
  document.body.classList.toggle(
    'blind',
    lab.parts.some((p) => p.mystery),
  )

  html(
    '#depth',
    ['Explore', 'Measure', 'Explain']
      .map((v, i) =>
        B(
          'depth:' + i,
          ['Compass', 'Ruler', 'BookOpen'][i],
          v,
          v,
          accent(i === depth),
        ),
      )
      .join(''),
  )
  html(
    '#menu',
    B(
      'lessons',
      'BookOpenCheck',
      'Investigations' + icon('ChevronDown', 14),
      'Investigations',
      'primary',
    ) +
      B('files', 'FolderOpen', '', 'Experiments and exports') +
      B('settings', 'Settings2', '', 'Settings and help'),
  )
  html(
    '#toolbar',
    (!tray ? B('tray', 'PanelLeftOpen', 'Parts', 'Parts') : '') +
      seg(
        B('view:0', 'Box', 'Instrument', 'Instrument', accent(!diagram)) +
          B(
            'view:1',
            'CircuitBoard',
            'Schematic',
            'Schematic',
            accent(diagram),
          ),
      ) +
      split +
      seg(
        B(
          'flow:0',
          'ArrowRight',
          'Conventional current',
          'Conventional current',
          accent(!electron),
        ) + B('flow:1', '', 'Electron flow', 'Electron flow', accent(electron)),
      ) +
      B('eye', showFlow ? 'Eye' : 'EyeOff', '', 'Toggle flow overlay') +
      '<div class="grow"></div>' +
      B('undo', 'Undo2', '', 'Undo', '', disabled(!undo.length)) +
      B('redo', 'Redo2', '', 'Redo', '', disabled(!redo.length)) +
      split +
      B('reset', 'RotateCcw', 'Reset', 'Reset circuit') +
      (!panel ? B('panel', 'PanelRightOpen', '', 'Inspector') : ''),
  )
  const lesson = lessons[lab.lesson]
  html(
    '#question',
    lab.law
      ? lawQuestion()
      : '<div>' +
          (lesson
            ? '<button data-action="guide" class="eyebrow">' +
              icon('FlaskConical', 16) +
              ' Investigation ' +
              (lab.lesson < 9 ? '0' : '') +
              (lab.lesson + 1) +
              '<b>·</b>' +
              lesson[0] +
              icon('ChevronRight', 15) +
              '</button><h1>' +
              lesson[1] +
              '</h1>'
            : '<h1>Free exploration</h1><p>Place a part, then select two terminals to wire them.</p>') +
          '</div>' +
          (lesson
            ? B('hint', 'Lightbulb', 'Hint', 'Show hint', 'outline')
            : ''),
  )
  html(
    '#bottom',
    '<div class="float">' +
      B(
        'pause',
        paused ? 'Play' : 'Pause',
        '',
        paused ? 'Run' : 'Pause',
        'play',
      ) +
      B('step', 'StepForward', '', 'Single step') +
      '<output id="time"></output>' +
      split +
      B(
        'speed',
        '',
        (n.trace && acUI.slow ? 'Slow' : speed + '×') + icon('ChevronDown', 14),
        'Simulation speed',
      ) +
      '</div><div id="state"></div><div class="float">' +
      B('out', 'Minus', '', 'Zoom out') +
      '<output id="percent"></output>' +
      B('in', 'Plus', '', 'Zoom in') +
      split +
      B('fit', 'Maximize', '', 'Fit circuit') +
      (sel ? B('centre', 'Focus', '', 'Centre selection') : '') +
      B('immerse', 'Move', '', 'Immersive mode · F') +
      '</div>',
  )
  $('#panel').hidden = !panel
  $('#tray').hidden = !tray
  if (panel) drawPanel()
  else html('#panel', '')
  sizeStage()
}
function pathFor(w: Wire) {
  return rounded([map[w.a], ...w.bends, map[w.b]])
}
function wirePaint(w: Wire) {
  const sourcePort = [w.a, w.b].some((t) => {
    const p = get(t.split('.')[0])!
    return source(p) && t.endsWith(p.rev ? 'B' : 'A')
  })
  const c = n.bad.has(w.a)
    ? '#cc2d22'
    : trace.split(' ').includes(w.id) || w.id === sel
      ? '#158f89'
      : diagram
        ? '#172b41'
        : sourcePort
          ? '#c83e2c'
          : '#233549'
  const d = pathFor(w)
  return (
    '<g data-wire="' +
    w.id +
    '" tabindex="0" role="button" aria-label="Wire ' +
    w.a +
    ' to ' +
    w.b +
    '" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    d +
    '" stroke="#fcf9f3" stroke-width="16"/><path d="' +
    d +
    '" stroke="transparent" stroke-width="28"/><path class="wire" d="' +
    d +
    '" stroke="' +
    c +
    '" stroke-width="' +
    (diagram ? 4 : 10) +
    '"/>' +
    (diagram
      ? ''
      : '<path d="' +
        d +
        '" transform="translate(0 -2)" stroke="white" stroke-opacity=".21" stroke-width="2"/>') +
    '</g>'
  )
}
let tracks: {
  path: SVGPathElement
  len: number
  els: SVGElement[]
  id: string
}[] = []
function scene() {
  map = anchors(lab)
  world.innerHTML =
    '<g id="magnetic"></g><g id="wires">' +
    lab.wires.map(wirePaint).join('') +
    '</g><g id="flow" pointer-events="none"></g>' +
    lab.parts
      .map((p) => renderPart(p, diagram, n, sel, lab.lesson === 3 && !depth))
      .join('') +
    '<g id="pins">' +
    lab.parts.map((p) => sockets(p, map, first, diagram)).join('') +
    '</g><g id="leads">' +
    lab.parts
      .filter(meter)
      .map((p) => lead(p, 0, map, diagram) + lead(p, 1, map, diagram))
      .join('') +
    '</g><g id="handles"></g><g id="ghost" pointer-events="none"></g><g id="labels" pointer-events="none"></g>'
  const w = wire(sel)
  if (w)
    html(
      '#handles',
      (['a', 'b'] as const)
        .map((end) => {
          const t = map[w[end]],
            adj =
              (end === 'a' ? w.bends[0] : w.bends.at(-1)) ||
              map[end === 'a' ? w.b : w.a]
          const f = Math.min(0.25, 29 / (distance(t, adj) || 1))
          return (
            '<circle data-end="' +
            end +
            '" cx="' +
            (t.x + f * (adj.x - t.x)) +
            '" cy="' +
            (t.y + f * (adj.y - t.y)) +
            '" r="11" stroke="#126862" stroke-width="3" fill="white" style="cursor:grab"/>'
          )
        })
        .join('') +
        w.bends
          .map(
            (t, i) =>
              '<circle data-bend="' +
              i +
              '" cx="' +
              t.x +
              '" cy="' +
              t.y +
              '" r="10" fill="white" stroke="#126862" stroke-width="3"/>',
          )
          .join(''),
    )
  drawFlow()
  live()
}
// Composite dense flow separately. Cache sampled geometry on edits.
const canvas = document.createElement('canvas')
canvas.style.cssText =
  'position:absolute;inset:0;pointer-events:none;width:100%;height:100%;transform:translateZ(0)'
board.after(canvas)
const ink = canvas.getContext('2d')!
let dense: {
  id: string
  count: number
  points: { x: number; y: number; angle: number }[]
}[] = []
const cache = new Map<string, { key: string; row: (typeof dense)[number] }>()
function cacheDense() {
  for (const w of lab.wires) {
    const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire'),
      len = path.getTotalLength()
    if (!len) continue
    const key = path.getAttribute('d')!,
      prev = cache.get(w.id)
    if (prev?.key === key) {
      dense.push(prev.row)
      continue
    }
    const size = Math.min(2048, Math.ceil(len / 3))
    const points = Array.from({ length: size }, (_, j) => {
      const a = path.getPointAtLength((len * j) / size),
        b = path.getPointAtLength((len * (j + 1)) / size)
      return { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x) }
    })
    dense.push({
      id: w.id,
      count: Math.min(50, Math.max(1, Math.round(len / 65))),
      points,
    })
    cache.set(w.id, { key, row: dense.at(-1)! })
  }
  denseFrame()
}
function denseFrame() {
  const width = board.clientWidth,
    height = board.clientHeight,
    z = zoom(),
    c = cam()
  const ratio = devicePixelRatio,
    cy = originY(),
    W = Math.round(width * ratio),
    H = Math.round(height * ratio)
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W
    canvas.height = H
  }
  ink.resetTransform()
  ink.clearRect(0, 0, W, H)
  ink.fillStyle = electron ? '#efffff' : '#fffbdf'
  ink.strokeStyle = '#162c40'
  const shapes = new Path2D(),
    signs = new Path2D(),
    both = new Path2D()
  ink.setTransform(ratio, 0, 0, ratio, 0, 0)
  for (const { points, count, id } of dense) {
    const i = effectiveCurrent(id),
      ac = alternating(id)
    if (!Number.isFinite(i) || i === 0) continue
    const offset =
      reduced || ac ? 0 : (drift.get(id) || 0) * (electron ? -1 : 1)
    for (let j = 0; j < count; j++) {
      const pos = (((j + 0.5 + offset + count) % count) * points.length) / count
      const k = Math.floor(pos),
        q = points[k],
        next = points[k + 1] || q
      const x = width / 2 + (q.x + (next.x - q.x) * (pos - k) - c.x) * z
      const y = cy + (q.y + (next.y - q.y) * (pos - k) - c.y) * z
      if (
        x < -12 * z ||
        x > width + 12 * z ||
        y < -12 * z ||
        y > height + 12 * z
      )
        continue
      const f = (i < 0 ? -1 : 1) * (electron ? -1 : 1) * z,
        dx = Math.cos(q.angle) * f,
        dy = Math.sin(q.angle) * f
      if (ac) {
        both.moveTo(x - 11 * dx, y - 11 * dy)
        both.lineTo(x + 11 * dx, y + 11 * dy)
        for (const r of [-1, 1]) {
          both.moveTo(x + 6 * r * dx + 5 * dy, y + 6 * r * dy - 5 * dx)
          both.lineTo(x + 11 * r * dx, y + 11 * r * dy)
          both.lineTo(x + 6 * r * dx - 5 * dy, y + 6 * r * dy + 5 * dx)
        }
      } else if (electron) {
        shapes.moveTo(x + 8 * z, y)
        shapes.arc(x, y, 8 * z, 0, Math.PI * 2)
        signs.moveTo(x - 4 * z, y)
        signs.lineTo(x + 4 * z, y)
        if (reduced) {
          signs.moveTo(x + 10 * dx + 4 * dy, y + 10 * dy - 4 * dx)
          signs.lineTo(x + 14 * dx, y + 14 * dy)
          signs.lineTo(x + 10 * dx - 4 * dy, y + 10 * dy + 4 * dx)
        }
      } else {
        shapes.moveTo(x - 6 * dx + 6 * dy, y - 6 * dy - 6 * dx)
        shapes.lineTo(x + 7 * dx, y + 7 * dy)
        shapes.lineTo(x - 6 * dx - 6 * dy, y - 6 * dy + 6 * dx)
        shapes.closePath()
      }
    }
  }
  ink.lineWidth = 1.2 * z
  ink.fill(shapes)
  ink.stroke(shapes)
  if (electron) {
    ink.lineWidth = 2 * z
    ink.stroke(signs)
  }
  if (n.trace) {
    ink.lineWidth = 2.4 * z
    ink.strokeStyle = '#fff9cb'
    ink.stroke(both)
  }
}
function drawFlow() {
  dense = []
  if (cache.size > lab.wires.length + 20) cache.clear()
  canvas.hidden = !showFlow || lab.wires.length < 20
  board.classList.toggle('dense', lab.wires.length >= 20)
  const layer = $('#flow')
  tracks = []
  const old = layer.cloneNode(true) as SVGElement
  old.removeAttribute('id')
  if (!reduced && layer.children.length) {
    layer.after(old)
    old.animate([{ opacity: 1 }, { opacity: 0 }], 150).onfinish = () =>
      old.remove()
  }
  layer.innerHTML = ''
  if (!showFlow) return
  if (!canvas.hidden) {
    cacheDense()
    return
  }
  for (const w of lab.wires) {
    const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire'),
      len = path.getTotalLength()
    if (!len) continue
    const g = document.createElementNS(board.namespaceURI, 'g') as SVGGElement
    const count = Math.min(120, Math.max(1, Math.round(len / 52)))
    g.innerHTML = (
      electron
        ? '<g><circle r="8" fill="#f2fbff" stroke="#126862" stroke-width="1.6"/><path d="M-4 0H4" stroke="#142e44" stroke-width="2"/></g>'
        : '<g><path d="M-6 -6L6 0L-6 6" stroke="#142438" stroke-width="1.2" fill="#fff9cb"/></g>'
    ).repeat(count)
    layer.appendChild(g)
    tracks.push({ path, len, els: [...g.children] as SVGElement[], id: w.id })
  }
  if (!reduced) layer.animate([{ opacity: 0 }, { opacity: 1 }], 150)
  animateFlow()
}
function animateFlow() {
  if (dense.length) {
    denseFrame()
    return
  }
  for (const t of tracks) {
    const i = effectiveCurrent(t.id),
      dir = Math.sign(i) * (electron ? -1 : 1)
    const alt = alternating(t.id)
    t.els.forEach((el, j) => {
      if (reduced && electron && !alt && isFinite(i) && i !== 0) {
        let arrow = el.querySelector('.staticDirection')
        if (!arrow) {
          el.insertAdjacentHTML(
            'beforeend',
            '<path class="staticDirection" stroke="#142438" fill="#fff9cb" d="M9 -5L16 0L9 5Z"/>',
          )
          arrow = el.querySelector('.staticDirection')
        }
        const a = (t.len * (j + 0.5)) / t.els.length,
          pt = t.path.getPointAtLength(a),
          q = t.path.getPointAtLength(a + 1)
        arrow!.setAttribute(
          'transform',
          'rotate(' +
            ((Math.atan2(q.y - pt.y, q.x - pt.x) * 180) / Math.PI +
              (dir < 0 ? 180 : 0)) +
            ')',
        )
      }
      if (alt !== el.classList.contains('alternating')) {
        el.classList.toggle('alternating', alt)
        if (alt)
          el.insertAdjacentHTML(
            'beforeend',
            '<path class="both" stroke="#fff9cb" stroke-width="2.4" fill="none" d="M-11 0H11M6 -5l5 5-5 5M-6 -5l-5 5 5 5"/>',
          )
        else el.querySelector('.both')?.remove()
      }
      if (!isFinite(i) || i === 0) {
        el.style.display = 'none'
        return
      }
      el.style.display = ''
      const a =
        (((j +
          0.5 +
          (reduced || alt ? 0 : (drift.get(t.id) || 0) * (electron ? -1 : 1)) +
          t.els.length) %
          t.els.length) /
          t.els.length) *
        t.len
      const p = t.path.getPointAtLength(a),
        q = t.path.getPointAtLength(a + 0.8)
      el.setAttribute(
        'transform',
        'translate(' +
          xy(p) +
          ') rotate(' +
          (electron && !alt
            ? 0
            : (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI +
              (dir < 0 ? 180 : 0)) +
          ')',
      )
    })
  }
}
function refresh(full = true) {
  n = solve(lab)
  // A failed island has no valid tracks. Other islands still run.
  if (full) chrome()
  scene()
}
const opts = (items: string[], value: string) =>
  items
    .map(
      (s, i) =>
        '<option value="' +
        i +
        '" ' +
        (s === value ? 'selected' : '') +
        '>' +
        s +
        '</option>',
    )
    .join('')
function partControls(p: Part) {
  const k = p.kind,
    u = catalogue[k][2]
  const slider = (key: string, text: string, unit: string) => {
    const [min, max, step] = bounds(p, key),
      v = Number(p[key as keyof Part])
    const inputs =
      'data-key="' +
      key +
      '" min="' +
      min +
      '" step="' +
      step +
      '" value="' +
      v +
      '"'
    return (
      '<label class="number">' +
      text +
      '<input type="number" ' +
      inputs +
      ' max="' +
      max +
      '" title="' +
      min +
      ' to ' +
      max +
      ' ' +
      unit +
      '">' +
      unit +
      '</label><input aria-label="' +
      text +
      '" type="range" ' +
      inputs +
      ' max="' +
      (max === 1e6 ? Math.max(100, v) : max) +
      '">'
    )
  }
  return (
    (k === 'supply' && p.advanced
      ? ''
      : u === 'Ω' &&
          k !== 'led' &&
          !p.mystery &&
          !p.geometry &&
          !(p.linked && k === 'coil')
        ? resistanceControls(p)
        : u && !p.mystery && !p.geometry && !(p.linked && k === 'coil')
          ? slider(
              'value',
              source(p)
                ? k === 'current'
                  ? 'Target'
                  : 'Emf'
                : k === 'fuse' || k === 'breaker'
                  ? 'Rating'
                  : 'Resistance',
              u,
            )
          : '') +
    (k === 'battery'
      ? slider('cells', 'Series cells', '') +
        action('expand', 'Expand into cells')
      : '') +
    (source(p) ? action('reverse', 'Reverse polarity', 'ArrowLeftRight') : '') +
    (k === 'current' ? slider('limit', 'Voltage limit', 'V') : '') +
    (k === 'slider' ? slider('pos', 'W from A', '') : '') +
    (k === 'coil'
      ? slider('turns', 'Turns', '') +
        slider('length', 'Length', 'm') +
        row(
          action('reverse', p.rev ? 'Left hand' : 'Right hand') +
            action('core', p.core ? 'Soft iron' : 'Air core'),
        ) +
        action(
          'linked',
          p.linked ? 'Use fixed resistance' : 'Link R to winding',
        )
      : '') +
    (k === 'straight'
      ? action('bg', 'Background ' + (compass.bg ? '20 µT north' : 'off'))
      : '') +
    (['lamp', 'filament'].includes(k)
      ? action('bulb', k === 'lamp' ? 'Use filament' : 'Use constant R')
      : '') +
    (k === 'switch' || k === 'change'
      ? action(
          'toggle',
          k === 'switch'
            ? p.on
              ? 'Open switch'
              : 'Close switch'
            : 'Change contact',
        )
      : '') +
    (p.trip
      ? '<p>' +
        (p.kind === 'breaker'
          ? 'Breaker open. Clear the overload before resetting.'
          : meter(p)
            ? 'Meter fuse open. Lift one tip and restore a series connection.'
            : 'Melted link. Clear the overload before replacement.') +
        '</p>' +
        action(
          'replace',
          k === 'breaker' ? 'Reset breaker' : 'Replace fuse',
          'RefreshCw',
        )
      : '')
  )
}
function meterControls(p: Part) {
  return (
    '<div class="lcd"><strong id="dock"></strong><small id="caption"></small></div>' +
    (p.kind === 'dmm'
      ? seg(
          modes
            .map((v, i) => B('mode:' + i, '', v, v, accent(v === p.mode)))
            .join(''),
        ) +
        row(
          action('com', p.com ? 'COM ✓' : 'Plug COM') +
            action('jack', p.jack === 'A' ? 'A ✓ → V/Ω' : 'V/Ω → A'),
        )
      : '') +
    row(
      action('tip:0', 'Red +') +
        action('tip:1', 'Black −') +
        action('swap', 'Swap'),
    ) +
    row(action('release:0', 'Lift red') + action('release:1', 'Lift black')) +
    row(
      action('hold', p.hold ? 'Release' : 'Hold') +
        action('record', p.record ? 'Stop' : 'Min/max') +
        action('clear', 'Clear'),
    ) +
    '<label>Range <select id="range">' +
    opts(['Auto', ...ranges(p).map(String)], String(p.range || 'Auto')) +
    '</select></label><p id="extrema"></p>' +
    action('dock', dock ? 'Reduce LCD' : 'Enlarge LCD', 'Maximize') +
    (p.mode === 'Beep'
      ? action('sound', quiet ? 'Enable tone' : 'Mute', 'Volume2')
      : '')
  )
}
function drawPanel() {
  if (teaching && lawReady()) {
    const sc = $('#panel .lesson31') ? $('#panel').scrollTop : 0
    $('#panel').classList.remove('wide')
    html(
      '#panel',
      title('Ohm’s law', 'panel') +
        '<div class="details">' +
        Law.lawPanel(model, get('source')!, get('load')!) +
        '</div>',
    )
    $('#panel').scrollTop = sc
    return
  }
  const p = selected(),
    w = wire(sel),
    e = $('#panel'),
    scroll = e.dataset.selection === sel ? e.scrollTop : 0
  e.dataset.selection = sel
  e.classList.toggle('wide', dock && !!p && meter(p))
  html(
    '#panel',
    title(p ? name(p) : w ? 'Wire' : 'Inspector', 'panel') +
      '<div class="details">' +
      (p || w
        ? row(
            (p && !meter(p) ? B('rotate', 'RotateCw', '', 'Rotate') : '') +
              (p ? B('copy', 'Copy', '', 'Duplicate') : '') +
              B('unplug', 'Unplug', '', 'Disconnect') +
              B('pin', 'Focus', '', 'Pin reading') +
              B('delete', 'Trash2', '', 'Delete'),
          )
        : '') +
      (w
        ? '<p>' +
          esc(w.a) +
          ' → ' +
          esc(w.b) +
          '</p>' +
          row(action('bend', 'Add bend') + action('straighten', 'Straighten')) +
          row(action('junction', 'Join here') + action('insert', 'Insert A')) +
          action('moveEnd:a', 'Move first end') +
          action('moveEnd:b', 'Move last end') +
          row(
            action('node', 'Highlight node') + action('trace', 'Trace return'),
          )
        : '') +
      (p && meter(p) ? meterControls(p) : '') +
      (w ? wirePanel(lab, w) : '') +
      (p || w
        ? '<div id="readings"></div>'
        : '<p>Select a component to inspect its readings and change its properties.</p>') +
      (p && ['straight', 'coil'].includes(p.kind)
        ? '<div id="field"></div>'
        : '') +
      (p
        ? (p.kind === 'supply' ? instrument(p, lab, paused) : '') +
          extras(p, lab) +
          partControls(p) +
          (p.kind !== 'supply' ? instrument(p, lab, paused) : '') +
          '<p>' +
          (p.kind === 'supply' && p.advanced
            ? 'Advanced simulation only. Output voltage is A relative to B.'
            : p.melt
              ? 'Illustrative thermal link. Melt energy equals I²t × link resistance.'
              : catalogue[p.kind][3]) +
          '</p>'
        : '') +
      (p && !meter(p)
        ? '<label>Label <input id="name" maxlength="22" value="' +
          esc(p.label) +
          '"></label>'
        : '') +
      (p && depth > 0 && !magnetic(p) && !p.mystery
        ? '<h3>History</h3><select id="quantity">' +
          opts(
            [
              'Current (A)',
              'Voltage (V)',
              'Power (W)',
              'Energy (J)',
              'Temperature (°C)',
              'V against I',
            ],
            quantities[quantity],
          ) +
          '</select><div id="graph"></div><output id="cursor"></output>' +
          row(
            action('capture', 'Record', 'NotebookPen') +
              action('history', 'Clear graph'),
          )
        : '') +
      (p && depth === 2 ? '<h3>Reasoning</h3><div id="formula"></div>' : '') +
      (lab.lesson >= 0
        ? action('guide', 'Investigation notes', 'BookOpen')
        : '') +
      action('connections', 'Connection list', 'List') +
      action(
        'real',
        lab.real ? 'Real components' : 'Ideal components',
        'Settings2',
      ) +
      '</div>',
  )
  e.scrollTop = scroll
}
const quantities = [
  'Current (A)',
  'Voltage (V)',
  'Power (W)',
  'Energy (J)',
  'Temperature (°C)',
  'V against I',
]
let quantity = 0
function sample(p: Part): Row {
  return {
    id: p.id,
    t: lab.time,
    i: n.amps[p.id] ?? 0,
    v: n.drop[p.id],
    p: n.power[p.id],
    e: p.energy,
    temp: p.temp,
  }
}
function graph(p: Part) {
  const iv = quantity === 5,
    key = (['i', 'v', 'p', 'e', 'temp', 'v'] as const)[quantity]
  const pts = (iv ? captures : history)
    .filter(
      (a) => a.id === p.id && isFinite(a[key]) && isFinite(iv ? a.i : a.t),
    )
    .map((a) => ({ x: iv ? a.i : a.t, y: a[key] }))
  if (pts.length < 2)
    return (
      '<p>' +
      (iv ? 'Record two or more points.' : 'Run the clock to plot.') +
      '</p>'
    )
  const old = iv
    ? []
    : compare
        .filter((a) => a.id === p.id && isFinite(a[key]))
        .map((a) => ({ x: a.t, y: a[key] }))
  const xs = [...pts, ...old].map((a) => a.x),
    ys = [...pts, ...old].map((a) => a.y),
    x0 = Math.min(...xs, iv ? 0 : Infinity),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys, 0),
    y1 = Math.max(...ys, 0)
  const coords = pts.map((a) => ({
    x: 50 + (191 * (a.x - x0)) / (x1 - x0 || 1),
    y: 106 - (88 * (a.y - y0)) / (y1 - y0 || 1),
  }))
  return (
    '<svg viewBox="0 0 260 135"><path d="M50 12V106H246" fill="none" stroke="#887855"/>' +
    '<polyline stroke="#b58542" fill="none" stroke-width="2" points="' +
    old
      .map((a) =>
        xy({
          x: 50 + (191 * (a.x - x0)) / (x1 - x0 || 1),
          y: 106 - (88 * (a.y - y0)) / (y1 - y0 || 1),
        }),
      )
      .join(' ') +
    '"/>' +
    label(fmt(y1), 23, 20, 10) +
    label(fmt(y0), 23, 106, 10) +
    label(fmt(x0), 50, 125, 10) +
    label(fmt(x1), 230, 125, 10) +
    label(iv ? 'I (A)' : 'Time (s)', 140, 126, 11) +
    (iv
      ? label('V', 24, 66, 11) +
        coords
          .map(
            (a) =>
              '<circle cx="' +
              a.x +
              '" cy="' +
              a.y +
              '" r="4" fill="#126862"/>',
          )
          .join('')
      : '<polyline fill="none" stroke="#126862" stroke-width="2" points="' +
        coords.map(xy).join(' ') +
        '"/>') +
    '</svg>'
  )
}
let audio: AudioContext | undefined,
  beeping = false
function tone(freq = 760, seconds = 0.16) {
  if (quiet || !audio) return
  const o = audio.createOscillator(),
    g = audio.createGain()
  o.frequency.value = freq
  g.gain.value = 0.045
  o.connect(g)
  g.connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + seconds)
}
const auto = new Map<string, number>()
let lastAnnouncement = '',
  speech = 0
function currentText(i: number) {
  const [k, u] =
    Math.abs(i) >= 1 || i === 0 || !isFinite(i)
      ? ([1, 'A'] as const)
      : Math.abs(i) >= 1e-3
        ? ([1000, 'mA'] as const)
        : Math.abs(i) >= 1e-6
          ? ([1e6, 'µA'] as const)
          : Math.abs(i) >= 1e-9
            ? ([1e9, 'nA'] as const)
            : ([1e12, 'pA'] as const)
  return fmt(i * k) + ' ' + u
}
function live() {
  if (lab.law) updateLaw()
  const inspect = selected()
  if (inspect && $('#exploded')) {
    $('#exploded [data-contact]')?.setAttribute(
      'transform',
      'translate(0 ' + (inspect.contact ? 0 : 18) + ')',
    )
    $('#exploded [data-glow]')?.setAttribute(
      'opacity',
      String(
        inspect.failed ? 0 : Math.min(1, n.power[inspect.id] / inspect.rated),
      ),
    )
  }
  put('#time', lab.time.toFixed(1) + ' s')
  const fault =
    n.warnings[0] ||
    (lab.parts.find((p) => p.empty)?.empty && 'Depleted · replace cells') ||
    (lab.parts.find((p) => p.failed)?.failed &&
      'Burnt out · test this branch') ||
    (lab.parts.find((p) => p.trip && p.kind === 'breaker')?.trip &&
      'Breaker tripped · clear overload') ||
    (lab.parts.some((p) => p.trip) && 'Fuse open · select to repair')
  const active = Object.values(n.trace ? n.rms : n.amps).some(
    (i) => Number.isFinite(i) && i !== 0,
  )
  const state = first
    ? 'Choose the second terminal'
    : probe
      ? 'Choose a contact'
      : join
        ? 'Drop a terminal on the wire'
        : fault ||
          (active
            ? showFlow
              ? rapid()
                ? '↔ AC · averaged power'
                : n.trace && acUI.slow
                  ? 'Slow AC · log speed'
                  : 'Current flowing · log speed'
              : 'Current flowing'
            : lab.parts.length
              ? 'No current'
              : 'Empty bench')
  const status =
    '<i class="dot ' +
    (fault ? 'warn' : active ? 'on' : '') +
    '"></i>' +
    esc(state)
  if ($('#state').innerHTML !== status) html('#state', status)
  let ring = false,
    pins = '',
    announcement = ''
  for (const p of lab.parts) {
    const id = p.id,
      i = n.amps[id] ?? 0,
      v = n.drop[id],
      power = rapid() ? n.average[id] : n.power[id]
    if (meter(p)) {
      const d = display(p, n, auto.get(id))
      auto.set(id, d.index)
      if (p.record && Number.isFinite(n.read[id])) {
        p.min = Math.min(p.min ?? Infinity, n.read[id])
        p.max = Math.max(p.max ?? -Infinity, n.read[id])
      }
      put('[data-digit="' + id + '"]', d.text)
      put(
        '[data-lcd="' + id + '"]',
        [
          p.range || 'AUTO',
          n.trace ? metricNames[metrics.indexOf(p.metric)] : '',
          p.hold ? 'HOLD' : '',
          p.record ? 'MIN MAX' : '',
          p.trip ? 'FUSE' : '',
        ].join(' '),
      )
      put(
        '[data-status="' + id + '"]',
        diagram
          ? p.mode + '   ' + d.text
          : n.status[id] || d.caption !== 'Connected'
            ? d.caption
            : '',
      )
      if (sel === id) {
        put('#dock', d.text)
        put('#caption', d.caption + (p.trip ? ' · 10 A fuse open' : ''))
        put(
          '#extrema',
          'Min ' + fmt(p.min ?? NaN) + ' · Max ' + fmt(p.max ?? NaN),
        )
      }
      ring ||= d.caption.startsWith('Continuity')
      if (!locked() && !lab.parts.some((p) => p.mystery))
        announcement += p.kind + ' ' + d.text + ' ' + d.caption + ' '
    }
    const glow =
      (p.kind === 'lamp' || p.kind === 'filament') &&
      $<SVGElement>('[data-light="' + id + '"]')
    if (glow)
      glow.style.opacity = p.failed
        ? '0'
        : String(
            1 -
              Math.exp(
                -1.65 *
                  (p.kind === 'filament'
                    ? (p.temp - 25) / 650
                    : Math.max(0, power || 0) / p.rated),
              ),
          )
    const hot = p.kind === 'heater' && $('[data-hot="' + id + '"]')
    if (hot)
      hot.setAttribute(
        'stroke',
        p.thermalMap
          ? 'hsl(' + Math.max(0, 220 - (p.temp - 25) * 2.2) + ' 76% 44%)'
          : p.temp < 525
            ? '#8a5637'
            : '#e55316',
      )
    if (
      p.pin ||
      (depth === 1 && !meter(p) && !['switch', 'junction'].includes(p.kind))
    ) {
      const txt = meter(p)
        ? esc(display(p, n).text)
        : fmt(i) + ' A · ' + fmt(v) + ' V'
      const y =
        p.y +
        (meter(p) ? (p.kind === 'dmm' ? -207 : -100) : p.angle % 180 ? 0 : 106)
      pins +=
        '<g transform="translate(' +
        (p.angle % 180 ? p.x + 152 : p.x) +
        ' ' +
        y +
        ')"><rect x="-85" y="-16" width="170" height="30" rx="8" fill="#15283d"/>' +
        label(txt, 0, 4, 14, 'white') +
        '</g>'
    }
  }
  if (announcement !== lastAnnouncement) {
    lastAnnouncement = announcement
    clearTimeout(speech)
    speech = window.setTimeout(() => put('#sr', announcement), 550)
  }
  if ($('#labels').innerHTML !== pins) html('#labels', pins)
  if (ring && !beeping) tone()
  beeping = ring
  redrawPhysics(lab, n, reduced)
  temperatures(lab, n, sel)
  if (!panel) return
  const p = selected()
  if (p?.kind === 'supply' && p.advanced) updateScope(lab, p, n)
  if (p) {
    outputs(p, lab, n)
    put(
      '#mechanism',
      fmt(n.amps[p.id] ?? 0) +
        ' A · ' +
        fmt(n.power[p.id]) +
        ' W · ' +
        (p.kind === 'motor'
          ? fmt(p.omega) +
            ' rad/s · coil ' +
            (Math.cos(p.rotation) > 0 ? 'A → B' : 'B → A')
          : p.kind === 'bell'
            ? p.contact
              ? 'Closed'
              : 'Open'
            : p.kind === 'coil'
              ? p.turns + ' turns'
              : p.trip || p.failed
                ? 'Open'
                : fmt(p.temp) + ' °C'),
    )
  }
  const w = wire(sel)
  if (w)
    put(
      '#readings',
      'Non-invasive reading · ' +
        currentText(n.amps[sel]) +
        (n.trace ? ' · ' + currentText(n.rms[sel]) + ' RMS' : ''),
    )
  if (!p) return
  const { i, v, p: power } = sample(p)
  const r = resistance(p)
  if (!meter(p) && !magnetic(p) && !p.mystery) {
    html(
      '#readings',
      row(
        '<b>' +
          currentText(i) +
          '</b><b>' +
          fmt(v) +
          ' V</b><b>' +
          fmt(power) +
          ' W</b>',
      ) +
        (source(p) && p.kind !== 'current' && !p.ac
          ? '<p>Emf ' +
            fmt(p.value * sign(p)) +
            ' V · internal ' +
            fmt(lossR(p, lab.real)) +
            ' Ω · loss ' +
            fmt(p.energy) +
            ' J</p>'
          : '') +
        (p.kind === 'slider'
          ? '<p>A–W ' +
            fmt(r * p.pos) +
            ' Ω · W–B ' +
            fmt(r * (1 - p.pos)) +
            ' Ω<br>W–B ' +
            fmt(n.diff(p.id + '.W', p.id + '.B')) +
            ' V</p>'
          : '') +
        (['heater', 'filament', 'lamp'].includes(p.kind)
          ? '<p>' +
            fmt(p.energy) +
            ' J absorbed' +
            (p.kind === 'lamp' ? '' : ' · ' + p.temp.toFixed(2) + ' °C') +
            '</p>' +
            (p.kind === 'lamp'
              ? ''
              : '<meter min="25" max="' +
                (p.kind === 'heater' ? 100 : 2525) +
                '" value="' +
                p.temp +
                '"></meter>')
          : '') +
        (n.trace
          ? '<p>Instantaneous above · ' +
            fmt(n.vrms[p.id]) +
            ' V RMS · ' +
            fmt(n.rms[p.id]) +
            ' A RMS · ' +
            fmt(n.average[p.id]) +
            ' W average</p>'
          : ''),
    )
  }
  if ($('#field') && !fieldMoving && document.activeElement?.id !== 'compass')
    html('#field', field(p, i))
  if (depth > 0 && !p.mystery && !magnetic(p)) html('#graph', graph(p))
  if (depth === 2 && !p.mystery && !magnetic(p))
    html(
      '#formula',
      '<p>' +
        (meter(p)
          ? 'DC V = Vred − Vblack. Current enters red. A physical meter changes its circuit.'
          : source(p)
            ? 'P = VI = ' +
              fmt(v) +
              ' × ' +
              fmt(i) +
              ' = ' +
              fmt(power) +
              ' W. Negative power means delivery.'
            : p.kind === 'motor'
              ? 'V = IR + kₑω. Torque = 0.05 I N m.'
              : p.kind === 'led'
                ? 'Forward conduction · V = Vf + I × slope resistance.'
                : p.failed || p.trip
                  ? 'The open path carries no current.'
                  : isFinite(r) &&
                      r > 0 &&
                      !['slider', 'fuse', 'breaker'].includes(p.kind)
                    ? 'I = V/R = ' +
                      fmt(v) +
                      ' / ' +
                      fmt(r) +
                      ' = ' +
                      fmt(i) +
                      ' A<br>P = I²R = ' +
                      fmt(power) +
                      ' W'
                    : 'Power = voltage drop × current. A closed ideal contact has zero drop.') +
        '</p><p>What changes if you reverse the source? This model solves steady DC and omits switching transients.</p>',
    )
}
function open(titleText: string, content: string) {
  html('#modal', title(titleText) + content)
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function guide(reveal = false) {
  const l = lessons[lab.lesson]
  if (!l) return
  if (lab.lesson >= 9) {
    const [measure, transfer, question] = prompts[lab.lesson - 9]
    open(
      l[0],
      '<h3>' +
        l[1] +
        '</h3>' +
        row(
          l[4]
            .map((v, i) =>
              B(
                'preset:' + lab.lesson + ':' + i,
                '',
                v,
                '',
                'soft ' + accent(i === variant),
              ),
            )
            .join(''),
        ) +
        (lab.lesson === 11
          ? '<label>Seed<input id="seed" type="number" value="' +
            lab.seed +
            '"></label>' +
            action('replay', 'Replay')
          : '') +
        '<label class="notes">' +
        question +
        '<input id="answer" value="' +
        esc(lab.prediction || '') +
        '"></label>' +
        row(
          button('predict', 'Check prediction') +
            button(
              'reveal',
              locked() ? 'Reveal observations' : 'Continue exploring',
            ),
        ) +
        '<div id="grade"></div><details><summary>Hint</summary>' +
        l[2] +
        '</details><p>' +
        measure +
        '</p><textarea id="notes" rows="3" placeholder="Observations">' +
        esc(lab.notes) +
        '</textarea><details><summary>Explanation</summary>' +
        l[3] +
        '</details><b>' +
        transfer +
        '</b>',
    )
    return
  }
  open(
    l[0],
    '<h3>' +
      l[1] +
      '</h3>' +
      row(
        l[4]
          .map((v, i) =>
            B(
              'preset:' + lab.lesson + ':' + i,
              '',
              v,
              '',
              'soft ' + accent(i === variant),
            ),
          )
          .join(''),
      ) +
      (lab.lesson === 8
        ? '<label>Replay seed <input type="number" id="seed" value="' +
          lab.seed +
          '"></label>' +
          action('replay', 'Replay')
        : '') +
      '<details><summary>Hint</summary><p>' +
      l[2] +
      '</p></details><label class="notes">Prediction & observations<textarea id="notes" rows="5" placeholder="What do you expect to happen?">' +
      esc(lab.notes) +
      '</textarea></label>' +
      row(
        action('capture', 'Record reading', 'NotebookPen') +
          action('check', 'Check circuit', 'Check'),
      ) +
      '<p id="verdict"></p>' +
      (lab.lesson === 8
        ? row(
            ['Broken lead', 'Open fuse', 'Bypass']
              .map((s, i) => action('diagnose:' + i, s))
              .join(''),
          )
        : '') +
      '<details ' +
      (reveal ? 'open' : '') +
      '><summary>Explanation</summary><p>' +
      l[3] +
      '</p></details>',
  )
}
function settings() {
  open(
    'Lab settings',
    row(
      B(
        'real',
        'Activity',
        lab.real ? 'Real components' : 'Ideal components',
        '',
        'soft active',
      ) +
        action('contrast', 'High contrast', 'Contrast') +
        action('reduce', reduced ? 'Motion off' : 'Motion on', 'Move') +
        action('sound', quiet ? 'Muted' : 'Sound on', 'Volume2'),
    ) +
      '<p>Real mode uses 0.2 Ω per cell, 0.05 Ω current shunts and 10 MΩ voltage inputs. These values are illustrative. Faults are virtual only.</p><p>Arrows follow positive current. Minus signs move the other way in metal. Marker rate is illustrative, capped at 5 A. Stationary charges have no drift.</p><h3>Controls</h3><p>Tap or drag a part from the tray. Select two posts to wire them. Tap the blade to switch. Drag a probe by its handle. Select a wire for bends, a junction or a series meter.</p><p>Tab and Enter operate parts, tips and posts. Use arrows to move a selected part or dial. Escape cancels. Delete removes. Ctrl Z undoes.</p>' +
      row(
        action('connections', 'Connections', 'List') +
          action('key', 'Symbol key', 'CircuitBoard') +
          action('update', 'Check for update', 'RefreshCw'),
      ),
  )
}
function connect(a: string, b: string, bends: Point[] = []) {
  if (a !== b) lab.wires.push({ id: uid(), a, b, bends })
}
function unlink(p: Part) {
  const pins = ports(p)
  lab.wires = lab.wires.filter(
    (w) => !pins.includes(w.a) && !pins.includes(w.b),
  )
  for (const q of lab.parts)
    q.tips = q.tips.map((t) => (pins.includes(t) ? '' : t))
  p.tips = ['', '']
}
function remove(rejoin = false) {
  const p = selected()
  edit(() => {
    if (p) {
      if (rejoin) connect(p.tips[0], p.tips[1])
      unlink(p)
      lab.parts = lab.parts.filter((q) => q !== p)
    } else lab.wires = lab.wires.filter((w) => w.id !== sel)
    sel = ''
    panel = false
  })
}
function splitWire(w: Wire, t: Point, port?: string, m?: Part) {
  lab.wires = lab.wires.filter((q) => q !== w)
  if (m) {
    // Preserve a finite lead in series by terminating it at a new contact.
    if (w.physical) {
      const contact = part('junction', uid(), t.x + 115, t.y)
      lab.parts.push(contact)
      const old = w.b
      w.b = ports(contact)[0]
      lab.wires.push(w)
      m.mode = m.jack = 'A'
      m.com = true
      m.tips = [w.b, old]
      return
    }
    m.mode = m.jack = 'A'
    m.com = true
    m.tips = [w.a, w.b]
    return
  }
  if (!port) {
    const j = part('junction', uid(), t.x, t.y)
    lab.parts.push(j)
    port = ports(j)[0]
  }
  const ps = [map[w.a], ...w.bends, map[w.b]]
  let best = Infinity,
    k = 0
  ps.slice(1).forEach((b, i) => {
    const a = ps[i],
      q = distance(t, a) + distance(t, b) - distance(a, b)
    if (q < best) {
      best = q
      k = i
    }
  })
  connect(w.a, port, w.bends.slice(0, k))
  connect(port, w.b, w.bends.slice(k))
  if (w.physical) {
    const [a, b] = lab.wires.slice(-2),
      h = w.physical
    const x = linkedLength(lab, a),
      y = linkedLength(lab, b)
    for (const [piece, f] of [
      [a, x / (x + y)],
      [b, y / (x + y)],
    ] as const)
      piece.physical = {
        ...h,
        metres: h.metres * f,
        C: h.C * f,
        cooling: h.cooling * f,
        energy: h.energy * f,
      }
  }
}
function midway(w: Wire) {
  const path = $<SVGPathElement>('[data-wire="' + w.id + '"] .wire')
  const { x, y } = path.getPointAtLength(path.getTotalLength() / 2)
  return { x, y }
}
function place(kind: Kind, t?: Point, w?: Wire) {
  const c = { ...cam() }
  if (mobile() && tray) c.y -= ($('#tray').clientHeight * 0.5) / zoom()
  if (!t) {
    t = { x: c.x, y: c.y }
    for (let j = 0; j < 40 && lab.parts.some((p) => distance(p, t!) < 142); j++)
      t = {
        x: c.x + Math.cos(j * 2.4) * Math.sqrt(j) * 68,
        y: c.y + Math.sin(j * 2.4) * Math.sqrt(j) * 40,
      }
  }
  const p = part(kind, uid(), t.x, t.y)
  lab.parts.push(p)
  if (w) {
    if (kind === 'junction') splitWire(w, t, ports(p)[0])
    if (kind === 'ammeter') splitWire(w, t, undefined, p)
  }
  if (!panel || (w && w.id === sel && !wire(sel))) sel = p.id
  return p
}
function pick(id: string) {
  if (!immersed) teaching = false
  if (immersed) {
    sel = id
    scene()
    return
  }
  sel = id
  trace = ''
  panel = !!id
  if (mobile() && panel) tray = false
  chrome()
  scene()
  if (panel && mobile()) centre()
}
function record() {
  if (locked()) {
    guide()
    return
  }
  const p =
    lab.lesson === 3 ? get('load') : selected() || get('load') || lab.parts[0]
  if (!p) return
  const s = sample(p)
  captures.push(s)
  if (lab.lesson === 3) quantity = 5
  lab.notes +=
    (lab.notes ? '\n' : '') +
    s.t.toFixed(1) +
    ' s → ' +
    p.id +
    '  ' +
    fmt(s.v) +
    ' V, ' +
    fmt(s.i) +
    ' A, ' +
    fmt(s.p) +
    ' W, ' +
    fmt(s.temp) +
    ' °C' +
    lab.parts
      .filter(meter)
      .map((m) => ' · ' + display(m, n).text)
      .join('')
  if ($('#notes')) $<HTMLTextAreaElement>('#notes').value = lab.notes
  persist()
  toast('Observation recorded')
}
function mode(p: Part, j: number) {
  edit(() => {
    p.mode = modes[j]
    p.hold = ''
    p.min = p.max = null
    p.range = 0
    p.record = false
    p.over = 0
  })
  tone(510, 0.025)
}
function download(file: string, data: Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(data)
  link.download = file
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
async function png() {
  const svg = board.cloneNode(true) as SVGSVGElement
  svg.setAttribute('width', String(board.clientWidth))
  svg.setAttribute('height', String(board.clientHeight))
  svg.setAttribute('font-family', 'Arial')
  svg.querySelectorAll('#ghost,#handles,#flow').forEach((e) => e.remove())
  for (const img of svg.querySelectorAll('image')) {
    const r = await fetch(img.getAttribute('href')!),
      buf = new Uint8Array(await r.arrayBuffer())
    img.setAttribute(
      'href',
      'data:image/webp;base64,' +
        btoa(Array.from(buf, (b) => String.fromCharCode(b)).join('')),
    )
  }
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml',
  })
  const im = new Image()
  im.src = URL.createObjectURL(blob)
  await im.decode()
  const c = document.createElement('canvas')
  c.width = im.width * 2
  c.height = im.height * 2
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fcf9f3'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(im, 0, 0, c.width, c.height)
  URL.revokeObjectURL(im.src)
  c.toBlob((b) => {
    if (b) download('circuit.png', b)
  })
}
function pathTrace(w: Wire) {
  const edges = n.edges.filter((b) => b.id !== w.id),
    seen = new Set([w.a])
  function visit(t: string): string[] | undefined {
    if (t === w.b) return []
    for (const b of edges) {
      if (t !== b.a && t !== b.b) continue
      const q = t === b.a ? b.b : b.a
      if (seen.has(q)) continue
      seen.add(q)
      const result = visit(q)
      if (result) return [b.id, ...result]
    }
  }
  const result = visit(w.a)
  if (!result) toast('No complete return path')
  return [w.id, ...(result || [])].join(' ')
}
function act(key: string) {
  const [a, arg, b] = key.split(':'),
    j = Number(arg),
    p = selected()!,
    w = wire(sel)!
  if (a === 'law') {
    lawAction(arg)
    return
  }
  if (a === 'lab') {
    setInstrument(arg, p, w)
    return
  }
  if (a === 'x') {
    expandAction(arg, b, p)
    return
  }
  switch (a) {
    case 'close':
      {
        if (locked() && $('#answer')) {
          expandAction('reveal', '', p)
          return
        }
        const ref = $('#modal .reader') && p ? p.id : ''
        modal.close()
        if (ref) $('[data-part="' + ref + '"]')?.focus({ preventScroll: true })
      }
      return
    case 'depth':
      if (lab.law) teaching = true
      depth = j
      panel = j > 0
      if (panel && !sel) sel = get('load')?.id || lab.parts[0]?.id || ''
      if (mobile()) tray = false
      break
    case 'tray':
      tray = !tray
      if (mobile()) panel = false
      break
    case 'panel':
      panel = !panel
      if (mobile()) tray = false
      break
    case 'view':
      diagram = !!j
      break
    case 'flow':
      electron = !!j
      chrome()
      drawFlow()
      live()
      return
    case 'eye':
      showFlow = !showFlow
      chrome()
      drawFlow()
      live()
      return
    case 'undo':
      restore(undo, redo)
      return
    case 'redo':
      restore(redo, undo)
      return
    case 'reset':
      if (lab.law) {
        launchTrial()
        return
      }
      load(parse(base), variant)
      return
    case 'blank':
      load(preset(-1))
      return
    case 'centre':
      centre()
      return
    case 'enterFull':
      sessionStorage.setItem('exit31', 'yes')
      modal.close()
      immerse()
      return
    case 'leave':
    case 'immerse':
      immerse()
      return
    case 'fit':
      fit()
      return
    case 'in':
    case 'out':
      zoomBy(a === 'in' ? 1.2 : 1 / 1.2)
      return
    case 'pause':
      paused = !paused
      animateFlow()
      chrome()
      live()
      return
    case 'step':
      paused = true
      advance()
      chrome()
      animateFlow()
      live()
      return
    case 'speed':
      acUI.slow = false
      speed = speed === 1 ? 2 : speed === 2 ? 5 : speed === 5 ? 0.2 : 1
      break
    case 'hint':
      open(
        'A hint',
        '<p>' +
          lessons[lab.lesson][2] +
          '</p>' +
          action('guide', 'Open investigation'),
      )
      return
    case 'lessons':
      open(
        'Investigations',
        '<p>Choose an editable experiment. Undo returns to your previous circuit.</p>' +
          '<button class="lesson" data-action="law:start"><b>19</b>Ohm’s law · live lab ' +
          icon('ChartLine') +
          '</button>' +
          lessons
            .map(
              (l, i) =>
                '<button class="lesson" data-action="preset:' +
                i +
                ':0"><b>' +
                (i < 9 ? '0' : '') +
                (i + 1) +
                '</b>' +
                l[0] +
                icon('ChevronRight') +
                '</button>',
            )
            .join('') +
          action('blank', 'Blank bench', 'Plus'),
      )
      return
    case 'preset':
      load(arrange(preset(j, +b, j === lab.lesson ? lab.seed : undefined)), +b)
      return
    case 'guide':
      guide()
      return
    case 'replay':
      load(
        preset(
          lab.lesson,
          0,
          Math.max(
            0,
            Math.floor(Number($<HTMLInputElement>('#seed').value) || 0),
          ),
        ),
      )
      return
    case 'diagnose':
      put(
        '#verdict',
        !lab.notes.includes('→') ||
          !lab.parts.some((q) => meter(q) && isFinite(n.read[q.id]))
          ? 'Record a supporting measurement first.'
          : lab.seed % 3 === j
            ? 'Diagnosis matches the starting fault.'
            : 'Check the voltage across another part.',
      )
      return
    case 'check':
      put(
        '#verdict',
        check(lab, n)
          ? 'Relationship observed. Explain the reading in your notes.'
          : lessons[lab.lesson][2],
      )
      return
    case 'settings':
      settings()
      return
    case 'files':
      open(
        'Experiments',
        '<p>The current bench saves on this device. Export JSON to share or reopen it.</p>' +
          row(
            action('save', 'Save JSON', 'Save') +
              action('import', 'Open JSON', 'Upload') +
              action('png', 'Circuit PNG', 'FileImage') +
              action('csv', 'CSV readings', 'ChartLine') +
              action('blank', 'Blank bench', 'Plus'),
          ),
      )
      return
    case 'save':
      download(
        'experiment.json',
        new Blob([snapshot()], { type: 'application/json' }),
      )
      return
    case 'import':
      $('#file').click()
      return
    case 'png':
      modal.close()
      png().catch(() => toast('Could not render export'))
      return
    case 'csv':
      download(
        'readings.csv',
        new Blob(
          [
            [
              'time_s,part,current_A,voltage_V,power_W,energy_J,temperature_K',
              ...[...history, ...captures].map((r) =>
                [r.t, r.id, r.i, r.v, r.p, r.e, r.temp + 273.15].join(','),
              ),
            ].join('\n'),
          ],
          { type: 'text/csv' },
        ),
      )
      return
    case 'real':
      edit(() => (lab.real = !lab.real))
      if (modal.open) settings()
      return
    case 'contrast':
      document.body.classList.toggle('contrast')
      return
    case 'reduce':
      reduced = !reduced
      document.body.classList.toggle('still', reduced)
      settings()
      return
    case 'sound':
      quiet = !quiet
      if (!quiet) {
        audio ??= new AudioContext()
        audio.resume()
        tone()
      }
      if (modal.open) settings()
      else drawPanel()
      return
    case 'connections':
      open(
        'Connections',
        lab.wires
          .map((w) => action('select:' + w.id, w.a + ' ↔ ' + w.b))
          .join(' ') +
          '<p>' +
          lab.parts
            .map(
              (p) =>
                p.id +
                ' · ' +
                name(p) +
                ' ' +
                (meter(p)
                  ? p.tips.map((t) => t || 'free').join(' / ')
                  : ports(p).join(', ')),
            )
            .join('<br>') +
          '</p>',
      )
      return
    case 'select':
      modal.close()
      pick(arg)
      return
    case 'key':
      open(
        'Symbol key',
        (['cell', 'lamp', 'switch', 'resistor', 'coil'] as Kind[])
          .map((k) =>
            row(
              '<svg width="140" height="64" viewBox="-86 -40 172 80">' +
                symbol(part(k, 'key')) +
                '</svg>' +
                catalogue[k][0],
            ),
          )
          .join('') +
          '<p>Long plate + · A ammeter · V voltmeter · solid dot junction. A gap at a crossing means the wires are insulated.</p>',
      )
      return
    case 'update':
      navigator.serviceWorker
        ?.getRegistration()
        .then(async (r) => {
          await r?.update()
          await r?.waiting?.postMessage('activate')
          setTimeout(() => location.reload(), 450)
        })
        .catch(() => toast('Update unavailable offline'))
      return
    case 'rotate':
      if (p && !meter(p)) edit(() => (p.angle = (p.angle + 90) % 360))
      return
    case 'copy':
      if (p)
        edit(() => {
          const q = structuredClone(p)
          q.id = uid()
          q.x += 70
          q.y += 90
          q.tips = ['', '']
          q.free = part(q.kind, q.id, q.x, q.y).free
          lab.parts.push(q)
          sel = q.id
        })
      return
    case 'delete':
      if (p && meter(p) && p.mode === 'A' && p.tips.every(Boolean)) {
        open(
          'Remove meter',
          row(
            action('rejoin', 'Rejoin wire') + action('discard', 'Leave open'),
          ),
        )
        return
      }
      if (w || p) remove()
      return
    case 'rejoin':
    case 'discard':
      modal.close()
      remove(a === 'rejoin')
      return
    case 'unplug':
      if (w) remove()
      else if (p) edit(() => unlink(p))
      return
    case 'pin':
      if (p) edit(() => (p.pin = !p.pin))
      else if (w) toast('Branch current ' + fmt(n.amps[w.id]) + ' A')
      return
    case 'node':
      trace = lab.wires
        .filter((q) => n.node(q.a) === n.node(w.a))
        .map((q) => q.id)
        .join(' ')
      break
    case 'trace':
      trace = pathTrace(w)
      break
    case 'bend':
      edit(() => w.bends.push(midway(w)))
      return
    case 'straighten':
      edit(() => (w.bends = []))
      return
    case 'junction':
      edit(() => {
        splitWire(w, midway(w))
        sel = lab.parts.at(-1)!.id
      })
      return
    case 'insert':
      edit(() => {
        sel = place('ammeter', midway(w), w).id
      })
      return
    case 'moveEnd':
      join = arg
      toast('Select a new terminal')
      return
    case 'expand':
      edit(() => {
        const cells = Array.from({ length: p.cells }, (_, i) => ({
          ...part(
            'cell',
            uid(),
            p.x + (i % 4) * 145,
            p.y + Math.floor(i / 4) * 135,
          ),
          angle: p.angle,
          rev: p.rev,
          value: p.value / p.cells,
          finite: p.finite,
          used: p.used,
          capacity: p.capacity,
          empty: p.empty,
          delivered: p.delivered / p.cells,
          energy: p.energy / p.cells,
        }))
        const remap = (t: string) =>
          t === p.id + '.A'
            ? cells[0].id + '.A'
            : t === p.id + '.B'
              ? cells.at(-1)!.id + '.B'
              : t
        for (const w of lab.wires) {
          w.a = remap(w.a)
          w.b = remap(w.b)
        }
        for (const q of lab.parts) q.tips = q.tips.map(remap)
        lab.parts.splice(lab.parts.indexOf(p), 1, ...cells)
        cells
          .slice(1)
          .forEach((q, i) => connect(cells[i].id + '.B', q.id + '.A'))
        sel = cells[0].id
      })
      return
    case 'reverse':
      edit(() => (p.rev = !p.rev))
      return
    case 'core':
    case 'linked':
      edit(() => (p[a] = !p[a]))
      return
    case 'bg':
      compass.bg = !compass.bg
      break
    case 'bulb':
      edit(() => {
        p.kind = p.kind === 'lamp' ? 'filament' : 'lamp'
        p.temp = 25
      })
      return
    case 'toggle':
      edit(() => (p.on = !p.on))
      return
    case 'replace': {
      const q = structuredClone(lab)
      const f = q.parts.find((t) => t.id === sel)!
      f.trip = false
      const r = solve(q)
      if (
        r.errors.length ||
        Math.abs(r.rms[sel] || r.amps[sel] || 0) > (meter(p) ? 10 : p.value) ||
        (meter(p) && p.tips.every(Boolean))
      ) {
        toast('Lift a tip or remove the overload first')
        return
      }
      edit(() => {
        p.trip = false
        if (p.melt) {
          p.dose = 0
          p.temp = 25
          p.energy = 0
        }
        p.reason = ''
        p.over = 0
      })
      return
    }
    case 'mode':
      mode(p, j)
      return
    case 'hold':
      edit(() => (p.hold = p.hold ? '' : display(p, n).raw))
      return
    case 'record':
      edit(() => {
        p.record = !p.record
        if (p.record) p.min = p.max = null
      })
      return
    case 'clear':
      edit(() => {
        p.min = p.max = null
        p.record = false
      })
      return
    case 'range':
      edit(() => (p.range = ranges(p)[ranges(p).indexOf(p.range) + 1] || 0))
      return
    case 'jack':
      edit(() => (p.jack = p.jack === 'A' ? 'V' : 'A'))
      return
    case 'com':
      edit(() => (p.com = !p.com))
      return
    case 'tip':
      probe = p.id + '-' + j
      first = ''
      if (mobile()) {
        panel = false
        chrome()
      }
      live()
      return
    case 'release':
      edit(() => (p.tips[j] = ''))
      return
    case 'swap':
      edit(() => p.tips.reverse())
      return
    case 'dock':
      dock = !dock
      break
    case 'history':
      history = []
      captures = []
      lastSample = 0
      lab.time = 0
      drift.clear()
      for (const q of lab.parts) {
        q.delivered = 0
        q.copperHeat = 0
        q.energy = 0
        q.temp = 25
      }
      n = solve(lab)
      break
    case 'capture':
      record()
      live()
      return
  }
  chrome()
  scene()
}
function attach(t: string) {
  if (probe) {
    const [id, i] = probe.split('-')
    edit(() => (get(id)!.tips[+i] = t))
  } else if (join && wire(sel)) {
    const w = wire(sel)!
    if (t !== (join === 'a' ? w.b : w.a)) edit(() => (w[join as 'a' | 'b'] = t))
  } else if (first && first !== t) edit(() => connect(first, t))
  else {
    first = first === t ? '' : t
    scene()
  }
}
function tap(target: Element) {
  const band = target.closest('.stripe')
  if (band && band.getAttribute('fill') !== 'transparent') {
    const id = band.closest('[data-part]')?.getAttribute('data-part')
    const q = id ? get(id) : selected()
    if (
      q?.kind === 'resistor' &&
      !q.mystery &&
      !locked() &&
      (!id || (sel === id && panel))
    ) {
      if (id) pick(id)
      stripe = Array.from(band.parentNode!.querySelectorAll('.stripe')).indexOf(
        band,
      )
      open('Read bands', reader(q, stripe))
      return
    }
  }
  const el = target.closest<HTMLElement>(
    '[data-action],[data-mode],[data-jack],[data-kind],[data-tip],[data-port],[data-wire],[data-part],[data-plug]',
  )
  if (!el) {
    if (board.contains(target)) {
      first = probe = join = ''
      pick('')
    }
    return
  }
  const d = el.dataset,
    id = el.closest<HTMLElement>('[data-part]')?.dataset.part
  if (id) sel = id
  if (d.action) act(d.action)
  else if (d.kind) edit(() => place(d.kind as Kind))
  else if (d.port) attach(d.port)
  else if (d.tip) {
    probe = d.tip
    first = ''
    live()
    toast('Choose a contact or drag the probe')
  } else if (d.wire) pick(d.wire)
  else if (d.mode) act('mode:' + d.mode)
  else if (d.jack) {
    const p = selected()!
    if (p.kind === 'dmm')
      edit(() => {
        if (d.jack === '1') p.com = !p.com
        else p.jack = d.jack === '0' ? 'A' : 'V'
      })
  } else if (id) {
    const p = get(id)!
    if (p.kind === 'switch' || p.kind === 'change') {
      if (
        target.tagName === 'text' ||
        (target.tagName === 'rect' && target.getAttribute('y') === '-15')
      )
        pick(id)
      else edit(() => (p.on = !p.on))
    } else pick(id)
  }
}
let fieldMoving = false
function moveCompass(x: number, y: number) {
  const r = Math.hypot(x, y) || 1,
    k = Math.max(5, Math.min(105, r)) / r
  compass.x = x * k || (!y ? 5 : 0)
  compass.y = y * k
  const p = selected()!
  html('#field', field(p, n.amps[p.id] ?? 0))
}
let moving = false,
  cancelDrag = () => {},
  blocked = -1
const touches = new Map<number, Point>()
function outside(e: PointerEvent) {
  const r = board.getBoundingClientRect()
  return (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
}
function hitWire(t: Point) {
  const q = new DOMPoint(t.x, t.y)
  return lab.wires.find((w) =>
    $<SVGPathElement>(
      '[data-wire="' + w.id + '"] path:nth-child(2)',
    )?.isPointInStroke(q),
  )
}
function updatePosition(p: Part) {
  map = anchors(lab)
  if (magnetic(p) || p.kind === 'straight' || p.kind === 'coil')
    redrawPhysics(lab, n, reduced)
  $('[data-part="' + p.id + '"]').setAttribute(
    'transform',
    'translate(' + xy(p) + ')',
  )
  for (const t of ports(p))
    $('[data-port="' + t + '"]').setAttribute(
      'transform',
      'translate(' + xy(map[t]) + ')',
    )
  for (const w of lab.wires)
    if ([w.a, w.b].some((t) => t.startsWith(p.id + '.'))) updateWire(w)
  for (const m of lab.parts.filter(meter))
    for (const i of [0, 1])
      if (m === p || m.tips[i].startsWith(p.id + '.'))
        $('[data-lead="' + m.id + '-' + i + '"]').outerHTML = lead(
          m,
          i,
          map,
          diagram,
        )
}
function updateWire(w: Wire) {
  const d = pathFor(w)
  document
    .querySelectorAll('[data-wire="' + w.id + '"] path')
    .forEach((el) => el.setAttribute('d', d))
  const track = tracks.find((t) => t.id === w.id)
  if (track) track.len = track.path.getTotalLength()
  const row = dense.find((t) => t.id === w.id)
  if (row) {
    const pts = [map[w.a], ...w.bends, map[w.b]]
    row.points = []
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1],
        b = pts[j],
        k = Math.min(1024, Math.max(1, Math.ceil(distance(a, b) / 3))),
        angle = Math.atan2(b.y - a.y, b.x - a.x)
      for (let i = 0; i < k; i++)
        row.points.push({
          x: a.x + ((b.x - a.x) * i) / k,
          y: a.y + ((b.y - a.y) * i) / k,
          angle,
        })
    }
    cache.delete(w.id)
  }
}
modal.addEventListener('cancel', () => {
  if (locked() && $('#answer')) edit(reveal)
})
document.addEventListener('pointermove', (e) => {
  const node = (e.target as Element).closest('#graph svg')
  if (!node) return
  const bounds = node.getBoundingClientRect(),
    f = Math.max(
      0,
      Math.min(1, (((e.clientX - bounds.x) * 260) / bounds.width - 50) / 191),
    )
  const pts = history.filter((r) => r.id === sel),
    pt = pts[Math.round(f * (pts.length - 1))]
  if (pt)
    put(
      '#cursor',
      fmt(pt.t) +
        ' s · ' +
        fmt(pt.p) +
        ' W · ' +
        fmt(pt.e) +
        ' J · ' +
        fmt(pt.temp) +
        ' °C',
    )
})
function pointer(e: PointerEvent) {
  blocked = -1
  if (e.button !== 0 || modal.open) return
  const target = e.target as Element,
    fieldEl = target.closest('#compass') as SVGSVGElement | null
  if (fieldEl) {
    const box = $('#field'),
      inv = fieldEl.getScreenCTM()!.inverse()
    box.setPointerCapture(e.pointerId)
    fieldMoving = true
    const move = (ev: PointerEvent) => {
      const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(inv)
      moveCompass(q.x, q.y)
    }
    box.onpointermove = move
    box.onlostpointercapture = () => {
      fieldMoving = false
      box.onpointermove = null
    }
    move(e)
    return
  }
  const tile = target.closest<HTMLElement>('[data-kind]'),
    kind = tile?.dataset.kind as Kind
  if (!board.contains(target) && !tile) return
  if (tile && e.pointerType === 'touch' && Math.abs(e.width) > 60) return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (moving) return
  const data =
    (!space &&
      target.closest<HTMLElement>(
        '[data-spin],[data-tip],[data-port],[data-plug],[data-end],[data-bend],[data-dial],[data-action],[data-mode],[data-jack],[data-part],[data-wire]',
      )?.dataset) ||
    {}
  const terminalEnd = data.end as 'a' | 'b' | undefined
  const term = terminalEnd
      ? wire(sel)![terminalEnd === 'a' ? 'b' : 'a']
      : data.port,
    tip = data.tip,
    plugId = data.plug,
    mid = (tip || plugId || '').split('-'),
    m = get(mid[0]),
    which = Number(mid[1])
  const p = space
    ? undefined
    : get(
        data.part ||
          target.closest<HTMLElement>('[data-part]')?.dataset.part ||
          '',
      )
  const begin = point(e),
    saved = snapshot(),
    old = { ...cam() },
    pos = p && { x: p.x, y: p.y },
    pan = !Object.keys(data).length && !tile
  const push = p?.kind === 'push'
  if (push) {
    p.on = true
    refresh(false)
  }
  let dragged = false,
    contact = '',
    last: PointerEvent = e,
    frame = 0,
    candidate = -1,
    pinch = 0,
    dropped: Wire | undefined,
    splitPort = '',
    socket = -1
  const holder = tile || board
  holder.setPointerCapture(e.pointerId)
  moving = true
  function paint() {
    frame = 0
    const ev = last
    if (moving && dragged && !pan && !outside(ev)) {
      const r = board.getBoundingClientRect(),
        edge = (x: number, a: number, b: number) =>
          x < a + 26 ? -6 : x > b - 26 ? 6 : 0
      const dx = edge(ev.clientX, r.left, r.right),
        dy = edge(ev.clientY, r.top, r.bottom)
      if (dx || dy) {
        cam().x += dx / zoom()
        cam().y += dy / zoom()
        camera()
        frame = requestAnimationFrame(paint)
      }
    }
    const t = point(ev),
      z = zoom(),
      rad = ev.pointerType === 'touch' ? 27 : 18
    if (!dragged) return
    if (pan) {
      if (touches.size === 2) {
        const [a, b] = [...touches.values()],
          d = distance(a, b)
        if (pinch)
          zoomBy(
            d / pinch,
            point({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }),
          )
        pinch = d
        return
      }
      if (pinch) return
      cam().x = old.x - (ev.clientX - e.clientX) / z
      cam().y = old.y - (ev.clientY - e.clientY) / z
      camera()
      return
    }
    if (data.spin && p) {
      const angle =
        (Math.round((Math.atan2(t.y - p.y, t.x - p.x) * 2) / Math.PI) + 1) * 90
      p.angle = (angle + 360) % 360
      $('[data-part="' + p.id + '"] > g').setAttribute(
        'transform',
        'rotate(' + p.angle + ')',
      )
      redrawPhysics(lab, n, reduced)
      return
    }
    if (term || tip) {
      const nearest = Object.keys(map)
        .filter((k) => k !== term)
        .sort((a, b) => distance(map[a], t) - distance(map[b], t))[0]
      const near = nearest ? distance(map[nearest], t) * z : Infinity
      const keep = contact ? distance(t, map[contact]) * z : Infinity
      contact =
        keep <= rad + 8 && near + 4 >= keep
          ? contact
          : near <= rad
            ? nearest
            : ''
      document
        .querySelectorAll('.terminal')
        .forEach((el) =>
          el.classList.toggle(
            'target',
            el.getAttribute('data-port') === contact,
          ),
        )
      const dest = map[contact] || t
      let caption = contact ? contact + ' · node ' + n.node(contact) : ''
      if (term)
        html(
          '#ghost',
          '<path d="M' +
            xy(map[term]) +
            'L' +
            xy(dest) +
            '" stroke="#126862" fill="none" stroke-dasharray="8 5" stroke-width="5"/>',
        )
      if (m && tip) {
        $('[data-lead="' + tip + '"]').outerHTML = lead(
          m,
          which,
          map,
          diagram,
          dest,
        )
        if (contact) {
          const q = structuredClone(lab),
            r = q.parts.find((p) => p.id === m.id)!
          r.tips[which] = contact
          const temp = solve(q)
          if (Number.isFinite(temp.read[m.id]))
            caption += ' · Preview ' + display({ ...r, hold: '' }, temp).text
        }
      }
      const preview = $('#preview')
      preview.textContent = caption
      preview.style.left = ev.clientX + 'px'
      preview.style.top = ev.clientY - 60 + 'px'
    } else if (plugId && m) {
      socket =
        [0, 1, 2].find(
          (i) =>
            distance(t, {
              x: m.x + (i - 1) * 64,
              y: m.y + (m.kind === 'dmm' ? 137 : 40),
            }) *
              z <
            24,
        ) ?? -1
      $('[data-lead="' + plugId + '"]').outerHTML = lead(
        m,
        which,
        map,
        diagram,
        undefined,
        t,
      )
    } else if (data.dial && p) {
      const angle = (Math.atan2(t.x - p.x, p.y + 56 - t.y) * 180) / Math.PI
      candidate = dialAngles.reduce(
        (best, a, i) =>
          Math.abs(angle - a) < Math.abs(angle - dialAngles[best]) ? i : best,
        0,
      )
      const needle = $<SVGElement>('[data-part="' + p.id + '"] .needle')
      needle.style.transform = 'rotate(' + dialAngles[candidate] + 'deg)'
    } else if (data.bend) {
      const w = wire(sel)!
      w.bends[+data.bend] = t
      updateWire(w)
      const handle = $('[data-bend="' + data.bend + '"]')
      handle.setAttribute('cx', String(t.x))
      handle.setAttribute('cy', String(t.y))
    } else if (kind || (p && pos)) {
      dropped = undefined
      splitPort = ''
      if (p && pos) {
        p.x = pos.x + t.x - begin.x
        p.y = pos.y + t.y - begin.y
        updatePosition(p)
      }
      const k = kind || p!.kind
      if (k === 'junction' || k === 'ammeter') dropped = hitWire(p || t)
      else if (p)
        for (const pin of ports(p)) {
          const w = hitWire(map[pin])
          if (w && ![w.a, w.b].some((a) => a.startsWith(p.id + '.'))) {
            dropped = w
            splitPort = pin
            break
          }
        }
      html(
        '#ghost',
        (kind
          ? '<g opacity=".8" transform="translate(' +
            xy(t) +
            ')">' +
            (meter(part(kind, 'g'))
              ? label(catalogue[kind][0])
              : body(part(kind, 'g'), diagram)) +
            '</g>'
          : '') +
          (dropped
            ? label(
                k === 'ammeter' ? 'Insert in series' : 'Join wire?',
                t.x,
                t.y - 64,
                18,
                '#126862',
              )
            : ''),
      )
    }
  }
  function track(ev: PointerEvent) {
    if (!touches.has(ev.pointerId)) return
    touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    if (ev.pointerId !== e.pointerId && (!pan || touches.size < 2)) return
    if (
      !dragged &&
      Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4
    )
      return
    dragged = true
    last = ev
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function finish(ev?: PointerEvent) {
    if (ev && ev.pointerId !== e.pointerId) return
    if (!moving) return
    moving = false
    cancelDrag = () => {}
    window.removeEventListener('pointermove', track)
    window.removeEventListener('pointerup', finish)
    holder.removeEventListener('lostpointercapture', abort)
    holder.removeEventListener('pointercancel', abort)
    cancelAnimationFrame(frame)
    if (ev && dragged) {
      last = ev
      paint()
    }
    touches.clear()
    put('#preview', '')
    blocked = e.pointerId
    if (push) {
      p.on = false
      refresh()
      return
    }
    if (!ev || (dragged && outside(ev))) {
      const prior: Lab = JSON.parse(saved)
      if (p) {
        const original = prior.parts.find((q) => q.id === p.id)
        if (original)
          Object.assign(p, {
            x: original.x,
            y: original.y,
            angle: original.angle,
          })
      }
      if (data.bend && wire(sel))
        wire(sel)!.bends = prior.wires.find((w) => w.id === sel)!.bends
      Object.assign(cam(), old)
      if (pan) camera()
      else scene()
      return
    }
    if (!dragged) {
      if (!space) tap(target)
      return
    }
    if (pan) return
    if (term && contact) {
      if (terminalEnd) wire(sel)![terminalEnd] = contact
      else connect(term, contact)
    }
    if (m && tip) {
      if (contact) m.tips[which] = contact
      else {
        m.free[which] = point(ev)
        m.tips[which] = ''
      }
    }
    if (m && plugId && !diagram) {
      if (which === 1) m.com = socket === 1
      else m.jack = socket === 2 ? 'V' : socket === 0 ? 'A' : ''
    }
    if (data.dial && p && candidate >= 0) {
      sel = p.id
      mode(p, candidate)
      return
    }
    if (kind) place(kind, point(ev), dropped)
    if (p && dropped) {
      if (p.kind === 'ammeter') splitWire(dropped, p, undefined, p)
      else if (p.kind === 'junction') splitWire(dropped, p, ports(p)[0])
      else if (
        splitPort &&
        confirm('Split this wire and join ' + splitPort + '?')
      )
        splitWire(dropped, map[splitPort], splitPort)
    }
    commit(saved)
    if (contact) put('#sr', 'Connected · ' + contact)
    if (p && !reduced)
      $('[data-part="' + p.id + '"]')?.animate(
        [{ opacity: 0.78 }, { opacity: 1 }],
        120,
      )
  }
  function abort() {
    finish()
  }
  cancelDrag = abort
  window.addEventListener('pointermove', track)
  window.addEventListener('pointerup', finish)
  holder.addEventListener('lostpointercapture', abort)
  holder.addEventListener('pointercancel', abort)
}
document.addEventListener('pointerdown', pointer)
window.addEventListener('pointerup', (e) => touches.delete(e.pointerId))
window.addEventListener('blur', () => {
  space = false
  cancelDrag()
  stopRepeat()
})
document.addEventListener('click', (e) => {
  if (
    e.detail &&
    blocked >= 0 &&
    ((e as PointerEvent).pointerId === blocked ||
      board.contains(e.target as Element) ||
      (e.target as Element).closest('[data-kind]'))
  ) {
    blocked = -1
    return
  }
  tap(e.target as Element)
})
board.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (!e.ctrlKey && (e.deltaX || e.shiftKey || Math.abs(e.deltaY) < 32)) {
      cam().x += (e.shiftKey ? e.deltaY : e.deltaX) / zoom()
      if (!e.shiftKey) cam().y += e.deltaY / zoom()
      camera()
    } else zoomBy(Math.exp(-e.deltaY * 0.0014), point(e))
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  const el = e.target as HTMLElement,
    d = el.dataset
  if (e.key === 'Escape') {
    if (held) {
      clearTimeout(repeat)
      held = 0
      cancelScrub()
      return
    }
    if (!modal.open && immersed) {
      cancelDrag()
      immerse()
      return
    }
    const cancelling = moving || scrub || first || probe || join
    if (!cancelling && !modal.open && (panel || (mobile() && tray))) {
      if (panel) panel = false
      else tray = false
      chrome()
      return
    }
    cancelScrub()
    if (modal.open) return
    cancelDrag()
    first = probe = join = ''
    scene()
    return
  }
  if (
    d.v3 === 'log' &&
    el instanceof HTMLInputElement &&
    ['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(e.key)
  ) {
    // A native single step can stay inside the preferred-value snap window.
    e.preventDefault()
    const direction = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : -1
    el.value = String(+el.value + direction * 0.02)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  if (modal.open || el.matches('input,textarea,select')) return
  if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    if (!e.repeat) immerse()
    return
  }
  if (
    e.code === 'Space' &&
    (el === document.body || el === (board as unknown as HTMLElement))
  ) {
    space = true
    e.preventDefault()
    return
  }
  if (e.key.toLowerCase() === 'i' && sel && !immersed) {
    pick(sel)
    return
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    act(e.shiftKey ? 'redo' : 'undo')
    return
  }
  if (e.key === 'Delete') act('delete')
  if (!board.contains(el) && el.id !== 'compass') return
  if (['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    tap(el)
    return
  }
  const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'),
    dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
  if (!dx && !dy) return
  e.preventDefault()
  if (el.id === 'compass') {
    moveCompass(compass.x + dx * 5, compass.y + dy * 5)
    $('#compass').focus()
    return
  }
  const id = el.closest<HTMLElement>('[data-part]')?.dataset.part,
    p = get(id || '')
  if (!p) return
  if (d.dial) {
    mode(p, Math.max(0, Math.min(4, modes.indexOf(p.mode) + dx - dy)))
    $('[data-part="' + id + '"] [data-dial]').focus()
  } else {
    edit(() => {
      p.x += dx * 10
      p.y += dy * 10
    })
    $('[data-part="' + id + '"]').focus()
  }
})
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'notes') {
    lab.notes = el.value
    persist()
  }
  if (el.type === 'range' && el.dataset.key) {
    const other = $<HTMLInputElement>(
      'input[type=number][data-key="' + el.dataset.key + '"]',
    )
    other.value = el.value
  }
})
document.addEventListener('change', async (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.key,
    p = selected()!,
    v = +el.value
  if (el.dataset.v3) {
    v3Input(el, el.dataset.v3)
    return
  }
  if (key) {
    if (!el.value || !el.validity.valid || !isFinite(v)) {
      toast('Enter a value within the shown limits')
      drawPanel()
      return
    }
    edit(() => Object.assign(p, { [key]: v }))
  }
  if (el.id === 'range') edit(() => (p.range = ranges(p)[v - 1] || 0))
  if (el.id === 'sample') edit(() => (p.sample = v))
  if (el.id === 'name') edit(() => (p.label = el.value))
  if (el.id === 'quantity') {
    quantity = v
    live()
  }
  if (el.id === 'file' && el.files?.[0]) {
    try {
      load(parse(await el.files[0].text()))
    } catch {
      modal.close()
      toast('Invalid file. Current circuit retained.')
    }
    el.value = ''
  }
})
const drift = new Map<string, number>()
function advance() {
  const dt =
    n.trace && acUI.slow ? Math.min(1, 0.5 / n.trace.frequency) / 60 : 1 / 60
  for (const w of lab.wires) {
    const i = n.amps[w.id]
    if (isFinite(i))
      drift.set(
        w.id,
        ((drift.get(w.id) || 0) +
          Math.sign(i) *
            (0.6 + 0.15 * Math.log10(1 + Math.abs(i) * 1e12)) *
            (n.trace && acUI.slow ? 1 / 60 : dt)) %
          1,
      )
  }
  const total = () =>
    lab.parts.filter((p) => p.trip || p.failed || p.empty).length
  const tripped = total(),
    prev = lab.events?.at(-1),
    previousBell = lab.parts.find((p) => p.kind === 'bell')?.strikes
  n = thermalStep(lab, n, dt)
  phase += dt
  if (lab.events?.at(-1)?.endsWith('· Strike') && lab.events.at(-1) !== prev)
    tone(1050, 0.04)
  if (
    previousBell !== undefined &&
    previousBell !== lab.parts.find((p) => p.kind === 'bell')?.strikes &&
    !reduced
  )
    for (const e of document.querySelectorAll('[data-hammer]'))
      e.animate(
        [{ filter: 'drop-shadow(0 0 9px #f49a26)' }, { filter: 'none' }],
        145,
      )
  if (tripped !== total()) {
    if (lab.parts.some((p) => p.empty)) {
      paused = true
      chrome()
    }
    persist()
    scene()
    if (!reduced)
      for (const p of lab.parts.filter(
        (p) => p.failed && lab.time - p.when < 0.02,
      ))
        $('[data-light="' + p.id + '"]')?.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          160,
        )
    if (panel) {
      drawPanel()
      if (selected()?.melt && $('.lab31.fold'))
        $<HTMLDetailsElement>('.lab31.fold').open = true
      live()
    }
  }
  if (lab.time - lastSample > 0.19999) {
    lastSample = lab.time
    history.push(...lab.parts.map(sample))
    if (history.length > 25000) history.splice(0, lab.parts.length)
  }
}
let last = 0,
  debt = 0,
  painted = 0
function frame(ms: number) {
  if (!paused && !locked() && !document.hidden) {
    debt += Math.min(0.1, (ms - (last || ms)) / 1000) * speed
    while (!paused && debt >= 1 / 60) {
      advance()
      debt -= 1 / 60
    }
    if (lab.parts.some((p) => p.kind === 'motor' || p.kind === 'bell'))
      redrawPhysics(lab, n, reduced, false)
    if ((!reduced || n.trace) && showFlow) animateFlow()
    if (ms - painted >= (n.trace && !rapid() ? 65 : 195)) {
      live()
      painted = ms
    }
  }
  last = ms
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => {
  last = 0
  if (document.hidden) {
    cancelDrag()
    stopRepeat()
    persist()
  }
})
function suspend() {
  last = 0
  space = false
  cancelDrag()
  stopRepeat()
  persist()
}
window.addEventListener('pagehide', suspend)
document.addEventListener('freeze', suspend)
for (const key of [
  'meter',
  'lamp',
  'battery',
  'switch',
  'coil',
  'red',
  'black',
  'fuse',
  'resistor',
  'dial',
]) {
  const img = new Image()
  img.onerror = () => {
    document.documentElement.classList.add('fallback')
    diagram = true
    refresh()
  }
  img.src = './kit/' + key + '.webp'
}
if (lab.law) {
  panel = true
  tray = false
}
drawTray()
refresh()
if (locked()) guide()
requestAnimationFrame(frame)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => toast('Offline cache unavailable'))
