// Branch reference direction is a -> b. A signed voltage rise in a source is V(a)-V(b).
export type Branch = {
  id: string
  a: string
  b: string
  r: number
  e?: number
  j?: number
  sensor?: boolean
}
class Groups {
  m = new Map<string, string>()
  get = (x: string): string => {
    const p = this.m.get(x)
    if (!p) return x
    const root = this.get(p)
    this.m.set(x, root)
    return root
  }
  join(a: string, b: string) {
    a = this.get(a)
    b = this.get(b)
    if (a === b) return false
    this.m.set(a, b)
    return true
  }
}
// A topology or coefficient edit changes the matrix. A source-amplitude
// edit changes only its last column. Reuse factorizations for identical A.
type Factor = { rows: number[][]; lu: number[][]; perm: number[] }
const factors = new Map<number, Factor[]>()
function factor(rows: number[][]) {
  const n = rows.length
  const recent = factors.get(n) ?? []
  for (const old of recent) {
    let same = true
    for (let i = 0; same && i < n; i++)
      for (let j = 0; j < n; j++)
        if (old.rows[i][j] !== rows[i][j]) {
          same = false
          break
        }
    if (same) return old
  }
  const lu = rows.map((r) => r.slice(0, n)),
    perm = rows.map((_, i) => i)
  for (let k = 0; k < n; k++) {
    let p = k
    for (let i = k + 1; i < n; i++)
      if (Math.abs(lu[i][k]) > Math.abs(lu[p][k])) p = i
    if (!lu[p][k]) throw Error('Singular network')
    ;[lu[p], lu[k]] = [lu[k], lu[p]]
    ;[perm[p], perm[k]] = [perm[k], perm[p]]
    for (let i = k + 1; i < n; i++) {
      const f = lu[i][k] / lu[k][k]
      lu[i][k] = f
      if (f) for (let j = k + 1; j < n; j++) lu[i][j] -= f * lu[k][j]
    }
  }
  const next = { rows, lu, perm }
  if (factors.size >= 8 && !factors.has(n))
    factors.delete(factors.keys().next().value!)
  factors.set(n, [next, ...recent.slice(0, n > 180 ? 0 : 3)])
  return next
}
function eliminate(rows: number[][]) {
  const n = rows.length,
    { lu, perm } = factor(rows),
    x = perm.map((i) => rows[i][n])
  for (let i = 0; i < n; i++)
    for (let j = 0; j < i; j++) x[i] -= lu[i][j] * x[j]
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j < n; j++) x[i] -= lu[i][j] * x[j]
    x[i] /= lu[i][i]
  }
  for (const row of rows) {
    let res = -row[n],
      scale = Math.abs(res)
    x.forEach((v, i) => {
      res += v * row[i]
      scale += Math.abs(v * row[i])
    })
    if (!Number.isFinite(res) || Math.abs(res) > 1e-10 + scale * 1e-9)
      throw Error('Residual too large')
  }
  return x
}
// Keep topology independent of conductance and drive. Sensor or source
// presence matters even at zero volts, so the stamp type is part of the key.
function compile(pins: string[], edges: Branch[]) {
  const node = new Groups(),
    island = new Groups(),
    uncertain = new Set<string>()
  const ideal = edges.filter((b) => !b.r && b.j === undefined)
  for (const b of edges) {
    island.join(b.a, b.b)
    if (!b.r && b.e === undefined && b.j === undefined && !b.sensor)
      node.join(b.a, b.b)
  }
  const groups = new Map<string, string[]>()
  for (const p of pins) {
    const key = island.get(p)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(p)
  }
  // A zero impedance edge has unique current iff it is a bridge in the ideal subgraph.
  const adj = new Map<string, Branch[]>()
  for (const b of ideal)
    for (const p of [b.a, b.b]) {
      if (!adj.has(p)) adj.set(p, [])
      adj.get(p)!.push(b)
    }
  const visit = new Map<string, number>()
  function dfs(p: string, via?: Branch) {
    const t = visit.size + 1
    visit.set(p, t)
    let low = t
    for (const b of adj.get(p) ?? []) {
      if (b === via) continue
      const q = b.a === p ? b.b : b.a
      const back = visit.get(q) ?? dfs(q, b)
      if (back <= t) uncertain.add(b.id)
      low = Math.min(low, back)
    }
    return low
  }
  for (const p of pins) if (!visit.has(p)) dfs(p)
  const tree = new Groups(),
    sets = new Map<string, number[]>()
  for (const [j, b] of edges.entries()) {
    const key = island.get(b.a)
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key)!.push(j)
  }
  const systems = Array.from(groups, ([key, ps]) => {
    const ids = sets.get(key) ?? []
    const names = [...new Set(ps.map(node.get))]
    const lookup = new Map(names.map((name, i) => [name, i - 1]))
    const index = (p: string) => lookup.get(node.get(p))!
    const sources = ids.filter((j) => {
      const b = edges[j]
      return !b.r && b.j === undefined && (b.e !== undefined || b.sensor)
    })
    const chosen = sources.filter((j) =>
      tree.join(node.get(edges[j].a), node.get(edges[j].b)),
    )
    return { ps, ids, names, index, sources, chosen }
  })
  return { node, island, adj, uncertain, systems, pins: [...pins], edges }
}
const topologies: ReturnType<typeof compile>[] = []
function topology(pins: string[], edges: Branch[]) {
  for (const t of topologies) {
    if (
      t.pins.length !== pins.length ||
      t.edges.length !== edges.length ||
      pins.some((p, i) => p !== t.pins[i])
    )
      continue
    if (
      edges.every((b, i) => {
        const ref = t.edges[i]
        return (
          b.id === ref.id &&
          b.a === ref.a &&
          b.b === ref.b &&
          !!b.r === !!ref.r &&
          b.sensor === ref.sensor &&
          (b.e === undefined) === (ref.e === undefined) &&
          (b.j === undefined) === (ref.j === undefined)
        )
      })
    )
      return t
  }
  const next = compile(
    pins,
    edges.map((b) => ({ ...b })),
  )
  topologies.unshift(next)
  if (topologies.length > 4) topologies.pop()
  return next
}
export function network(pins: string[], edges: Branch[]) {
  const t = topology(pins, edges),
    { node, island, adj } = t
  const voltage: Record<string, number> = {},
    amps: Record<string, number> = {},
    bad = new Set<string>(),
    uncertain = new Set(t.uncertain),
    errors: string[] = []
  for (const sys of t.systems) {
    const { ps, names, index } = sys
    const branches = sys.ids.map((j) => edges[j]),
      sources = sys.sources.map((j) => edges[j]),
      chosen = sys.chosen.map((j) => edges[j])
    // A very small series voltage drop can fall below one ULP of the
    // common-mode voltage. Solve that element's current directly instead.
    for (const b of branches)
      if (b.r > 0 && b.r < 0.01 && b.j === undefined) chosen.push(b)
    const size = names.length - 1 + chosen.length
    const currents = new Map(chosen.map((b, i) => [b, names.length - 1 + i]))
    const A = Array.from({ length: size }, () => Array(size + 1).fill(0))
    const stamp = (i: number, j: number, v: number) => {
      if (i >= 0 && j >= 0) A[i][j] += v
    }
    for (const b of branches) {
      const a = index(b.a),
        c = index(b.b)
      if (!currents.has(b) && (b.r || b.j !== undefined)) {
        const g = b.r ? 1 / b.r : 0,
          J = b.j ?? -(b.e ?? 0) * g
        stamp(a, a, g)
        stamp(c, c, g)
        stamp(c, a, -g)
        stamp(a, c, -g)
        stamp(a, size, -J)
        stamp(c, size, J)
      } else if (currents.has(b)) {
        const k = currents.get(b)!
        stamp(a, k, 1)
        stamp(c, k, -1)
        stamp(k, a, 1)
        stamp(k, c, -1)
        stamp(k, k, -b.r)
        stamp(k, size, b.e ?? 0)
      }
    }
    try {
      const x = eliminate(A)
      for (const p of ps) voltage[p] = index(p) < 0 ? 0 : x[index(p)]
      if (
        sources.some(
          (b) => Math.abs(voltage[b.a] - voltage[b.b] - (b.e ?? 0)) > 1e-8,
        )
      )
        throw Error(
          'Source short or opposing ideal sources. Remove the bypass or use finite resistance.',
        )
      const net = new Map(ps.map((p) => [p, 0]))
      for (const b of branches) {
        const i =
          b.j ??
          (currents.has(b)
            ? x[currents.get(b)!]
            : b.r
              ? (voltage[b.a] - voltage[b.b] - (b.e ?? 0)) / b.r
              : 0)
        amps[b.id] = i
        net.set(b.a, net.get(b.a)! + i)
        net.set(b.b, net.get(b.b)! - i)
      }
      // Recover the original wire and contact currents by KCL on a spanning forest.
      const seen = new Set<string>()
      function balance(p: string): number {
        seen.add(p)
        let out = net.get(p)!
        for (const b of adj.get(p) ?? []) {
          if (b.sensor || b.e !== undefined) continue
          const q = b.a === p ? b.b : b.a
          if (seen.has(q)) continue
          const sub = balance(q)
          amps[b.id] = p === b.a ? sub : -sub
          out += sub
        }
        return out
      }
      for (const p of ps) if (!seen.has(p)) balance(p)
      for (const b of branches) if (uncertain.has(b.id)) amps[b.id] = NaN
    } catch (error) {
      errors.push((error as Error).message)
      for (const p of ps) {
        bad.add(p)
        voltage[p] = NaN
      }
      for (const b of branches) amps[b.id] = NaN
    }
  }
  function diff(a: string, b: string) {
    return island.get(a) === island.get(b) ? voltage[a] - voltage[b] : NaN
  }
  return {
    amps,
    voltage,
    diff,
    bad,
    uncertain,
    errors,
    node: node.get,
    group: island.get,
    edges,
  }
}
