import { type Lab, part, solve, ports } from './model'
import { ohms } from './bands'
export function equivalent(l: Lab, a: string, b: string) {
  const m = part('dmm', 'virtualtest')
  while (l.parts.some((p) => p.id === m.id)) m.id += 't'
  m.tips = [a, b]
  m.mode = 'Ω'
  const n = solve({ ...l, parts: [...l.parts, m] })
  const result = n.read[m.id],
    steps: string[] = []
  if (n.status[m.id]) return { result: NaN, steps: [n.status[m.id]], ids: [] }
  const A = n.node(a),
    B = n.node(b)
  if (A === B)
    return { result: 0, steps: ['Both terminals share a node.'], ids: [] }
  let edges = n.edges
    .filter((e) => e.r > 0 && n.group(e.a) === n.group(a))
    .map((e) => ({ a: n.node(e.a), b: n.node(e.b), r: e.r, id: e.id }))
  edges = edges.filter((e) => e.a !== e.b)
  const ids: string[] = []
  while (edges.length > 1) {
    let changed = false
    for (const e of edges) {
      const other = edges.find(
        (f) =>
          f !== e &&
          ((f.a === e.a && f.b === e.b) || (f.a === e.b && f.b === e.a)),
      )
      if (other) {
        ids.push(e.id, other.id)
        const r = 1 / (1 / e.r + 1 / other.r)
        steps.push(
          e.id +
            ' ∥ ' +
            other.id +
            ' = 1/(1/' +
            e.r +
            ' + 1/' +
            other.r +
            ') = ' +
            ohms(r),
        )
        edges = edges.filter((f) => f !== other)
        e.r = r
        e.id = '(' + e.id + ' ∥ ' + other.id + ')'
        changed = true
        break
      }
    }
    if (changed) continue
    for (const t of new Set(edges.flatMap((e) => [e.a, e.b]))) {
      if (t === A || t === B) continue
      const matches = edges.filter((e) => e.a === t || e.b === t)
      if (matches.length > 2) continue
      const [e, f] = matches
      edges = edges.filter((q) => !matches.includes(q))
      if (f) {
        const r = e.r + f.r
        ids.push(e.id, f.id)
        steps.push(
          'Series at ' +
            t +
            ' · ' +
            ohms(e.r) +
            ' + ' +
            ohms(f.r) +
            ' = ' +
            ohms(r),
        )
        edges.push({
          id: '(' + e.id + ' + ' + f.id + ')',
          a: e.a === t ? e.b : e.a,
          b: f.a === t ? f.b : f.a,
          r,
        })
      }
      changed = true
      break
    }
    if (!changed) {
      steps.push(
        'Bridge · no two edges share both nodes or an unbranched intermediate node. Nodal analysis gives V / 1 mA.',
      )
      break
    }
  }
  if (!steps.length) steps.push('A 1 mA test gives R = V / I.')
  return { result, steps, ids }
}
