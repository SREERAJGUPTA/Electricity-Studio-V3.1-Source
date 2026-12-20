import sharp from 'sharp'
for (let i = 0; i < 16; i++) {
  const x = i % 4,
    y = i >> 2,
    top = [95, 350, 650, 995][y]
  await sharp('art/materials.png')
    .extract({
      left: 314 * x + 5,
      top,
      width: 302,
      height: [185, 258, 259, 185][y],
    })
    .webp({ quality: 93 })
    .toFile('public/kit/object' + i + '.webp')
}
