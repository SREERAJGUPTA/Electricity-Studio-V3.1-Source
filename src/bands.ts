import type { Part } from './model'
export const colors =
  'Black Brown Red Orange Yellow Green Blue Violet Grey White Gold Silver'.split(
    ' ',
  )
export const pigments =
  '171821 834523 c72c22 f08019 f6d632 198348 2364bb 8037a1 818790 ffffff d7a333 bcc7ca'.split(
    ' ',
  )
export const tolerances = [0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 5, 10]
export const units = ['Ω', 'kΩ', 'MΩ', 'GΩ']
export const autoUnit = (v: number) =>
  v >= 1e9 ? 3 : v >= 1e6 ? 2 : v >= 1000 ? 1 : 0
export function shift(v: number, d: number) {
  const [a, b] = String(v).split('e')
  return Number(a + 'e' + (Number(b || 0) + d))
}
export function ohms(v: number) {
  const u = autoUnit(v)
  return Number.isFinite(v)
    ? +shift(v, -3 * u).toPrecision(7) + ' ' + units[u]
    : 'Open'
}
export const exponent = (i: number) => (i >= 10 ? 9 - i : i)
export function decode(code: number[]) {
  return shift(Number(code.slice(0, -2).join('')), exponent(code.at(-2)!))
}
export function bands(v: number, count: number, tolerance: number) {
  const digits = count - 2
  const exp = Math.max(-2, Number(v.toExponential().split('e')[1]) - digits + 1)
  const coefficient = shift(v, -exp)
  const nearest = shift(
    Math.max(10 ** (digits - 1), Math.round(coefficient)),
    exp,
  )
  const code =
    coefficient >= 10 ** (digits - 1) && Number.isInteger(coefficient)
      ? [
          ...String(coefficient).split('').map(Number),
          exp < 0 ? 9 - exp : exp,
          tolerances.indexOf(tolerance),
        ]
      : []
  return { code, nearest, coefficient, exp }
}
export function trial(p: Part, seed: number) {
  let z = seed | 0
  for (const c of p.id) z = Math.imul(z ^ c.charCodeAt(0), 16777619)
  z = Math.imul(z ^ (z >>> 16), 0x45d9f3b)
  return p.value * (1 + (p.tolerance / 100) * (z / 2147483648))
}
export function paint(p: Part) {
  const { code } = bands(p.value, p.bands, p.tolerance)
  return (
    '<path d="M-79 0H79" stroke="#988975" stroke-width="6"/><image href="./kit/object15.webp" x="-128" y="-36" width="256" height="72" preserveAspectRatio="none" clip-path="inset(0 51px)"/>' +
    Array.from({ length: 5 }, (_, j) => {
      const i = code[j],
        x = j === code.length - 1 ? 39 : -46 + j * 18
      return (
        '<rect class="stripe" x="' +
        x +
        '" y="-14.3" width="10" height="24.7" rx=".6" fill="' +
        (i == null ? 'transparent' : '#' + pigments[i]) +
        '"><title>' +
        (colors[i]
          ? colors[i] +
            ' · ' +
            (j === code.length - 1
              ? '±' + p.tolerance + '%'
              : j === code.length - 2
                ? '×' + 10 ** exponent(i)
                : i)
          : '') +
        '</title></rect>'
      )
    }).join('')
  )
}
