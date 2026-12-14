import { canopy, woodgrain, sakura, clump } from './grove'
import { tiles, under, glazed, lanternPaper, lanternCap } from './roof'
import { flagstones } from './stone'
import * as T from 'three'
import {
  V,
  Q,
  X,
  Y,
  Z,
  TAU,
  PI,
  random,
  cos,
  sin,
  abs,
  max,
  min,
  mod,
  lerp,
  smooth,
  clock,
} from './base'
import { road, zone, height, length, wrap, lookouts } from './route'
import { grain, boardwalk, banner, breeze, paving, field, blossoms, meadow } from './paint'
const lam = (color: number, map?: T.Texture) => new T.MeshLambertMaterial({ color, map: map || null })
const cover = (map: T.Texture) =>
  new T.MeshLambertMaterial({ map, alphaTest: 0.42, side: T.DoubleSide, shadowSide: T.DoubleSide })
const bark = lam(0xffecee, woodgrain),
  stone = lam(0x98909b),
  red = lam(0xb53632),
  wood = lam(0x733a39),
  roof = lam(0x393454),
  gold = lam(0xffca6b),
  rope = lam(0xda9963),
  paper = lam(0xffedd6)
roof.side = T.DoubleSide
const flame = new T.MeshBasicMaterial({ color: 0xffe3a2 }),
  scarlet = lanternPaper
const cube = new T.BoxGeometry(),
  pole = new T.CylinderGeometry(1, 1, 1, 12),
  twig = new T.CylinderGeometry(0.58, 1, 1, 8),
  leaf = new T.PlaneGeometry(),
  orb = new T.SphereGeometry(1, 12, 8),
  rock = new T.DodecahedronGeometry(1, 0)
const tile = sakura,
  grass = cover(meadow())

breeze(grass, 0.09)
const timber = grain(),
  marble = grain(true),
  deck = lam(0xfffafa, boardwalk())
for (let m of [wood, roof, red]) m.map = timber
stone.map = marble
const signs = [...'茶湯宿酒花'].map((t) => lam(0xffffff, banner(t)))
const purpleDye = lam(0x864974),
  sand = lam(0xffdfaa, marble)
const stream = new T.MeshLambertMaterial({
  color: 0x88e1ff,
  emissive: 0x30578b,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.89,
})
stream.onBeforeCompile = (s) => {
  s.uniforms.t = clock
  s.vertexShader =
    'varying vec2 flow;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nflow=uv;')
  s.fragmentShader =
    'varying vec2 flow; uniform float t;\n' +
    s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight+=vec3(.44,.68,.75)*smoothstep(.38,.89,sin(flow.x*91.+sin(flow.y*6.+t*2.))+cos(flow.x*50.+t)*sin(flow.y*15.+t*4.));
 #include <opaque_fragment>`,
    )
}
const soil = lam(0xffffff, field()),
  pave = flagstones()
deck.side = soil.side = pave.side = T.DoubleSide
// Multi-scale patches of sun and cool canopy shade, independent of shadow-map range.
for (const m of [soil, pave, deck])
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 wp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;')
    s.fragmentShader =
      'varying vec3 wp;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 vec2 p=wp.xz;
 float f=cos(p.x*1.12+p.y*.46)+sin(p.y*1.6-p.x*.7)+sin(4.3*p.x+3.7*p.y)*.32+cos(p.y*7.-p.x*8.)*.32+sin(p.y*19.+p.x*9.)*.15;
 outgoingLight*=.95+.115*sin(.275*p.x)*cos(.77*p.y);
 outgoingLight*=mix(vec3(.62,.68,.89),vec3(1.19,1.11,1.06),smoothstep(-.4,.05,f));
 #include <opaque_fragment>`,
      )
  }
export type Obstacle = { s: number; x: number; r: number; h: number }
export const obstacles: Obstacle[] = []
const sections = 60,
  span = length / sections
type Item = { g: T.BufferGeometry; m: T.Material; mat: T.Matrix4[]; tint: T.Color[] }
function build(id: number) {
  const group = new T.Group(),
    bins = new Map<string, Item>(),
    start = id * span,
    r = random(id * 3901 + 88)
  const axis = (v: T.Vector3, a: number) => Q().setFromAxisAngle(v, a)
  function place(
    g: T.BufferGeometry,
    m: T.Material,
    p: T.Vector3,
    x: number,
    y: number,
    z: number,
    q = Q(),
    tint = 0xffffff,
  ) {
    let key = g.id + '_' + m.id
    if (!bins.has(key)) bins.set(key, { g, m, mat: [], tint: [] })
    let b = bins.get(key)
    b.mat.push(new T.Matrix4().compose(p, q, V(x, y, z)))
    b.tint.push(new T.Color(tint))
  }
  function rod(a: T.Vector3, b: T.Vector3, w: number, m: T.Material, taper = false) {
    place(
      taper ? twig : pole,
      m,
      a.clone().lerp(b, 0.5),
      w,
      a.distanceTo(b) + (taper ? w * 0.82 : 0),
      w,
      Q().setFromUnitVectors(Y, b.clone().sub(a).normalize()),
    )
  }
  function strip(xs: number[], mat: T.Material) {
    let vertices = [],
      uv = [],
      ix = [],
      n = xs.length
    for (let j = 0; j <= 40; j++) {
      const s = start + j,
        R = road(s)
      for (let i = 0; i < n; i++) {
        const hard = mat !== soil,
          x = xs[i],
          u = abs(x),
          k = max(0, u - 4),
          h =
            x < 0
              ? k *
                0.54 *
                (0.9 + 0.34 * sin((s * TAU * 103) / 2400) + 0.15 * sin((s * TAU * 348) / 2400))
              : -k * 0.13 - k * k * 0.034
        vertices.push(...R.at(x, hard ? 0 : h - 0.045).toArray())
        uv.push(hard ? x / 7 + 0.5 : x * 0.19, s / (hard ? 6 : 5))
        const a = j * n + i
        if (j && i) ix.push(a - n - 1, a - 1, a, a - n - 1, a, a - n)
      }
    }
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(ix)
    g.computeVertexNormals()
    let mesh = new T.Mesh(g, mat)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  strip([-32, -24, -17, -12, -9, -7, -6, -5, -4, -3.4, 0, 3.4, 4, 5, 7, 10, 15, 22, 30, 45], soil)
  strip([-3.5, 0, 3.5], start >= 560 && start < 800 ? deck : pave)
  function tree(s: number, x: number, k: number, tint: number) {
    const R = road(s)
    canopy(place, R, x, k, tint, s, bark)
    if (Math.abs(x) < 7 && Math.floor(s / 8) % 3 === 1) {
      const dir = -Math.sign(x)
      const top = R.at(x + dir * 1.41, 3.13)
      rod(R.at(x, 2.14), top, 0.061, bark, true)
      rod(top, R.at(x + dir * 1.41, 2.48), 0.015, rope)
      const lantern = top.clone().add(V(0, -0.84, 0))
      place(orb, scarlet, lantern, 0.205, 0.31, 0.205)
      for (let side of [-1, 1]) {
        place(pole, roof, lantern.clone().add(V(0, 0.276 * side, 0)), 0.142, 0.068, 0.142)
        place(pole, gold, lantern.clone().add(V(0, 0.244 * side, 0)), 0.156, 0.023, 0.156)
      }
      place(pole, rope, lantern.clone().add(V(0, -0.425, 0)), 0.023, 0.24, 0.023)
    }
    obstacles.push({ s, x, r: 0.39 * k, h: 5 })
  }
  function frame(s: number, x: number) {
    let R = road(s),
      q = axis(Y, R.yaw)
    const pt = (a, b, c) => V(a, b, c).applyQuaternion(q).add(R.at(x))
    function box(
      m: T.Material,
      a: number,
      b: number,
      c: number,
      w: number,
      h: number,
      d: number,
      tilt = 0,
      roll = 0,
    ) {
      place(cube, m, pt(a, b, c), w, h, d, q.clone().multiply(axis(X, tilt)).multiply(axis(Z, roll)))
    }
    return { pt, box, q }
  }
  function lantern(s: number, x: number) {
    const { pt, box } = frame(s, x)
    for (let [y, w, h] of [
      [0.12, 0.62, 0.29],
      [0.32, 0.45, 0.14],
      [0.73, 0.22, 0.78],
      [1.12, 0.55, 0.13],
      [1.65, 0.65, 0.1],
      [1.76, 0.46, 0.13],
      [1.86, 0.29, 0.1],
    ])
      box(stone, 0, y, 0, w, h, w)
    box(flame, 0, 1.39, 0, 0.35, 0.43, 0.35)
    for (let d of [-1, 1]) for (let f of [-1, 1]) box(roof, 0.18 * d, 1.4, 0.18 * f, 0.04, 0.45, 0.04)
    place(orb, stone, pt(0, 2.1, 0), 0.1, 0.14, 0.1)
    place(lanternCap, stone, pt(0, 1.807, 0), 0.67, 0.98, 0.67, axis(Y, road(s).yaw + PI / 4))
    for (const d of [-1, 1]) {
      box(roof, 0, 1.395, 0.18 * d, 0.026, 0.42, 0.028)
      box(roof, 0.18 * d, 1.395, 0, 0.026, 0.42, 0.028)
      box(gold, 0, 1.42, 0, 0.41, 0.026, 0.41)
    }
    obstacles.push({ s, x, r: 0.34, h: 2.1 })
  }
  function gate(s: number) {
    const { pt, box, q } = frame(s, 0)
    for (let d of [-1, 1]) {
      let x = 3.02 * d
      rod(pt(x, -0.06, 0), pt(x * 0.937, 5.4, 0), 0.193, red)
      for (let [y, h, w, m] of [
        [0.17, 0.34, 0.365, stone],
        [0.64, 0.7, 0.232, roof],
        [1, 0.08, 0.245, gold],
        [4, 0.11, 0.234, gold],
        [5.16, 0.21, 0.273, roof],
      ] as const)
        place(pole, m, pt(x * (1 - y * 0.012), y, 0), w, h, w)
      box(red, 3.53 * d, 5.45, 0, 1.8, 0.29, 0.49, 0, d * 0.14)
      box(roof, 3.58 * d, 5.65, 0, 1.97, 0.16, 0.73, 0, d * 0.14)
      box(gold, 3.58 * d, 5.54, 0, 1.97, 0.04, 0.75, 0, d * 0.14)
      obstacles.push({ s, x, r: 0.34, h: 5.6 })
      box(rope, d * 2.47, 3.69, 0, 0.024, 0.69, 0.024)
      place(orb, scarlet, pt(d * 2.47, 3.32, 0), 0.19, 0.29, 0.19)
      for (let j of [-1, 1]) box(gold, d * 2.47, 3.32 + j * 0.27, 0, 0.21, 0.062, 0.21)
    }
    box(red, 0, 5.34, 0, 5.53, 0.32, 0.5)
    box(roof, 0, 5.52, 0, 5.54, 0.17, 0.73)
    box(gold, 0, 5.419, 0, 5.54, 0.04, 0.75)
    box(red, 0, 4.21, 0, 7.52, 0.22, 0.28)
    box(gold, 0, 4.73, 0, 0.69, 1, 0.22)
    box(roof, 0, 4.73, 0, 0.59, 0.91, 0.26)
    for (let d of [-1, 1]) {
      box(gold, 0, 4.73, d * 0.143, 0.28, 0.28, 0.02, 0, PI / 4)
      box(purpleDye, 0, 4.73, d * 0.163, 0.18, 0.18, 0.025, 0, PI / 4)
      for (let f of [-1, 1]) {
        box(roof, 3.78 * f, 4.21, 0, 0.12, 0.27, 0.34)
        box(gold, 2.82 * f, 4.61, d * 0.195, 0.36, 0.36, 0.043, 0, PI / 4)
        box(roof, 2.82 * f, 4.61, d * 0.22, 0.24, 0.24, 0.045, 0, PI / 4)
      }
    }
    for (let j = -10; j < 10; j++) {
      let p = (i) => pt(i * 0.285, 3.48 + i * i * 0.0055, 0.04)
      rod(p(j), p(j + 1), 0.034, rope)
      if (j % 3 === 0)
        for (let k = 0; k < 3; k++)
          box(
            paper,
            j * 0.285 + 0.036 * (k % 2),
            3.4 + j * j * 0.0055 - k * 0.086,
            0.04,
            0.092,
            0.13,
            0.018,
            0,
            k % 2 ? 0.48 : -0.48,
          )
    }
  }
  function house(s: number, x: number, levels: number) {
    const { pt, box, q } = frame(s, x)
    box(stone, 0, -0.92, 0, 6.6, 2.4, 6.8)
    for (let i = 0; i < levels; i++) {
      let y = i * 3.15,
        w = 3 - i * 0.34
      box(i ? paper : wood, 0, y + 1.65, 0, w * 2, 2.83, w * 2)
      for (let d of [-1, 1]) {
        for (let a of [-1, 1]) {
          box(red, d * w, y + 1.61, a * w, 0.24, 3.3, 0.24)
          box(wood, 0, y + 2.64, a * w, 2 * w + 0.55, 0.23, 0.26)
        }
        for (let j = -2; j <= 2; j++) {
          box(flame, d * w, y + 1.6, j * 0.82, 0.14, 1.49, 0.72)
          for (let z of [-0.19, 0, 0.19])
            box(wood, d * (w + 0.082), y + 1.6, j * 0.82 + z, 0.045, 1.5, 0.039)
        }
        for (let j of [1, 1.6, 2.22]) box(wood, d * (w + 0.1), y + j, 0, 0.09, 0.092, w * 2)
        box(red, d * (w + 0.28), y + 2.61, 0, 0.8, 0.14, 4.98)
        for (let j of [-1, 1]) {
          place(orb, scarlet, pt(d * (w + 0.63), y + 2.1, 2 * j), 0.21, 0.38, 0.21)
          box(gold, d * (w + 0.63), y + 1.69, 2 * j, 0.17, 0.14, 0.17)
        }
        const eave = w + 1.09
        const turn = q.clone().multiply(axis(Y, (d * PI) / 2))
        for (const [geo, material] of [
          [tiles, glazed],
          [under, roof],
        ] as const)
          place(geo, material, pt(0, y + 3.08, 0), eave, 1, eave, turn)
        for (let l = -8; l <= 8; l++) {
          const u = l / 9,
            z = eave * u,
            ey = y + 3.02 + 0.43 * u ** 4 + 0.075 * u * u
          const at = (s) => pt(d * eave, ey, z + s)
          box(wood, d * (eave - 0.06), ey - 0.053, z, 0.17, 0.246, eave * 0.118, 0, 0)
          box(gold, d * (eave + 0.034), ey + 0.004, z, 0.037, 0.038, eave * 0.119)
          box(wood, d * (w + 0.375), ey - 0.24, z, 1.14, 0.119, 0.137)
          box(paper, d * (eave - 0.1), ey - 0.24, z, 0.059, 0.1, 0.13)
          rod(pt(d * (eave - 0.04), ey + 0.058, z), pt(d * (eave + 0.074), ey + 0.058, z), 0.076, roof)
          rod(pt(d * (eave + 0.073), ey + 0.058, z), pt(d * (eave + 0.084), ey + 0.058, z), 0.047, gold)
        }
        for (let side of [-1, 1]) {
          const corner = pt(d * eave, y + 3.57, eave * side)
          const top = corner.clone().add(V(0.19 * d, 0.29, 0.21 * side).applyQuaternion(q))
          rod(corner, top, 0.086, gold, true)
          rod(pt(d * w, y + 2.32, w * side), pt(d * (w + 0.65), y + 2.84, w * side), 0.083, red)
          for (let j = 0; j <= 8; j++) {
            const u = j / 8,
              xc = w + 0.99 - u * eave,
              zc = (0.65 + 0.35 * (1 - u)) * eave * side
            const yp = y + 3.08 + 1.68 * u ** 1.76 + 0.43 * (1 - u) ** 3 + 0.075
            if (j < 8) {
              let un = (j + 1) / 8
              const pa = pt(d * xc, yp, zc),
                pb = pt(
                  d * (w + 0.99 - un * eave),
                  y + 3.155 + 1.68 * un ** 1.76 + 0.43 * (1 - un) ** 3,
                  (1 - 0.35 * un) * eave * side,
                )
              rod(pa, pb, 0.103, roof)
              rod(pa.clone().add(V(0, 0.096, 0)), pb.clone().add(V(0, 0.096, 0)), 0.026, gold)
            }
          }
        }
        if (i > 0) {
          box(red, d * (w + 0.44), y + 0.46, 0, 0.114, 0.113, 2 * w + 0.8)
          for (let j = -8; j <= 8; j++)
            box(wood, d * (w + 0.44), y + 0.23, (j * w) / 8, 0.056, 0.55, 0.056)
        }
      }
      rod(pt(0, y + 4.82, -w * 0.94), pt(0, y + 4.82, w * 0.94), 0.149, roof)
      for (let sign of [-1, 1]) place(orb, gold, pt(0, y + 4.86, sign * w * 0.94), 0.126, 0.234, 0.126)
    }
    obstacles.push({ s, x, r: 3.25, h: levels * 3.15 + 1 })
  }
  for (let j = 0; j < 40; j += 2) {
    let s = start + j,
      z = zone(s)
    if ((s + 24) % 120 === 0 || s === 12 || (z === 3 && s % 32 === 0)) gate(s)
    if (j % 20 === 4) for (let d of [-1, 1]) lantern(s, 3.82 * d)
    if (z === 2 && j % 10 === 0)
      for (let d of [-1, 1]) {
        house(s, 8 * d, r() < 0.5 ? 1 : 2)
        const { pt, box, q } = frame(s, d * 4.56)
        for (let a of [-1, 1]) box(wood, -d * 0.22, 1.4, 1.3 * a, 0.095, 2.8, 0.095)
        for (let i = -2; i <= 2; i++)
          box(i % 2 ? purpleDye : roof, -d * 0.24, 2.17, 0.476 * i, 0.047, 0.72, 0.46)
        for (let i = 0; i < 3; i++) box(wood, -d * i * 0.18, 0.23 - i * 0.07, 0, 0.55, 0.14, 2.5)
        box(wood, -d * 0.08, 3.08, 2.5, 1.65, 0.096, 0.1)
        box(gold, -d * 0.76, 2.46, 2.5, 0.78, 0.975, 0.115)
        place(
          cube,
          signs[(Math.floor(s / 10) + (d > 0 ? 3 : 0)) % 5],
          pt(-d * 0.76, 2.46, 2.5),
          0.715,
          0.926,
          0.12,
          q,
        )
      }
    if (z === 3 && j === 20) house(s, -10, 3)
    if (s === 30 || s === 460 || s === 2040 || s === 1470) {
      let base = road(s)
      place(rock, stone, base.at(22, -8.6), 11, 8.82, 13)
      house(s, 22, 5)
    }
    if (z === 3 && s % 120 === 30) {
      tree(s, 11, 3.7, 0xffabf3)
      let { box } = frame(s, 9)
      box(wood, 0, -2, 0, 11, 2.8, 9)
      box(stone, 0, -0.59, 0, 11.6, 0.22, 9.4)
      for (let i = -4; i <= 4; i++) {
        box(red, 5.52, 0.18, i, 0.13, 1.5, 0.13)
        box(gold, 5.52, 0.98, i, 0.19, 0.14, 0.19)
      }
      box(red, 5.52, 0.77, 0, 0.16, 0.13, 8.3)
    }
    if ((z === 4 || z === 0) && s % 120 === 38) {
      let { pt, box, q } = frame(s, -6.3)
      for (let a of [-1, 1]) {
        for (let j = 0; j < 5; j++)
          place(rock, stone, pt(-1.2 + j * 0.38, j * 0.78, a * (2.63 - j * 0.16)), 1.9, 1.54, 1.7, q)
      }
      place(rock, stone, pt(-0.96, 2.14, 0), 1.93, 3.07, 2.6, q)
      place(
        leaf,
        stream,
        pt(1.044, 2.54, 0),
        2.19,
        5.1,
        1,
        q
          .clone()
          .multiply(axis(Y, PI / 2))
          .multiply(axis(X, -0.117)),
      )
      place(orb, stream, pt(1.5, -0.032, 0), 1.19, 0.237, 3.26, q)
      for (let i = 0; i < 10; i++)
        place(orb, flame, pt(1.54 + 0.14 * sin(i), 0.18, i * 0.216 - 1.06), 0.27, 0.104, 0.15, q)
    }
    if (z === 1 && j % 10 === 0) {
      const { pt, box, q } = frame(s, 9)
      place(orb, sand, pt(1, -height(s) - 0.63, 0), 6, 0.47, 8, q)
      for (let i = 0; i < 4; i++)
        place(rock, stone, pt(7 + i, -height(s) - 0.64, i), 0.78 + i * 0.25, 0.8 + i * 0.26, 0.86, q)
      if (j === 10) {
        const y = -height(s) + 0.04
        place(orb, wood, pt(31, y, 0), 1.46, 0.69, 4.4, q)
        box(wood, 31, y + 3, 0, 0.11, 6, 0.11)
        for (let i = 0; i < 6; i++)
          box(paper, 31 + 0.35 * sin(i * 0.59), y + 1 + i * 0.76, -0.2, 0.096, 0.732, 4.12 - i * 0.46)
      }
    }
    if (z !== 2 && j % 6 === 0)
      for (let d of [-1, 1]) {
        if (d > 0 && (z === 1 || z === 3)) continue
        tree(
          s + r() * 2,
          d * (4.58 + r() * 1.4),
          0.86 + r() * 0.53,
          z === 4 ? 0xa584ff : z === 1 || r() < 0.08 ? 0x8ad8ad : 0xfffbff,
        )
      }
    if (z !== 2 && j % 10 === 0) tree(s, -9 - r() * 4, 1.33 + r() * 0.68, z === 4 ? 0x807af9 : 0x6cb386)
    if (z !== 2) {
      for (let y of [0.42, 0.89]) rod(road(s).at(4.07, y), road(s + 2).at(4.07, y), 0.058, wood)
      let p = road(s)
      rod(p.at(4.07, -0.21), p.at(4.07, 1.06), 0.084, red)
      place(orb, gold, p.at(4.07, 1.1), 0.093, 0.08, 0.093)
    }
    for (let d of [-1, 1]) {
      let P = road(s + r() * 2)
      for (let i = 0; i < 7; i++) {
        const x = 3.56 + r() * 2,
          sz = r() * 0.44 + 0.32
        place(
          leaf,
          grass,
          P.at(x * d, sz * 0.39 + (d < 0 ? max(x - 4, 0) * 0.37 : -0.07)),
          0.89 + r() * 0.7,
          sz,
          1,
          axis(Y, r() * PI),
          z === 4 ? 0xe596ff : 0xffffff,
        )
      }
      let k = 0.27 + r() * 0.73
      place(rock, stone, P.at(d * (5.4 + r() * 1.9), -0.18), k, k * 0.84, k * 1.71, axis(X, r()))
    }
  }
  for (let v of lookouts)
    if (v >= start && v < start + span) {
      const { pt, box } = frame(v, 2.86)
      box(wood, 0, 0.86, 0, 0.086, 1.72, 0.086)
      for (let i of [-1, 1]) box(gold, 0, 1.54, i * 0.05, 0.41, 0.41, 0.032, 0, 0.785)
    }
  for (let { g, m, mat, tint } of bins.values()) {
    let obj = new T.InstancedMesh(g, m, mat.length)
    mat.forEach((matrix, i) => {
      obj.setMatrixAt(i, matrix)
      obj.setColorAt(i, tint[i])
    })
    obj.castShadow = m !== grass && m !== flame
    obj.receiveShadow = m !== tile && m !== grass
    if (g === clump || m === grass || g === pole || g === orb || m === stream) obj.userData.near = true
    group.add(obj)
  }
  return group
}
export function island(scene: T.Scene) {
  const blocks = Array.from({ length: sections }, (_, i) => build(i))
  scene.add(...blocks)
  return (s: number, q: number) =>
    blocks.forEach((b, i) => {
      const dist = abs(wrap((i + 0.5) * span - s))
      b.visible = dist < (q < 2 ? 106 : 163)
      if (b.visible)
        for (let o of b.children) {
          if (o.userData.near) o.visible = dist < (q < 2 ? 73 : 131)
        }
    })
}
