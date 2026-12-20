import type { Part, Lab } from './model'
export function damageRate(s: number) {
  return Math.max(0, s - 1) ** 2 / 8
}
export function thermal(
  t: number,
  p: number,
  C: number,
  k: number,
  dt: number,
) {
  if (!k) return t + (p * dt) / C
  return t + (p / k - (t - 25)) * -Math.expm1((-k * dt) / C)
}
export function event(
  l: Lab,
  p: Part,
  reason: string,
  v: number,
  i: number,
  time: number,
) {
  p.reason = reason
  p.lastV = Number.isFinite(v) ? v : 0
  p.lastI = i
  p.lastW = p.lastV * i
  p.lastRating = p.rated
  p.when = time
  l.events = [
    ...(l.events || []),
    time.toFixed(3) + ' s · ' + p.id + ' · ' + reason,
  ].slice(-60)
}
export function advanceDevice(
  l: Lab,
  p: Part,
  v: number,
  i: number,
  power: number,
  dt: number,
) {
  const k = p.kind,
    t = l.time + dt
  if (k === 'motor') {
    const w = p.omega + (0.05 * i * dt) / 0.002
    const next = p.stalled
      ? 0
      : (Math.sign(w) * Math.max(0, Math.abs(w) - (p.load * dt) / 0.002)) /
        (1 + (0.0002 * dt) / 0.002)
    p.rotation = (p.rotation + next * dt) % (2 * Math.PI)
    p.omega = next
    p.copperHeat += i * i * p.value * dt
    return true
  }
  if (k === 'bell') {
    const was = p.contact
    p.pull +=
      (Math.min(1, Math.abs(i) / 0.4) - p.pull) * -Math.expm1(-dt / 0.055)
    if (p.held || p.pull > 0.75) p.contact = false
    else if (p.pull < 0.22) p.contact = true
    if (was && !p.contact && !p.held) {
      p.strikes++
      event(l, p, 'Strike', v, i, t)
    }
    return was !== p.contact
  }
  if (k === 'breaker' || (k === 'fuse' && p.curve && !p.melt)) {
    const ratio = Math.abs(i) / p.value
    p.over = ratio > 1 ? p.over + dt * (ratio >= 5 ? 30 : (ratio - 1) ** 2) : 0
    if (!p.trip && p.over >= 1 - 1e-10) {
      p.trip = true
      event(l, p, k === 'breaker' ? 'Breaker tripped' : 'Fuse melted', v, i, t)
      return true
    }
  }
  if ((k === 'lamp' || k === 'filament') && p.failures && !p.failed) {
    const s = k === 'lamp' ? power / p.rated : (p.temp - 25) / 1800
    const rate = damageRate(s)
    if (rate && 1 - p.damage <= rate * dt + 1e-12) {
      event(l, p, 'Burnt out', v, i, l.time + (1 - p.damage) / rate)
      p.damage = 1
      p.failed = true
      return true
    }
    p.damage = rate ? p.damage + rate * dt : p.damage * Math.exp(-dt / 4)
  }
  if (k === 'cell' || k === 'battery' || k === 'supply' || k === 'current') {
    p.delivered += Math.max(0, -power) * dt
    if (p.finite && !p.empty && -i * (p.rev ? -1 : 1) > 0) {
      p.used = Math.min(p.capacity, p.used + (Math.abs(i) * dt) / 3600)
      if (p.used >= p.capacity - 1e-12) {
        p.empty = true
        event(l, p, 'Depleted', v, i, t)
        return true
      }
    }
  }
  return false
}
export const cost = (joules: number, rate: number) => (joules / 3600000) * rate
export const seriesR = (
  supply: number,
  forward: number,
  ma: number,
  slope: number,
) => Math.max(0, ((supply - forward) * 1000) / ma - slope)
