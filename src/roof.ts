import * as T from 'three'
import { canvas, PI, sin, cos, V, TAU } from './base'

// Curved hip-and-gable tiles with flared corners, projecting ridge and stepped fascia.
function surface(style: number) {
  const vertices = [],
    uv = [],
    indices = []
  for (let j = 0; j <= 16; j++) {
    let t = j / 16
    for (let i = 0; i <= 36; i++) {
      const x = i / 18 - 1
      const y = 1.68 * (1 - t) ** 1.76 + 0.43 * t ** 3 * Math.abs(x) ** 4 + 0.075 * x * x
      vertices.push(
        x * (0.65 + 0.35 * t),
        y + (style === 0 ? 0.027 * cos(i * PI) : style === 1 ? -0.08 : -0.168),
        t,
      )
      uv.push(i / 36, t)
      let k = j * 37 + i
      if (j && i) indices.push(k - 38, k - 1, k, k - 38, k, k - 37)
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
export const tiles = surface(0),
  under = surface(2)
export const glazed = new T.MeshPhongMaterial({
  side: T.DoubleSide,
  specular: 0x5f607f,
  shininess: 29,
  map: canvas(768, (c, r) => {
    c.fillStyle = '#374162'
    c.fillRect(0, 0, 768, 768)
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 18; i++) {
        let x = (i * 768) / 18,
          y = j * 64
        const grad = c.createLinearGradient(x, y, x + 43, y)
        for (let [a, col] of [
          [0, '#211e3d'],
          [0.18, '#596689'],
          [0.3, '#4d5379'],
          [0.51, '#323854'],
          [0.92, '#454467'],
          [1, '#26243f'],
        ] as const)
          grad.addColorStop(a, col)
        c.fillStyle = grad
        c.fillRect(x, y, 43, 64)
        c.fillStyle = '#1d213e'
        c.fillRect(x, y, 43, 5)
        c.fillStyle = '#8088a7'
        c.fillRect(x, y + 5, 43, 2)
      }
  }),
})
export const lanternPaper = new T.MeshLambertMaterial({
  color: 0xff997b,
  emissive: 0x9f221b,
  map: canvas(256, (c, r) => {
    c.fillStyle = '#ffdbb5'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = '#6b2644'
      c.fillRect(0, 16 * i, 256, 3)
    }
  }),
})
export const lanternCap = new T.CylinderGeometry(0.18, 1, 0.42, 4, 4)
const capPos = lanternCap.attributes.position
for (let i = 0; i < capPos.count; i++) {
  let y = capPos.getY(i),
    x = capPos.getX(i),
    z = capPos.getZ(i)
  if (y < 0) capPos.setY(i, y + 0.11 * (x ** 2 + z ** 2))
}
lanternCap.computeVertexNormals()
