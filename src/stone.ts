import * as T from 'three'
import { canvas, PI, TAU, cos, sin, clock } from './base'
// Stone colour, bevel and relief are generated together. Subtle grit survives at close angles.
export function flagstones() {
  const size = 2048,
    heights = document.createElement('canvas')
  heights.width = heights.height = size
  const h = heights.getContext('2d')!
  const color = canvas(size, (c, r) => {
    c.fillStyle = '#494259'
    c.fillRect(0, 0, size, size)
    h.fillStyle = '#181818'
    h.fillRect(0, 0, size, size)
    function stone(x: number, y: number, w: number, l: number, edge = false) {
      const cut = () => 4 + r() ** 3 * 18
      const path = new Path2D()
      const corners = [
        [x + cut(), y],
        [x + w * 0.52, y + r() * 3],
        [x + w - cut(), y],
        [x + w, y + cut()],
        [x + w - r() * 4, y + l - cut()],
        [x + w - cut(), y + l],
        [x + cut(), y + l],
        [x, y + l - cut()],
        [x, y + cut()],
      ]
      corners.forEach(([u, v]) => path.lineTo(u, v))
      path.closePath()
      h.fillStyle = '#aeaeae'
      h.fill(path)
      h.strokeStyle = '#555'
      h.lineWidth = 4
      h.stroke(path)
      const tone = edge ? 54 + r() * 10 : 61 + r() * 13,
        hue = 211 + 34 * r()
      c.fillStyle = 'hsl(' + hue + ' 13% ' + tone + '%)'
      c.fill(path)
      c.save()
      c.clip(path)
      const gradient = c.createLinearGradient(x, y, x + w * 0.28, y + l)
      gradient.addColorStop(0, '#fff7da50')
      gradient.addColorStop(0.43, '#efd5d629')
      gradient.addColorStop(1, '#37366125')
      c.fillStyle = gradient
      c.fillRect(x, y, w, l)
      for (let j = 0; j < 245; j++) {
        const u = x + r() * w,
          v = y + r() * l,
          d = 1 + 85 * r() ** 4
        c.fillStyle = ['#fffce511', '#53476215', '#eaccbb12', '#4c5c7810'][j % 4]
        c.beginPath()
        c.moveTo(u - d, v)
        c.lineTo(u - d * 0.43, v - d * 0.23)
        c.lineTo(u + d * 0.38, v - d * 0.36)
        c.lineTo(u + d * 0.81, v)
        c.lineTo(u, v + d * 0.42)
        c.fill()
      }
      for (let j = 0; j < 5; j++) {
        let u = x + r() * w,
          v = j % 2 ? y : y + l
        c.fillStyle = '#63596b80'
        c.beginPath()
        c.moveTo(u - 9, v)
        c.lineTo(u, v + (j % 2 ? 1 : -1) * r() * 10)
        c.lineTo(u + 15, v)
        c.fill()
      }
      if (r() < 0.43) {
        let u = x + r() * w,
          v = y
        c.strokeStyle = '#584f6870'
        c.lineWidth = 1.8
        c.beginPath()
        c.moveTo(u, v)
        for (let j = 0; j < 7; j++) {
          u += r() * 37 - 11
          v += r() * 19
          c.lineTo(u, v)
        }
        c.stroke()
      }
      c.strokeStyle = '#fff1d884'
      c.lineWidth = 5
      c.stroke(path)
      c.translate(0, -4)
      c.strokeStyle = '#28224066'
      c.lineWidth = 9
      c.stroke(path)
      c.restore()
    }
    const margin = 130
    for (let j = 0; j < 12; j++) {
      let x = margin,
        y = (j * size) / 12,
        n = 4 + Math.floor(r() * 3)
      for (let i = 0; i < n; i++) {
        let nx = margin + ((i + 1) * (size - margin * 2)) / n + (i === n - 1 ? 0 : r() * 184 - 92)
        stone(x + 1, y + 1, nx - x - 3, size / 12 - 3)
        x = nx
      }
    }
    for (let d of [0, 1])
      for (let j = 0; j < 6; j++) {
        const x = d * (size - margin),
          y = (j * size) / 6
        stone(x + 3, y + 2, margin - 6, size / 6 - 4, true)
        c.strokeStyle = '#ffedc08c'
        c.lineWidth = 4
        c.strokeRect(x + 15, y + 13, margin - 30, size / 6 - 26)
        c.save()
        c.translate(x + margin * 0.5, y + size / 12)
        c.rotate(PI / 4)
        for (let i of [20, 32]) c.strokeRect(-i, -i, i * 2, i * 2)
        c.restore()
      }
    for (let i = 0; i < 9000; i++) {
      let x = 415 * r() ** 3
      if (i % 2) x = size - x
      const y = r() * size
      c.fillStyle = ['#63763f80', '#34564050', '#9aab5460', '#3945224d'][i % 4]
      c.beginPath()
      c.ellipse(x, y, r() * 14 + 1, r() * 10, r() * PI, 0, TAU)
      c.fill()
    }
    for (let i = 0; i < 1600; i++) {
      let x = 1024 * r() ** 3,
        y = r() * size
      if (i % 2) x = size - x
      c.save()
      c.translate(x, y)
      c.rotate(r() * TAU)
      c.scale(0.42 + r(), 0.46 + r())
      c.fillStyle = '#592d5860'
      c.beginPath()
      c.ellipse(0, 2, 6, 4, 0, 0, TAU)
      c.fill()
      c.fillStyle = ['#ffc4e2', '#ffe6f5', '#eea1be', '#df82a7'][i % 4]
      c.beginPath()
      c.moveTo(-7, 0)
      c.quadraticCurveTo(-1, -7, 7, -3)
      c.lineTo(4, 0)
      c.lineTo(7, 2)
      c.quadraticCurveTo(2, 7, -7, 0)
      c.fill()
      c.restore()
    }
  })
  const map = new T.CanvasTexture(heights)
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshPhongMaterial({
    map: color,
    bumpMap: map,
    bumpScale: 0.004,
    shininess: 15,
    specular: 0x181425,
  })
}
