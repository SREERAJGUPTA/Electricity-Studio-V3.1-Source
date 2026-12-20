import {
  type Lab,
  type Result,
  type Part,
  meter,
  source,
  magnetic,
  resistance,
  fmt,
  ports,
  sign,
  coilField,
} from './model'
import {
  bands,
  colors,
  pigments,
  exponent,
  tolerances,
  ohms,
  units,
  shift,
} from './bands'
import { interaction, vectorText } from './magnetism'
import { cost, seriesR } from './damage'
import { specimen, material, materials } from './materials'
import { body, esc } from './art'
import { equivalent } from './equivalent'
export const button = (id: string, title: string) =>
  '<button class="soft" data-action="x:' + id + '">' + title + '</button>'
export const choice = (key: string, labels: string[], value: number) =>
  '<select aria-label="' +
  key +
  '" data-v3="' +
  key +
  '">' +
  labels
    .map(
      (s, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === value ? 'selected' : '') +
        '>' +
        s +
        '</option>',
    )
    .join('') +
  '</select>'
const group = (title: string, body: string, open = false) =>
  '<details class="fold" ' +
  (open ? 'open' : '') +
  '><summary>' +
  title +
  '</summary>' +
  body +
  '</details>'
const number = (name: string, key: string, v: number, min = 0.001, max = 1e9) =>
  '<label>' +
  name +
  '<input type="number" data-v3="' +
  key +
  '" step="any" value="' +
  v +
  '" min="' +
  min +
  '" max="' +
  max +
  '"></label>'
export const preferred = [
  0.01, 0.1, 1, 4.7, 10, 22, 47, 100, 220, 237, 330, 470, 1000, 2200, 4700,
  10000, 47000, 100000, 1e6, 1e7, 1e8, 1e9,
]
export function resistanceControls(p: Part) {
  const unit = p.unit,
    log = Math.log10(p.value)
  return (
    '<div class="resedit"><label>Resistance' +
    choice('unit', units, unit) +
    '</label><div class="spin31"><button aria-label="Decrease resistance" data-stepohm="-1">−</button><input aria-label="Resistance value" type="number" step="any" min="' +
    shift(0.01, -3 * unit) +
    '" max="' +
    shift(1e9, -3 * unit) +
    '" data-v3="ohms" value="' +
    shift(p.value, -3 * unit) +
    '"><button aria-label="Increase resistance" data-stepohm="1">+</button></div><input type="range" min="-2" max="9" step=".0001" data-v3="log" aria-label="Log resistance" value="' +
    log +
    '"><small>0.01 Ω · logarithmic · 1 GΩ</small>' +
    choice('preferred', ['Choose value…', ...preferred.map(ohms)], 0) +
    '</div>'
  )
}
const swatch = (i: number) =>
  '<i style="background:#' + pigments[i] + '"></i>' + colors[i]
export function reader(p: Part, j = 0) {
  const { code, coefficient, exp, nearest } = bands(
      p.value,
      p.bands,
      p.tolerance,
    ),
    col = j < p.bands - 2 ? 1 : j === p.bands - 2 ? 2 : 3
  return (
    '<div class="reader"><div id="bandError"></div><svg viewBox="-100 -28 200 56">' +
    body(p) +
    '</svg><div class="row">' +
    button('four', '4 bands') +
    button('five', '5 bands') +
    '</div>' +
    (!code.length
      ? '<p>' +
        ohms(p.value) +
        ' remains exact. This code cannot represent it. Silver is the lowest multiplier.</p>' +
        button('nearest', 'Use ' + ohms(nearest))
      : '<div class="row">' +
        code.map((i, k) => button('stripe:' + k, swatch(i))).join('') +
        '</div><p>' +
        coefficient +
        ' × ' +
        10 ** exp +
        ' Ω = <b>' +
        ohms(p.value) +
        '</b> ±' +
        p.tolerance +
        '%<br>' +
        ohms(p.value * (1 - p.tolerance / 100)) +
        ' – ' +
        ohms(p.value * (1 + p.tolerance / 100)) +
        '</p><small>Choose a band above, then select a colour below.</small>') +
    '<table><thead><tr>' +
    ['Colour', 'Digit', 'Multiplier', 'Tolerance']
      .map(
        (s, i) =>
          '<th class="' + (col === i ? 'chosen' : '') + '">' + s + '</th>',
      )
      .join('') +
    '</tr></thead><tbody>' +
    colors
      .map((s, i) => {
        const valid =
          code.length &&
          (col === 1
            ? i < 10 && (i !== 0 || j > 0)
            : col === 2
              ? true
              : !!tolerances[i])
        return (
          '<tr class="' +
          (code[j] === i ? 'chosen' : '') +
          '"><td><button data-action="x:colour:' +
          i +
          '" ' +
          (valid ? '' : 'disabled') +
          '>' +
          swatch(i) +
          '</button></td>' +
          [
            i < 10 ? i : '—',
            '×' + 10 ** exponent(i),
            tolerances[i] ? '±' + tolerances[i] + '%' : '—',
          ]
            .map(
              (x, k) =>
                '<td class="' +
                (col === k + 1 ? 'chosen' : '') +
                '">' +
                x +
                '</td>',
            )
            .join('') +
          '</tr>'
        )
      })
      .join('') +
    '</tbody></table></div>'
  )
}
export const plates = [
  [3, 1.5],
  [6, 3],
  [6, 6],
  [12, 21],
  [12, 24],
]
export const ledPresets = [
  ['Red', 2],
  ['Green', 2.2],
  ['Blue', 3.2],
] as const
export function extras(p: Part, l: Lab) {
  const k = p.kind,
    res = k === 'resistor',
    lamp = k === 'lamp' || k === 'filament'
  let s = ''
  const flag = (key: string, text: string) =>
    button('flag:' + key, (p[key as keyof Part] ? '✓ ' : '') + text)
  if (res && !p.mystery)
    s +=
      button('read', 'Read bands') +
      button('trial', p.actual ? 'Return to nominal' : 'Try measured value') +
      button('hide', 'Mystery mode')
  if (res && p.mystery)
    return (
      '<p>' +
      bands(p.value, p.bands, p.tolerance)
        .code.map((i) => colors[i])
        .join(' · ') +
      '</p>' +
      button('reveal', 'Reveal observations')
    )
  if (k === 'sample')
    s +=
      '<div class="drawer">' +
      materials
        .map(
          ([id, name, , i]) =>
            '<button draggable="true" data-material="' +
            id +
            '" data-action="x:material:' +
            id +
            '" class="' +
            (p.material === id ? 'chosen' : '') +
            '">' +
            (i >= 0 ? '<img src="./kit/object' + i + '.webp" alt="">' : '') +
            name +
            '</button>',
        )
        .join('') +
      '</div>' +
      flag('loose', 'Loose clip') +
      button('material:empty', 'Clear gap') +
      '<p>' +
      specimen(p.material) +
      '</p>'
  if (lamp || k === 'heater' || k === 'motor') {
    s += group(
      'Ratings',
      choice(
        'plate',
        ['Custom preset…', ...plates.map(([v, w]) => v + ' V · ' + w + ' W')],
        0,
      ) +
        number('Rated V', 'ratedV', p.ratedV, 0.1, 24) +
        number('Input W', 'rated', p.rated, 0.1, 100) +
        flag('plate', 'Use nameplate') +
        '<p>' +
        (k === 'motor'
          ? 'Winding Ω is independent of the design point.'
          : 'Free resistance edits disable the nameplate. Brightness is illustrative.') +
        '</p><div id="rating"></div>',
      l.lesson === 10,
    )
    if (lamp)
      s +=
        flag('failures', 'Realistic failures') +
        (p.failed
          ? (p.when >= 0 ? button('cause', 'Why did it fail?') : '') +
            button('repair', 'Replace bulb')
          : '')
  }
  if (k === 'heater')
    s += group(
      'Heat',
      button('nichrome', 'Nichrome') +
        button('copper', 'Copper') +
        flag('geometry', 'Use ρL/A') +
        number('Length · m', 'metres', p.metres) +
        number('Area · mm²', 'area', p.area, 0.000001) +
        number(
          'Diameter · mm',
          'diameter',
          Math.sqrt((4 * p.area) / Math.PI),
          0.001,
        ) +
        number('ρ · Ω m', 'rho', p.rho, 1e-10) +
        number('Fixed C · J/K', 'C', p.C) +
        number('Cooling · W/K', 'cooling', p.cooling, 0) +
        flag('thermalMap', 'Thermal map') +
        '<p>OpenStax tables at 20 °C. Fixed heat capacity, independent of shape. False colour 25–125 °C.</p><div id="heat"></div>' +
        button('compare', 'Keep run for comparison'),
      l.lesson === 12,
    )
  if (k === 'motor')
    s +=
      flag('stalled', 'Stall rotor') +
      number('Load · N m', 'load', p.load, 0, 1)
  if (k === 'bell')
    s +=
      flag('held', 'Hold open') +
      button('slow', 'Slow motion') +
      button('audio', 'Toggle sound')
  if (k === 'fuse' && !p.melt) s += flag('curve', 'Time-current curve')
  if (k === 'breaker' || (k === 'fuse' && p.curve))
    s +=
      '<p>Virtual trip after 1/(I/limit − 1)² s above rating. At 5× or more, 1/30 s.</p>'
  if (k === 'led')
    s +=
      choice(
        'hue',
        ledPresets.map((a) => a[0]),
        ledPresets.findIndex((a) => a[0] === p.hue),
      ) +
      number('Forward V', 'forward', p.forward, 0.1, 24) +
      number('Target mA', 'target', p.target, 0.01, 1000) +
      button('reverse', 'Reverse LED') +
      '<div id="calculator"></div><small>Resistance controls the forward slope. Reverse limit 5 V.</small>'
  if (
    ['motor', 'bell', 'fuse', 'coil', 'heater', 'lamp', 'filament'].includes(k)
  )
    s += button('inside', 'Inspect inside')
  if (magnetic(p) || ['coil', 'straight'].includes(k)) {
    s += group(
      'Field',
      (['bar', 'horseshoe'].includes(k)
        ? number('Strength scale', 'strength', p.strength, 0, 500) +
          button('reverse', 'Flip poles') +
          interaction(l, p)
        : '') +
        button('earth', (l.earth ? '✓ ' : '') + 'Earth 20 µT') +
        button('arrows', (l.arrows ? '✓ ' : '') + 'Field arrows') +
        button('filings', (l.filings ? '✓ ' : '') + 'Iron filings') +
        '<p>20 bench units per cm. External fields approximate. Solid arrows follow the field, filings show alignment.</p>',
      magnetic(p),
    )
  }
  if (k === 'battery' || k === 'cell')
    s += group(
      'Charge',
      flag('finite', 'Finite · constant emf') +
        number('Capacity Ah', 'capacity', p.capacity, 0.001) +
        button('fresh', 'Replace cells') +
        '<div id="charge"></div>',
      l.lesson === 17,
    )
  if (!magnetic(p) && !meter(p))
    s += group(
      'Energy meter',
      choice('scope', ['Selected part', 'All sources'], 0) +
        number('₹ per kWh', 'rate', l.rate ?? 8, 0) +
        number('Estimate · h', 'hours', 2, 0, 1e5) +
        '<div id="energy"></div><small>Constant operating point. Classroom estimate only.</small>',
      l.lesson === 17,
    )
  if (meter(p)) s += button('equiv', 'Equivalent resistance')
  return (
    '<div id="device"></div>' +
    s +
    (l.events?.length ? button('timeline', 'Event timeline') : '')
  )
}
export function outputs(p: Part, l: Lab, n: Result) {
  const k = p.kind,
    i = n.amps[p.id] ?? 0,
    v = n.drop[p.id],
    w = n.power[p.id],
    z = w / p.rated
  const set = (id: string, s: string) => {
    const el = document.getElementById(id)
    if (el && el.innerHTML !== s) el.innerHTML = s
  }
  let d = ''
  if (p.mystery) return
  if (k === 'resistor')
    d =
      ohms(p.value) +
      ' ±' +
      p.tolerance +
      '%' +
      (p.actual ? ' · measured ' + ohms(p.actual) : '')
  if (k === 'sample') d = ohms(resistance(p)) + ' · ' + fmt(i * 1e6) + ' µA'
  if (k === 'fuse' && p.curve)
    d = 'Link · ' + fmt(p.temp) + ' °C (thermal proxy)'
  if (k === 'led') {
    const supply = l.parts.find(source)?.value || 5
    set(
      'calculator',
      'At ' +
        supply +
        ' V add ' +
        ohms(seriesR(supply, p.forward, p.target, p.value)) +
        ' in series.',
    )
    d =
      i * sign(p) > 0
        ? 'Forward · ' + fmt(i * 1000) + ' mA'
        : v * sign(p) < 0
          ? 'Reverse biased'
          : 'Below threshold'
  }
  if (k === 'motor')
    d =
      fmt(p.omega) +
      ' rad/s · back emf ' +
      fmt(0.05 * p.omega) +
      ' V<br>Shaft ' +
      fmt(Math.abs(p.omega) * p.load) +
      ' W · input ' +
      fmt(w) +
      ' W<br>Winding heat ' +
      fmt(p.copperHeat) +
      ' J'
  if (k === 'bell')
    d =
      (p.contact && !p.held ? 'Contact closed' : 'Contact open') +
      ' · ' +
      p.strikes +
      ' strikes'
  if (k === 'heater')
    d = 'Element · ' + ohms(resistance(p)) + ' · ' + fmt(p.temp + 273.15) + ' K'
  if (k === 'coil') d = fmt(coilField(p, i)) + ' µT · ' + ohms(resistance(p))
  if (magnetic(p))
    d =
      k === 'vector' || k === 'compass'
        ? vectorText(l, n, p)
        : interaction(l, p)
  if (p.failed || p.trip || p.empty)
    d =
      'Test this branch · ' +
      esc(p.reason || 'Open path') +
      (p.when >= 0
        ? ' · ' +
          fmt(p.lastV) +
          ' V · ' +
          fmt(p.lastI) +
          ' A · ' +
          fmt(p.lastW) +
          ' W before opening'
        : '')
  else if (p.failures) d += ' · Stress ' + fmt(p.damage * 100) + '%'
  set('device', d)
  set(
    'rating',
    p.ratedV +
      ' V · ' +
      p.rated +
      ' W · ' +
      fmt(p.rated / p.ratedV) +
      ' A rated<br>' +
      fmt(v) +
      ' V · ' +
      fmt(i) +
      ' A · ' +
      fmt(w) +
      ' W<br>' +
      fmt(z * 100) +
      '% · ' +
      (p.failed
        ? 'Failed'
        : !w && p.temp > 25
          ? 'Cooling'
          : z < 0.9
            ? 'Underdriven'
            : z > 1.01
              ? 'Overloaded'
              : 'Normal') +
      l.parts
        .filter((q) => q.kind === 'lamp')
        .map(
          (q) =>
            '<br>' +
            q.id +
            ' · ' +
            fmt(n.power[q.id]) +
            ' W<meter min="0" max="' +
            Math.max(
              6,
              ...l.parts
                .filter((p) => p.kind === 'lamp')
                .map((p) => n.power[p.id]),
            ) +
            '" value="' +
            n.power[q.id] +
            '"></meter>',
        )
        .join(''),
  )
  set(
    'heat',
    ohms(resistance(p)) +
      ' · ' +
      fmt(p.temp + 273.15) +
      ' K · ' +
      fmt(p.energy) +
      ' J',
  )
  const emf = p.value,
    r = l.real ? 0.2 * p.cells : 0
  set(
    'charge',
    (p.finite ? fmt(p.capacity - p.used) + ' Ah remaining' : 'Unlimited') +
      ' · ' +
      fmt(i * i * r) +
      ' W internal<br>Terminal V vs discharge A<svg viewBox="0 0 220 90"><path stroke="#877" fill="none" d="M25 5V65H212"/><path stroke="#126862" stroke-width="2" d="M25 10L205 ' +
      (10 + Math.min(55, (55 * r * 3) / (emf || 1))) +
      '"/><text x="0" y="12">' +
      emf +
      '</text><text x="130" y="84">0 → 3 A</text></svg>',
  )
  const all =
      document.querySelector<HTMLSelectElement>('[data-v3=scope]')?.value ===
      '1',
    parts = all ? l.parts.filter(source) : [p]
  const joules = parts.reduce(
      (a, p) => a + (source(p) ? p.delivered : p.energy),
      0,
    ),
    watts = parts.reduce(
      (a, p) =>
        a + (source(p) ? Math.max(0, -n.average[p.id]) : n.average[p.id]),
      0,
    )
  const h = Number(
    document.querySelector<HTMLInputElement>('[data-v3=hours]')?.value ?? 2,
  )
  set(
    'energy',
    fmt(joules) +
      ' J · ' +
      fmt(joules / 3600) +
      ' Wh · ' +
      fmt(joules / 36e5) +
      ' kWh<br>₹' +
      fmt(cost(joules, l.rate ?? 8)) +
      ' accumulated<br>' +
      h +
      ' h at ' +
      fmt(watts) +
      ' W · ' +
      fmt((watts * h) / 1000) +
      ' kWh · ₹' +
      fmt((watts * h * (l.rate ?? 8)) / 1000),
  )
}
export function equivalentPanel(l: Lab, p: Part) {
  const pins = l.parts.flatMap(ports),
    [a, b] = p.tips
  const result = a && b ? equivalent(l, a, b) : null
  return (
    '<p>Choose two passive terminals. Disconnect sources first. This test excludes the selected meter and leaves its leads in place.</p>' +
    ['Red', 'Black']
      .map(
        (s, i) =>
          s +
          choice('eq' + i, ['Choose…', ...pins], pins.indexOf(p.tips[i]) + 1),
      )
      .join(' ') +
    '<p>' +
    (result
      ? (isFinite(result.result) ? ohms(result.result) + '<br>' : '') +
        result.steps.map((s) => '<mark>' + esc(s) + '</mark>').join('<br>')
      : '') +
    '</p>'
  )
}
export const pieces: Record<string, string[]> = {
  motor: [
    'Magnets · provide a fixed field.',
    'Rotor · torque turns the winding.',
    'Split commutator · swaps coil contacts each half-turn.',
  ],
  bell: [
    'Coil · pulls the soft iron armature.',
    'Armature and spring · interrupt and restore contact.',
    'Hammer · strikes the brass gong.',
  ],
  fuse: [
    'Caps · connect the fuse in series.',
    'Link · separates on overload.',
    'Shell · contains the link.',
  ],
  lamp: [
    'Glass · surrounds the filament.',
    'Filament · heats and emits light.',
    'Base · connects both ends to the circuit.',
  ],
  heater: [
    'Insulated grip · isolates the handle.',
    'Element · converts power into heat.',
    'Ceramic support · stores thermal energy.',
  ],
  coil: [
    'Spool · supports the turns.',
    'Copper · current generates the field.',
    'Core · concentrates the field.',
  ],
}
import { cutaway } from './cutaway'
export function inside(p: Part, n: Result, j = 0) {
  const parts = pieces[p.kind === 'filament' ? 'lamp' : p.kind]
  return (
    cutaway(p, n, j) +
    '<div class="row">' +
    parts
      .map((s, i) => button('piece:' + i, i + 1 + ' · ' + s.split(' ·')[0]))
      .join('') +
    '</div><p>' +
    parts[j] +
    '</p><p id="mechanism"></p>'
  )
}
