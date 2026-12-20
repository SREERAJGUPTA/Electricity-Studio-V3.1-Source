import { part, type Part, type Lab, type Kind } from './model'
import { trial } from './bands'
type Lesson = [string, string, string, string, string[]]
export const expansion: Lesson[] = [
  [
    'Read the bands',
    'What range can the gold band guarantee?',
    'Read from the end opposite the larger gap.',
    'Red, red and brown give 22 × 10 Ω. Gold allows 5% on either side.',
    ['Mystery', 'Live bands'],
  ],
  [
    'Rated lamps',
    'Which bulb uses more power in series?',
    'The same current flows through both in series.',
    'At 6 V the 3 W lamp has twice the resistance. It dissipates more in series and less in parallel.',
    ['Series', 'Parallel', 'Overload'],
  ],
  [
    'Repair shop',
    'What interrupted the current?',
    'Probe the source, lamp and fuse in turn.',
    'Check voltage across each gap. Repair only the part that interrupted the path.',
    ['Seeded fault'],
  ],
  [
    'Heat lab',
    'Does twice the resistance mean twice the heating?',
    'Check which quantity is fixed and watch the voltage limit.',
    'Use V²/R at fixed voltage and I²R at fixed current.',
    ['6 V', '1 A', 'Nichrome', 'Copper'],
  ],
  [
    'Test clips',
    'Can a dark bulb still carry current?',
    'Try damp wood and read the meter in series.',
    'The brightness scale hides very small currents. A sensitive meter can detect them.',
    ['Metal', 'Insulator', 'Weak conductor'],
  ],
  [
    'LED protection',
    'Which resistor protects a red LED at 5 V?',
    'Subtract the forward drop before dividing by current.',
    'Allow 3 V across the series resistance. A fuse melts, a breaker can reset.',
    ['LED', 'Fuse', 'Breaker'],
  ],
  [
    'Combined fields',
    'Which way will north point after reversal?',
    'Reverse the source, then open the switch.',
    'Only the current contribution reverses. The compass follows the vector sum.',
    ['Wire and bar', 'Horseshoe', 'Lift at fixed I', 'Lift at fixed V'],
  ],
  [
    'Current to motion',
    'When does the bell contact open?',
    'Use slow motion and inspect the winding.',
    'Magnetic pull opens the contact. A spinning motor generates opposing emf.',
    ['Bell', 'Stalled motor', 'Free motor'],
  ],
  [
    'Energy meter',
    'How much does two hours of heating cost?',
    'Use electrical input watts and convert hours to kWh.',
    '24 W for two hours uses 0.048 kWh. At ₹8 per kWh the estimate is ₹0.384.',
    ['24 W heater', 'Ideal cell pack', 'Real cell pack'],
  ],
]
export const prompts = [
  [
    'Measure the isolated sample in Ω mode.',
    'How does silver change the limits?',
    'Lower limit in Ω',
    209,
  ],
  [
    'Compare watts in both arrangements.',
    'What happens if one branch opens?',
    'Series current in A',
    1 / 3,
  ],
  [
    'Locate the voltage drop across the fault.',
    'How could you protect the replacement?',
    'Fault · bulb, fuse or lead',
    0,
  ],
  [
    'Compare 6 Ω and 12 Ω after 10 s.',
    'What changes if cooling stops?',
    'Power at 1 A through 12 Ω, W',
    12,
  ],
  [
    'Test copper, rubber and damp wood.',
    'Does silence on continuity prove an open?',
    'Which carries a weak current?',
    0,
  ],
  [
    'Read LED current and inspect the overload variants.',
    'What changes for a blue LED?',
    'External Ω for 2 V LED, 10 mA, zero slope',
    300,
  ],
  [
    'Move a compass across the map.',
    'Does changing flow view reverse the poles?',
    'Wire alone, 1 A at 2 cm in µT',
    10,
  ],
  [
    'Watch the contact and measure stall current.',
    'Why does current fall as speed rises?',
    'Stall current at 6 V and 3 Ω, A',
    2,
  ],
  [
    'Compare one and two hours in Energy.',
    'Would doubling time change power?',
    'Cost for 2 h at ₹8 per kWh',
    0.384,
  ],
] as const
export function correct(l: Lab, input: string) {
  const a = input.trim().toLowerCase(),
    i = l.lesson - 9
  if (i === 2)
    return [
      ['lamp', 'bulb', 'filament'],
      ['fuse', 'link'],
      ['lead', 'wire', 'disconnected lead'],
    ][l.seed % 3].includes(a)
  if (i === 4) return ['damp wood', 'wet wood', 'damp', 'damp-wood'].includes(a)
  const goal = prompts[i][3],
    v = Number(a)
  return Number.isFinite(v) && Math.abs(v - goal) <= goal * 0.01
}
export function buildTrial(l: Lab, v: number) {
  const add = (
    kind: Kind,
    id: string,
    x: number,
    y: number,
    props: Partial<Part> = {},
  ) => {
    const p = Object.assign(part(kind, id, x, y), props)
    l.parts.push(p)
    return p
  }
  const wire = (a: string, b: string, ...ps: number[][]) =>
    l.wires.push({
      id: 'w' + l.wires.length,
      a,
      b,
      bends: ps.map(([x, y]) => ({ x, y })),
    })
  const i = l.lesson - 9
  if (i === 0 && !v) {
    const r = add('resistor', 'load', 350, 214, { value: 220, mystery: true })
    r.actual = trial(r, l.seed)
    add('dmm', 'm', 790, 192, { mode: 'Ω', tips: ['load.A', 'load.B'] })
    return l
  }
  const s = add(
    i === 2 || (i === 8 && v) || (i === 5 && v)
      ? 'battery'
      : (i === 3 && v !== 0) || (i === 6 && v === 2)
        ? 'current'
        : 'supply',
    's',
    113,
    230,
    { angle: 90 },
  )
  const load = add('resistor', 'load', 384, 113),
    gate = add('switch', 'gate', 384, 371, { on: true })
  const meter = add('dmm', 'm', 891, 190, {
    free: [
      { x: 690, y: 220 },
      { x: 744, y: 220 },
    ],
  })
  let end = 'load.B',
    ext = 'gate.B'
  const second = (kind: Kind, props: Partial<Part>) => {
    load.x = 272
    const p = add(kind, 'second', 508, 113, props)
    wire('load.B', 'second.A')
    end = 'second.B'
    return p
  }
  const lamp = { plate: true, ratedV: 6, rated: 3 }
  if (i === 0) {
    load.value = 220
    meter.mode = meter.jack = 'A'
  }
  if (i === 1) {
    Object.assign(load, lamp, {
      kind: 'lamp',
      failures: v === 2,
      ratedV: v === 2 ? 3 : 6,
      rated: v === 2 ? 1.5 : 3,
    })
    if (v) {
      load.x = 290
      load.y = 112
      add('lamp', 'second', 489, 275, { ...lamp, rated: 6 })
      add('junction', 'branch', 195, 113)
      add('junction', 'return', 620, 275)
      wire('branch.A', 'load.A')
      wire('branch.A', 'second.A', [195, 275])
      wire('load.B', 'return.A', [620, 112])
      wire('second.B', 'return.A')
      end = 'return.A'
    } else second('lamp', { ...lamp, rated: 6 })
  }
  if (i === 2) {
    l.real = true
    load.kind = 'lamp'
    load.failures = true
    gate.kind = 'fuse'
    gate.value = 1
    gate.trip = l.seed % 3 === 1
    load.failed = l.seed % 3 === 0
    if (load.failed)
      Object.assign(load, { reason: 'Filament already broken', damage: 1 })
  }
  if (i === 3) {
    load.kind = 'heater'
    if (v >= 2) {
      load.geometry = true
      load.rho = v === 2 ? 1e-6 : 1.72e-8
      load.thermalMap = true
    }
  }
  if (i === 4) {
    s.value = 3
    load.value = 100
    second('lamp', {})
    gate.kind = 'sample'
    gate.material = ['copper', 'rubber', 'damp'][v]
    meter.mode = meter.jack = 'A'
  }
  if (i === 5) {
    s.value = 5
    load.value = v ? 2 : 300
    if (!v) second('led', { value: 0 })
    else {
      l.real = true
      gate.kind = v === 1 ? 'fuse' : 'breaker'
      gate.value = 1
      gate.curve = true
      gate.kind === 'breaker' && (gate.trip = false)
    }
  }
  if (i === 6) {
    if (v < 2) {
      s.value = 0.1
      load.kind = 'straight'
      load.value = 0.1
      l.arrows = true
      l.parts.pop()
      add(v ? 'horseshoe' : 'bar', 'mag', 725, 199)
      add('compass', 'north', 420, 228)
      add('vector', 'probe', 825, 340)
    } else {
      load.kind = 'coil'
      load.core = true
      load.linked = true
      s.value = v === 2 ? 0.2 : 1
    }
  }
  if (i === 7) {
    load.kind = v ? 'motor' : 'bell'
    load.value = v ? 3 : 6
    load.stalled = v === 1
    load.ratedV = 6
    load.rated = 3
    load.plate = !!v
  }
  if (i === 8) {
    if (!v) {
      s.value = 12
      Object.assign(load, {
        kind: 'heater',
        plate: true,
        ratedV: 12,
        rated: 24,
      })
    } else {
      s.value = 3
      l.real = v === 2
      s.finite = true
    }
  }
  if (i !== 2 || l.seed % 3 !== 2)
    wire('s.A', i === 1 && v ? 'branch.A' : 'load.A', [113, 113])
  if (meter.mode === 'A') meter.tips = [end, ext]
  else if (i === 1 && v) wire(end, ext, [620, 371])
  else wire(end, ext, [631, 113], [631, 371])
  wire('gate.A', 's.B', [113, 371])
  return l
}
