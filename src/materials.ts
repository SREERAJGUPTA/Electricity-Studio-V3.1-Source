export const materials: [string, string, number, number, string][] = [
  ['copper', 'Copper', 0.02, 0, '50 mm strip'],
  ['graphite', 'Graphite', 30, 1, '50 mm rod'],
  ['rubber', 'Rubber', Infinity, 2, '40 mm eraser'],
  ['unknown', 'Unknown', 12, -1, 'sealed test block'],
  ['foil', 'Aluminium foil', 0.04, 3, '50 mm folded strip'],
  ['iron', 'Iron nail', 0.08, 4, '50 mm shaft'],
  ['steel', 'Steel spoon', 0.12, 5, '100 mm handle'],
  ['key', 'Brass key', 0.05, 6, '40 mm blank'],
  ['coin', 'Coin', 0.03, 7, '20 mm disc'],
  ['plastic', 'Plastic', Infinity, 8, '50 mm stick'],
  ['glass', 'Glass', Infinity, 9, '50 mm slide'],
  ['wood', 'Dry wood', Infinity, 10, '50 mm slat'],
  ['ceramic', 'Ceramic', Infinity, 11, '30 mm tile'],
  ['paper', 'Dry paper', Infinity, 12, '50 mm strip'],
  ['damp', 'Damp wood', 100000, 13, '50 mm damp slat'],
  ['distilled', 'Distilled water', 1e7, 14, 'trace ions'],
  ['tap', 'Tap water', 2500, 14, 'illustrative local mineral content'],
  ['salt', 'Salt solution', 60, 14, 'about 1% salt'],
  ['body', 'Virtual body', 50000, -1, 'symbolic two-contact path only'],
  ['empty', 'Empty gap', Infinity, -1, 'no sample'],
]
export const material = (id: string) => materials.find((a) => a[0] === id)!
export function specimen(id: string) {
  const [, name, r, index, info] = material(id)
  return (
    name +
    ' · ' +
    info +
    '. ' +
    (index === 14
      ? 'Sealed cell, 1 cm² electrodes 1 cm apart at 20 °C. Fixed effective resistance omits electrochemistry.'
      : 'Two clean contacts at 20 °C. ' +
        (r === Infinity
          ? 'Modelled as insulating.'
          : r >= 10000
            ? 'Only a weak current passes.'
            : 'A conducting path connects the clips.')) +
    ' Illustrative only. Virtual tests only, never use body contacts.'
  )
}
