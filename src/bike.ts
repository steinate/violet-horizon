import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, X, Y, Q, PI, TAU, sin, cos, shade, canvas } from './base'
const paint = (color: number, metalness = 0.26, roughness = 0.34) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const gold = paint(0xffd082, 0.34, 0.22),
  shell = paint(0xfff7ff),
  purple = paint(0x7240cc, 0.36, 0.21),
  ink = paint(0x261e42),
  steel = paint(0xc3bbde, 0.6),
  leather = paint(0x261735, 0, 0.62),
  glow = new T.MeshBasicMaterial({ color: 0xd5b1ff })
const rubber = paint(0x231e32, 0.02, 0.92),
  carbon = paint(0x454059)
carbon.map = canvas(64, (c) => {
  c.fillStyle = '#d9d3ee'
  c.fillRect(0, 0, 64, 64)
  c.fillStyle = '#555'
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) c.fillRect(i * 8, (j + (i % 2) * 0.5) * 8, 6, 5)
})
carbon.map.repeat.set(6, 4)
export function bicycle(root: T.Group) {
  let parent = root
  function part(g: T.BufferGeometry, m: T.Material, p: T.Vector3, q = Q()) {
    const obj = new T.Mesh(g, m)
    obj.position.copy(p)
    obj.quaternion.copy(q)
    parent.add(obj)
    return obj
  }
  function tube(a: T.Vector3, b: T.Vector3, r: number, m: T.Material, end = r, n = 14) {
    return part(
      new T.CylinderGeometry(end, r, a.distanceTo(b), n),
      m,
      a.clone().lerp(b, 0.5),
      Q().setFromUnitVectors(Y, b.clone().sub(a).normalize()),
    )
  }
  const disc = (x: number, y: number, z: number, w: number, r: number, m: T.Material, n = 36) =>
    tube(V(x - w / 2, y, z), V(x + w / 2, y, z), r, m, r, n)
  const ring = (x: number, y: number, z: number, r: number, w: number, m: T.Material, n = 72) =>
    part(new T.TorusGeometry(r, w, 10, n), m, V(x, y, z), Q().setFromAxisAngle(Y, PI / 2))
  const ball = (p: T.Vector3, x: number, y: number, z: number, m: T.Material) =>
    part(new T.SphereGeometry(1, 28, 16).scale(x, y, z), m, p)
  const wire = (ps: T.Vector3[], w: number, m: T.Material) =>
    part(new T.TubeGeometry(new T.CatmullRomCurve3(ps), 28, w, 7), m, V())
  const group = (p: T.Vector3) => {
    let a = new T.Group()
    a.position.copy(p)
    parent.add(a)
    return a
  }
  const fork = group(V(0, 1.04, 0.414)),
    crank = group(V(0, 0.318, 0)),
    wheels: T.Group[] = [],
    pedals: T.Group[] = []
  for (const s of [-1, 1]) {
    parent = s > 0 ? fork : root
    const center = s > 0 ? V(0, -0.69, 0.151) : V(0, 0.35, -0.51)
    const wheel = group(center)
    wheels.push(wheel)
    parent = wheel
    // Two-tone scalloped spoke shields and filigree, all rotating around the hub.
    for (let side of [-1, 1]) {
      const x = side * 0.018
      ring(x, 0, 0, 0.263, 0.004, gold)
      ring(x * 0.86, 0, 0, 0.274, 0.011, purple)
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7
        const polar = (u, r, dx = x) => V(dx, r * cos(a + u), r * sin(a + u))
        for (let f of [-1, 1]) {
          wire(
            [polar(-0.31 * f, 0.267), polar(-0.17 * f, 0.246), polar(-0.077 * f, 0.21), polar(0, 0.191)],
            0.0035,
            gold,
          )
          wire(
            [polar(0, 0.047, 0.04 * side), polar(0.048 * f, 0.103, 0.035 * side), polar(0, 0.19)],
            0.0026,
            purple,
          )
        }
        part(
          new T.OctahedronGeometry(0.012).scale(0.51, 1.43, 0.74),
          glow,
          polar(0, 0.242, 0.022 * side),
          Q().setFromAxisAngle(X, a),
        )
        disc(0.054 * side, 0.064 * cos(a), 0.064 * sin(a), 0.009, 0.006, ink, 6)
      }
    }
    ring(0, 0, 0, 0.328, 0.022, rubber, 112)
    ring(0, 0, 0, 0.296, 0.015, carbon, 104)
    disc(0, 0, 0, 0.123, 0.025, ink)
    for (const d of [-1, 1]) {
      ring(d * 0.016, 0, 0, 0.318, 0.0024, gold)
      ring(d * 0.014, 0, 0, 0.297, 0.003, shell)
      ring(d * 0.012, 0, 0, 0.285, 0.002, purple)
      disc(0.041 * d, 0, 0, 0.012, 0.037, gold)
      for (let i = 0; i < 14; i++) {
        const a = ((i + (d + 1) * 0.25) * TAU) / 14,
          b = a + (i % 2 ? -0.24 : 0.24)
        tube(
          V(0.042 * d, 0.028 * cos(b), 0.028 * sin(b)),
          V(0, 0.292 * cos(a), 0.292 * sin(a)),
          0.00165,
          steel,
        )
        if (i % 2)
          part(
            new T.TorusGeometry(0.297, 0.0035, 5, 10, 0.19),
            glow,
            V(0.016 * d),
            Q()
              .setFromAxisAngle(Y, PI / 2)
              .multiply(Q().setFromAxisAngle(V(0, 0, 1), a)),
          )
      }
    }
    for (let i = 0; i < 72; i++) {
      let a = (i * TAU) / 72
      tube(
        V(-0.015, 0.343 * cos(a), 0.343 * sin(a)),
        V(0.015, 0.343 * cos(a + 0.026), 0.343 * sin(a + 0.026)),
        0.0022,
        carbon,
        0.0022,
        5,
      )
    }
    ring(0.05, 0, 0, 0.08, 0.006, steel)
    for (let i = 0; i < 6; i++)
      tube(V(0.05), V(0.05, 0.08 * cos((i * PI) / 3), 0.08 * sin((i * PI) / 3)), 0.006, steel)
    if (s < 0)
      for (let i = 0; i < 6; i++)
        disc(-0.04 - i * 0.004, 0, 0, 0.003, 0.075 - 0.005 * i, i % 2 ? gold : steel)
    parent = s > 0 ? fork : root
    // Segmented enamel mudguards with brass caps, fender stays and brake calipers.
    const arc = (rad: number, x: number) =>
      Array.from({ length: 19 }, (_, i) => {
        const a = (i / 18 - 0.5) * 1.67 - s * 0.31
        return center.clone().add(V(x, rad * cos(a), rad * sin(a)))
      })
    for (let i of [-1, 0, 1]) wire(arc(0.378, i * 0.018), i ? 0.012 : 0.016, purple)
    for (let i of [-1, 1]) {
      wire(arc(0.387, i * 0.025), 0.003, gold)
      wire(arc(0.393, i * 0.007), 0.0021, shell)
      const end = arc(0.379, i * 0.024)[s < 0 ? 0 : 18]
      tube(center.clone().add(V(i * 0.063, 0, 0)), end, 0.0039, steel)
      ball(end, 0.008, 0.013, 0.013, gold)
    }
    const cal = center.clone().add(V(0.049, 0.066, -0.044))
    ball(cal, 0.018, 0.041, 0.027, purple)
    disc(0.068, cal.y, cal.z, 0.008, 0.012, gold, 6)
    for (let d of [-1, 1]) {
      let a = center.clone().add(V(d * 0.069))
      disc(a.x, a.y, a.z, 0.025, 0.015, gold, 6)
      if (s > 0) {
        let b = V(0.04 * d, -0.255, 0.04)
        tube(a, b, 0.014, purple, 0.027)
        tube(b, V(0, -0.175), 0.026, shell)
        tube(a.clone().lerp(b, 0.68), a.clone().lerp(b, 0.74), 0.024, gold)
      } else {
        tube(a, V(0.033 * d, 0.318), 0.013, ink, 0.023)
        tube(a, V(0, 0.73, -0.12), 0.012, shell, 0.019)
      }
    }
    parent = root
  }
  const bb = V(0, 0.318),
    seat = V(0, 0.73, -0.12),
    head = V(0, 0.858, 0.441)
  tube(bb, head, 0.045, purple, 0.033)
  tube(bb, V(0, 0.9, -0.164), 0.03, ink, 0.019)
  tube(seat, V(0, 0.902, 0.43), 0.026, shell, 0.032)
  tube(V(0, 0.795, 0.46), fork.position, 0.041, ink, 0.03)
  tube(V(0, 0.702, -0.11), V(0, 0.739, -0.123), 0.035, gold)
  tube(seat, V(0, 0.889, -0.16), 0.017, steel)
  for (let d of [-1, 1]) {
    wire([V(d * 0.04, 0.341, 0.018), V(d * 0.038, 0.58, 0.22), V(d * 0.031, 0.829, 0.412)], 0.0035, gold)
    wire(
      [V(d * 0.028, 0.752, -0.077), V(d * 0.028, 0.825, 0.175), V(d * 0.03, 0.89, 0.396)],
      0.003,
      purple,
    )
    const p = (t: number, y: number) =>
      bb
        .clone()
        .lerp(head, t)
        .add(V(d * (0.046 - 0.012 * t), y * 0.65, -y * 0.77))
    for (let i = 0; i < 4; i++) {
      const u = 0.23 + i * 0.149
      for (let side of [-1, 1]) {
        wire(
          [p(u, 0), p(u + 0.043, 0.024 * side), p(u + 0.087, 0.026 * side), p(u + 0.145, 0)],
          0.0027,
          gold,
        )
        tube(p(u + 0.033, 0), p(u + 0.07, side * 0.013), 0.0024, shell)
        tube(p(u + 0.07, side * 0.013), p(u + 0.111, 0), 0.0024, shell)
      }
      ball(p(u + 0.07, 0), 0.005, 0.009, 0.009, glow)
    }
    // Saddle rails and seat clamp
    wire(
      [V(0.052 * d, 0.875, -0.221), V(0.031 * d, 0.848, -0.151), V(0.026 * d, 0.856, -0.038)],
      0.004,
      steel,
    )
    disc(0.04 * d, 0.732, -0.12, 0.014, 0.009, steel, 6)
  }
  for (let i of [0.12, 0.18, 0.79, 0.88])
    tube(bb.clone().lerp(head, i), bb.clone().lerp(head, i + 0.02), 0.047 - i * 0.012, gold)
  ball(V(0, 0.89, -0.17), 0.105, 0.032, 0.128, leather)
  ball(V(0, 0.894, -0.067), 0.05, 0.024, 0.116, leather)
  ball(V(0, 0.875, -0.164), 0.102, 0.019, 0.131, gold)
  parent = fork
  // Miniature lantern headlight, brass bell and lacquered steering crown
  tube(V(0, 0.083, 0.002), V(0, 0.086, 0.079), 0.012, steel)
  tube(V(0, 0.046, 0.05), V(0, 0.046, 0.12), 0.039, purple, 0.054)
  tube(V(0, 0.046, 0.116), V(0, 0.046, 0.126), 0.058, gold)
  ball(V(0, 0.046, 0.128), 0.045, 0.045, 0.016, new T.MeshBasicMaterial({ color: 0xfff2be }))
  tube(V(-0.129, 0.098, -0.007), V(-0.129, 0.149, -0.007), 0.012, ink)
  ball(V(-0.129, 0.149, -0.007), 0.035, 0.026, 0.035, gold)
  ball(V(-0.129, 0.173, -0.007), 0.009, 0.01, 0.009, purple)
  for (let d of [-1, 1]) {
    wire(
      [
        V(0.01 * d, 0.085, 0.049),
        V(0.068 * d, 0.079, 0.051),
        V(0.083 * d, 0.049, 0.084),
        V(0.043 * d, 0.03, 0.102),
      ],
      0.004,
      gold,
    )
    disc(0.16 * d, 0.124, -0.031, 0.018, 0.022, purple)
    disc(0.303 * d, 0.135, -0.04, 0.004, 0.011, glow)
  }
  tube(V(), V(0, 0.106, -0.01), 0.017, steel)
  disc(0, 0.106, -0.01, 0.22, 0.014, purple)
  for (let d of [-1, 1]) {
    tube(V(d * 0.1, 0.106, -0.01), V(d * 0.19, 0.135, -0.04), 0.014, gold)
    disc(d * 0.234, 0.135, -0.04, 0.121, 0.016, rubber)
    disc(d * 0.296, 0.135, -0.04, 0.008, 0.018, gold)
    for (let i = 0; i < 7; i++) disc(d * (0.18 + 0.017 * i), 0.135, -0.04, 0.003, 0.0173, carbon)
    wire(
      [
        V(0.158 * d, 0.136, -0.034),
        V(0.17 * d, 0.13, 0.018),
        V(0.235 * d, 0.11, 0.015),
        V(0.26 * d, 0.109, 0.005),
      ],
      0.005,
      steel,
    )
    wire(
      [
        V(0.162 * d, 0.13, 0.005),
        V(0.154 * d, 0.065, 0.074),
        V(-0.054 * d, -0.086, 0.084),
        V(0.042 * d, -0.22, 0.053),
      ],
      0.003,
      ink,
    )
  }
  parent = root
  wire(
    [
      V(0.045, 0.844, 0.45),
      V(0.062, 0.727, 0.303),
      V(0.057, 0.337, -0.027),
      V(0.066, 0.291, -0.394),
      V(0.077, 0.359, -0.51),
    ],
    0.003,
    carbon,
  )
  for (let d of [-1, 1])
    tube(V(-0.069, 0.318 + d * 0.105, 0), V(-0.069, 0.35 + d * 0.063, -0.51), 0.005, carbon)
  ring(-0.069, 0.35, -0.51, 0.063, 0.005, gold)
  parent = crank
  disc(0, 0, 0, 0.19, 0.04, purple)
  ring(-0.069, 0, 0, 0.101, 0.009, gold)
  for (let i = 0; i < 40; i++) {
    let a = (i * TAU) / 40
    tube(
      V(-0.069, 0.097 * cos(a), 0.097 * sin(a)),
      V(-0.069, 0.111 * cos(a), 0.111 * sin(a)),
      0.004,
      steel,
    )
    if (i % 8 === 0) tube(V(-0.069), V(-0.069, 0.1 * cos(a), 0.1 * sin(a)), 0.012, ink)
  }
  for (const d of [-1, 1]) {
    tube(V(0.086 * d), V(0.094 * d, 0.162 * d), 0.017, ink, 0.011)
    disc(0.095 * d, 0.162 * d, 0, 0.032, 0.01, gold)
    const p = group(V(0.139 * d, 0.162 * d))
    pedals.push(p)
    parent = p
    part(new T.BoxGeometry(0.104, 0.016, 0.088), purple, V())
    for (let i of [-1, 1]) tube(V(-0.05, 0, 0.041 * i), V(0.05, 0, 0.041 * i), 0.007, gold)
    parent = crank
  }
  parent = root
  const light = new T.MeshBasicMaterial({ color: 0xff4769 })
  ball(V(0, 0.864, -0.291), 0.032, 0.022, 0.019, gold)
  ball(V(0, 0.864, -0.302), 0.026, 0.016, 0.013, light)
  for (let d of [-1, 1])
    wire(
      [V(0.061 * d, 0.882, -0.249), V(0.052 * d, 0.846, -0.193), V(0.019 * d, 0.839, -0.14)],
      0.005,
      purple,
    )
  // Bake rigid details together, keeping steering, wheels and pedals independent.
  function batch(o: T.Group) {
    const bins = new Map<T.Material, T.BufferGeometry[]>()
    for (const child of [...o.children]) {
      if (child instanceof T.Group) {
        batch(child)
        continue
      }
      if (child instanceof T.Mesh) {
        child.updateMatrix()
        let geo = child.geometry.applyMatrix4(child.matrix)
        if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
        if (!bins.has(child.material)) bins.set(child.material, [])
        bins.get(child.material).push(geo)
        o.remove(child)
      }
    }
    for (const [m, gs] of bins) {
      const mesh = new T.Mesh(mergeGeometries(gs), m)
      mesh.castShadow = true
      mesh.receiveShadow = true
      o.add(mesh)
    }
  }
  batch(root)
  const links = new T.InstancedMesh(new T.BoxGeometry(0.011, 0.011, 0.015), steel, 44)
  const link = new T.Matrix4()
  root.add(links)

  for (let z of [-0.51, 0.565, 0]) {
    let m = new T.Mesh(new T.PlaneGeometry(1, 1), shade(z ? 0.72 : 0.36))
    m.rotation.x = -PI / 2
    m.position.set(0, 0.012, z)
    m.scale.set(z ? 0.21 : 0.87, z ? 0.48 : 1.86, 1)
    root.add(m)
  }
  return (distance: number, phase: number, turn: number) => {
    fork.rotation.y = turn
    crank.rotation.x = phase
    for (let i = 0; i < 44; i++) {
      const side = i % 2 === 0 ? 1 : -1,
        f = ((i >> 1) / 22 + (side * phase * 0.105) / 0.51) % 1,
        u = f < 0 ? f + 1 : f
      links.setMatrixAt(
        i,
        link.makeTranslation(-0.069, 0.318 + 0.032 * u + side * (0.105 - 0.042 * u), -0.51 * u),
      )
    }
    links.instanceMatrix.needsUpdate = true
    for (let wheel of wheels) wheel.rotation.x = distance / 0.35
    for (let pedal of pedals) pedal.rotation.x = -phase
    return [-1, 1].map((d) => ({
      foot: V(0.139 * d, 0.318 + 0.162 * d * cos(phase), 0.162 * d * sin(phase)),
      hand: V(0.231 * d, 0.135, -0.04)
        .applyQuaternion(fork.quaternion)
        .add(fork.position),
    }))
  }
}
