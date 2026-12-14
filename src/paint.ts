import * as T from 'three'
import { canvas, TAU, cos, sin, clock, PI, random } from './base'
export function paving() {
  return canvas(2048, (c, r) => {
    function poly(points: number[][], style: string) {
      c.fillStyle = style
      c.beginPath()
      for (let [x, y] of points) c.lineTo(x, y)
      c.closePath()
      c.fill()
    }
    c.fillStyle = '#756678'
    c.fillRect(0, 0, 2048, 2048)
    for (let j = 0; j < 16; j++) {
      let y = j * 128,
        b = 0,
        w = 2048 / (5 + Math.floor(r() * 3)),
        shift = r() * w
      for (let i = -1; i < 2048 / w; i++) {
        let x = i * w + shift + b,
          e = i + 1 >= 2048 / w ? 0 : r() * 70 - 35
        let W = w + e - b
        b = e
        let u = x + W - 3,
          v = y + 126
        let points = [
          [x + 7, y + 2],
          [u - 8, y + 2],
          [u, y + 10],
          [u, v - 6],
          [u - 7, v],
          [x + 12, v],
          [x + 2, v - 10],
          [x + 2, y + 13],
        ]
        poly(points, '#eee3e1')
        let value = 70 + r() * 12
        poly(
          points.map(([x, y]) => [x + 1, y + 3]),
          'hsl(' + (225 + r() * 55) + ' 12% ' + value + '%)',
        )
        c.save()
        c.clip()
        for (let k = 0; k < 115; k++) {
          let px = x + r() * W,
            py = y + r() * 128,
            t = r() ** 4 * 60 + 1
          poly(
            [
              [px, py],
              [px - t, py - t * 0.52],
              [px + t, py - t * 0.36],
              [px + t * 0.7, py + t * 0.13],
            ],
            r() > 0.45 ? '#fff9f30e' : '#6756850b',
          )
        }
        if (r() < 0.23) {
          c.strokeStyle = '#6b627c66'
          c.lineWidth = 1.8
          c.beginPath()
          c.moveTo(x, y + 22)
          c.lineTo(x + 45, y + 28)
          c.lineTo(x + 72, y + 20)
          c.lineTo(x + 107, y - 4)
          c.stroke()
        }
        c.restore()
      }
    }
    for (let x of [34, 2014]) {
      c.fillStyle = '#84757d'
      c.fillRect(x - 34, 0, 68, 2048)
      for (let y = 0; y < 2048; y += 256) {
        c.fillStyle = '#c8b5a5'
        c.fillRect(x - 32, y + 2, 64, 251)
        c.fillStyle = '#f6e0c3'
        c.fillRect(x - 28, y + 3, 5, 246)
        poly(
          [
            [x, y + 89],
            [x - 15, y + 128],
            [x, y + 167],
            [x + 15, y + 128],
          ],
          '#9a7980',
        )
      }
    }
    for (let i = 0; i < 1470; i++) {
      let x = r() ** 3 * 1024,
        y = r() * 2048
      if (r() < 0.5) x = 2048 - x
      c.fillStyle = r() > 0.25 ? '#ffceea' : '#fa90b4'
      c.beginPath()
      c.ellipse(x, y, 2 + r() * 5, 1 + r() * 3, r() * TAU, 0, TAU)
      c.fill()
    }
  })
}
export function field() {
  return canvas(512, (c, r) => {
    c.fillStyle = '#7fa865'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 8800; i++) {
      let x = r() * 512,
        y = r() * 512
      c.fillStyle = ['#fff78542', '#2268584a', '#b1dd6729'][i % 3]
      c.beginPath()
      c.ellipse(x, y, r() * 14, r() * 5, r() * TAU, 0, TAU)
      c.fill()
    }
  })
}
export function blossoms() {
  return canvas(512, (c, r) => {
    for (let j = 0; j < 76; j++) {
      let a = r() * TAU,
        d = Math.sqrt(r()) * 201,
        x = 256 + d * sin(a),
        y = 256 + d * cos(a) * 0.85
      for (let i = 0; i < 90; i++) {
        let b = r() * TAU,
          u = r() ** 0.76 * 59,
          px = x + sin(b) * u,
          py = y + cos(b) * u
        c.fillStyle = ['#ffe3f4', '#ffc3df', '#ffadd4', '#f183b4', '#cb619c', '#fff3f6'][
          Math.floor(r() * 6)
        ]
        c.beginPath()
        c.ellipse(px, py, 3 + r() * 9, 2 + r() * 5, r() * PI, 0, TAU)
        c.fill()
      }
    }
  })
}
export function meadow() {
  return canvas(512, (c, r) => {
    for (let i = 0; i < 105; i++) {
      let x = r() * 512,
        h = 70 + r() * 376,
        dx = r() * 120 - 60,
        w = 5 + r() * 11
      const gr = c.createLinearGradient(0, 512, 0, 512 - h)
      gr.addColorStop(0, '#1e5747')
      gr.addColorStop(1, r() > 0.4 ? '#e2f785' : '#8fce62')
      c.fillStyle = gr
      c.beginPath()
      c.moveTo(x, 512)
      c.quadraticCurveTo(x, 512 - h * 0.44, x + dx, 512 - h)
      c.lineTo(x + w, 512)
      c.fill()
      if (i % 10 === 0) {
        c.fillStyle = ['#fff1b0', '#fff9fa', '#ffa6d7'][i % 3]
        for (let j = 0; j < 5; j++) {
          let a = (TAU * j) / 5
          c.beginPath()
          c.ellipse(x + dx + 13 * cos(a), 512 - h + 13 * sin(a), 13, 8, a, 0, TAU)
          c.fill()
        }
        c.fillStyle = '#ffb442'
        c.beginPath()
        c.arc(x + dx, 512 - h, 7, 0, TAU)
        c.fill()
      }
    }
  })
}
export function breeze(m: T.Material, power: number) {
  m.customProgramCacheKey = () => String(power)
  m.onBeforeCompile = (s) => {
    s.uniforms.time = clock
    s.vertexShader =
      'uniform float time;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   #ifdef USE_INSTANCING
   transformed.x+=${power}*uv.y*sin(time*1.7+instanceMatrix[3].z*1.3+instanceMatrix[3].x*.59+uv.y*1.8);
   #endif`,
      )
  }
}
export function grain(stone = false) {
  return canvas(512, (c, r) => {
    c.fillStyle = stone ? '#d1ccd9' : '#ece1de'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = i % 4 ? '#67475c21' : '#ffffff59'
      c.beginPath()
      c.ellipse(
        r() * 512,
        r() * 512,
        r() * 2 + 0.35,
        r() * (stone ? 5 : 96),
        stone ? r() * TAU : r() * 0.085,
        0,
        TAU,
      )
      c.fill()
    }
    if (!stone) for (let j = 0; j < 8; j++) c.fillRect(j * 64, 0, 2, 512)
  })
}
export function banner(text: string) {
  return canvas(256, (c, r) => {
    c.fillStyle = '#493061'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#6d467c'
    c.fillRect(7, 7, 242, 242)
    c.strokeStyle = '#f6c577'
    c.lineWidth = 3
    c.strokeRect(13, 13, 230, 230)
    c.fillStyle = '#fff5cd'
    c.textAlign = 'center'
    c.font = 'bold 151px Songti SC,serif'
    c.fillText(text, 128, 177)
  })
}
export function boardwalk() {
  return canvas(1024, (c, r) => {
    c.fillStyle = '#523940'
    c.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 32; j++) {
      let y = j * 32
      c.fillStyle = 'hsl(' + (20 + r() * 12) + ' 29% ' + (51 + r() * 15) + '%)'
      c.fillRect(0, y, 1024, 30)
      c.fillStyle = '#ffe5c79c'
      c.fillRect(0, y, 1024, 2)
      for (let i = 0; i < 85; i++) {
        c.fillStyle = r() < 0.45 ? '#ffe3b426' : '#5324381c'
        c.fillRect(r() * 1024, y + 3 + r() * 25, r() * 145, 1 + r() * 2)
      }
      for (let x of [28, 104, 920, 996]) {
        c.fillStyle = '#644243'
        c.beginPath()
        c.arc(x, y + 15, 3, 0, TAU)
        c.fill()
      }
    }
  })
}
