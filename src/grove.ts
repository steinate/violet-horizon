import * as T from 'three'
import { V, TAU, sin, cos, canvas, random, PI, Q, Y, lerp } from './base'
import { breeze } from './paint'

// A continuous bark mesh, parallel transported frames and root fluting.
function treeMesh(seed: number) {
  const r = random(seed),
    points: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    crowns: T.Vector3[] = [],
    sprigs: T.Vector3[] = []
  function sweep(nodes: T.Vector3[], widths: number[], steps: number, segments: number) {
    const curve = new T.CatmullRomCurve3(nodes)
    let right = V(0, 0, 1),
      base = points.length / 3
    for (let i = 0; i <= steps; i++) {
      let t = i / steps,
        v = curve.getPoint(t),
        f = curve.getTangent(t),
        at = Math.min(widths.length - 2, Math.floor(t * (widths.length - 1))),
        w = lerp(widths[at], widths[at + 1], t * (widths.length - 1) - at)
      right.addScaledVector(f, -right.dot(f)).normalize()
      const across = V().crossVectors(f, right)
      for (let j = 0; j <= segments; j++) {
        let a = (j * TAU) / segments + 0.6 * t,
          h = w * (1 + 0.13 * sin(a * 5 + t * 4) + 0.095 * cos(a * 3))
        let n = right.clone().multiplyScalar(cos(a)).addScaledVector(across, sin(a))
        points.push(...v.clone().addScaledVector(n, h).toArray())
        normals.push(...n.toArray())
        uv.push(j / segments, t)
        let k = base + i * (segments + 1) + j
        if (i && j) ix.push(k - segments - 2, k - segments - 1, k, k - segments - 2, k, k - 1)
      }
    }
  }
  const ax = 0.25 + r() * 0.45
  let b = V(-0.18, 1.18, 0),
    p = V(ax, 2.35, 0.05),
    upper = V(ax - 0.26, 3.49, -0.36)
  sweep(
    [V(0, -0.85, 0), V(0, 0, 0), V(-0.14, 0.71, 0.03), b, p, upper, V(0.05, 4.74, -0.8)],
    [0.5, 0.44, 0.32, 0.288, 0.219, 0.128, 0.018],
    18,
    10,
  )
  for (let k = 0; k < 6; k++) {
    let a = (TAU * k) / 6
    const u = V(cos(a), 0, sin(a))
    sweep(
      [
        b.clone().multiplyScalar(0.68),
        u
          .clone()
          .multiplyScalar(0.45)
          .add(V(0, 0.12, 0)),
        u
          .clone()
          .multiplyScalar(1.34)
          .add(V(0, -0.24, 0)),
      ],
      [0.16, 0.164, 0.015],
      4,
      5,
    )
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r() * 0.56,
      L = 1.92 + 1.93 * r(),
      h = 3.23 + r() * 1.62 + (i === 7 ? 0.75 : 0)
    const radial = (w, y, rot = 0) => V(w * cos(a + rot), y, w * sin(a + rot))
    const start = i % 3 === 0 ? b : i % 3 === 1 ? p : upper
    const mid = radial(L * 0.53, h - 0.76, 0.23),
      knuckle = radial(L * 0.81, h - 0.35, -0.13),
      tip = radial(L, h)
    sweep(
      [
        start,
        start
          .clone()
          .lerp(mid, 0.55)
          .add(V(-0.26, 0.32, -0.11)),
        mid,
        knuckle,
        tip,
      ],
      [i % 3 === 0 ? 0.206 : 0.139, 0.136, 0.102, 0.052, 0.016],
      9,
      6,
    )
    crowns.push(tip)
    for (let d of [-1, 1]) {
      const stem = d > 0 ? mid : knuckle,
        end = radial(L * (0.75 + r() * 0.32), h - 0.44 + r() * 1.41, d * 0.43)
      sweep(
        [
          stem,
          stem
            .clone()
            .lerp(end, 0.56)
            .add(V(0.05, -0.18, 0.14)),
          end,
        ],
        [0.068, 0.038, 0.004],
        5,
        4,
      )
      crowns.push(end)
      const drop = stem
        .clone()
        .lerp(end, 0.72)
        .add(V(-0.2, -0.41, d * 0.36))
      sweep(
        [
          stem,
          drop
            .clone()
            .lerp(stem, 0.44)
            .add(V(0, 0.16, 0)),
          drop,
        ],
        [0.032, 0.021, 0.004],
        3,
        3,
      )
      sprigs.push(drop)
    }
  }
  const geo = new T.BufferGeometry()
  for (let [name, arr, n] of [
    ['position', points, 3],
    ['normal', normals, 3],
    ['uv', uv, 2],
  ] as const)
    geo.setAttribute(name, new T.Float32BufferAttribute(arr, n))
  geo.setIndex(ix)
  return { geo, crowns, sprigs }
}
export const trunks = Array.from({ length: 4 }, (_, i) => treeMesh(221 + i * 131))
export const woodgrain = canvas(512, (c, r) => {
  c.fillStyle = '#604254'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 1800; i++) {
    let x = r() * 512,
      y = r() * 540,
      w = 1 + 10 * r() ** 3,
      h = r() * 112
    c.fillStyle = ['#a4685c38', '#291e384a', '#c4987c38', '#231a3530'][i % 4]
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + w, y - h * 0.33, x + w * 1.2, y - h * 0.66, x - 3, y - h)
    c.lineTo(x - 1, y - h * 0.5)
    c.fill()
  }
})
function crownArt() {
  return canvas(768, (c, r) => {
    // Paint flower clusters in height order so lit edges sit above the shaded base.
    let pts = Array.from({ length: 85 }, () => {
      let a = TAU * r(),
        d = Math.sqrt(r())
      return [384 + cos(a) * d * 291, 392 + d * sin(a) * 248]
    })
    pts.sort((a, b) => b[1] - a[1])
    for (const [x, y] of pts) {
      const rad = 48 + 57 * r(),
        tone = r() * 12
      for (let j = 0; j < 99; j++) {
        let a = TAU * r(),
          d = Math.sqrt(r()) * rad,
          px = x + cos(a) * d,
          py = y + sin(a) * d * 0.82,
          size = 5 + r() * 11
        let l = Math.min(98, 82 - ((py - 384) / 768) * 27 - (py - y) * 0.13 + tone - 9 + r() * 11)
        c.fillStyle = 'hsl(' + (319 + 24 * r()) + ' 89% ' + l + '%)'
        c.beginPath()
        if (j % 4 === 0) {
          for (let k = 0; k < 5; k++) {
            let u = a + (k * TAU) / 5
            c.moveTo(px, py)
            c.ellipse(
              px + cos(u) * size * 0.61,
              py + sin(u) * size * 0.61,
              size * 0.7,
              size * 0.48,
              u,
              0,
              TAU,
            )
          }
          c.fill()
          c.fillStyle = '#ffc9ad'
          c.beginPath()
          c.arc(px, py, size * 0.2, 0, TAU)
        } else c.ellipse(px, py, size * 1.38, size * 0.68, a, 0, TAU)
        c.fill()
      }
    }
  })
}
const flowers = crownArt()
export const sakura = new T.MeshLambertMaterial({
  map: flowers,
  alphaTest: 0.46,
  side: T.DoubleSide,
  emissive: 0x442032,
})
breeze(sakura, 0.022)
export const clump = new T.PlaneGeometry(1, 1, 3, 3)
const pos = clump.attributes.position
for (let i = 0; i < pos.count; i++) {
  let x = pos.getX(i),
    y = pos.getY(i)
  pos.setZ(i, 0.29 - (x * x + y * y) * 0.7)
}
clump.computeVertexNormals()
export function canopy(
  place: Function,
  R: any,
  x: number,
  k: number,
  tint: number,
  s: number,
  bark: T.Material,
) {
  const rnd = random(Math.round(s * 127 + 321 * x)),
    tree = trunks[Math.floor(rnd() * 4)]
  const q = Q().setFromAxisAngle(Y, R.yaw + rnd() * TAU),
    base = R.at(x, x < -8 ? 1.91 : x < 0 ? 0.34 : x > 9 ? -0.55 : -0.19)
  const transform = (p: T.Vector3) => p.clone().multiplyScalar(k).applyQuaternion(q).add(base)
  place(tree.geo, bark, base, k, k, k, q)
  const shade =
    tint === 0xfffbff ? [0xfff8fa, 0xfff1fa, 0xffd9ed, 0xfffaf6][Math.floor(rnd() * 4)] : tint
  for (let p of tree.crowns) {
    for (let i = 0; i < 2; i++) {
      let width = k * (2.4 + rnd() * 1.6)
      const rot = Q().setFromEuler(
        new T.Euler(0.22 + rnd() * 0.84, rnd() * PI + i * PI, (rnd() - 0.5) * 0.58, 'YXZ'),
      )
      place(
        clump,
        sakura,
        transform(p.clone().add(V(0.14 * i, 0.28 * i, 0.12 * i))),
        width,
        width * (0.5 + rnd() * 0.23),
        width * 0.65,
        rot,
        shade,
      )
    }
  }
  for (let p of tree.sprigs) {
    const rot = Q().setFromEuler(new T.Euler(0.19, rnd() * TAU, rnd() - 0.5, 'YXZ'))
    place(clump, sakura, transform(p), 1.26 * k, 0.89 * k, k * 0.42, rot, shade)
  }
}
