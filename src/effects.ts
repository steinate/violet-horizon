import * as T from 'three'
import { V, Q, Y, TAU, PI, random, mod, cos, sin, abs, canvas } from './base'
import { road, wrap, coins, zone } from './route'
import { data, targets } from './ride'
const aura = canvas(96, (c) => {
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.23, '#ffecff88')
  g.addColorStop(1, '#ffeaff00')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
})
const glow = (color: number, sz: number) => {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: aura,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sprite.scale.setScalar(sz)
  return sprite
}
export function effects(scene: T.Scene) {
  const r = random(144)
  const ps = Array.from({ length: 410 }, () => [r(), r(), r(), r(), r()])
  const petals = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial(), ps.length)
  const drops = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.35,
      side: T.DoubleSide,
      depthWrite: false,
      color: 0xccdeff,
    }),
    ps.length,
  )
  const sparks = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      map: aura,
      color: 0xffe599,
      transparent: true,
      size: 0.235,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const xyz = new T.BufferAttribute(new Float32Array(110 * 3), 3)
  sparks.geometry.setAttribute('position', xyz)
  for (let o of [petals, drops, sparks]) {
    o.frustumCulled = false
    scene.add(o)
  }
  ps.forEach((a, i) =>
    petals.setColorAt(i, new T.Color([0xffecf0, 0xff8ebb, 0xffcee1, 0xffb1ed][i % 4])),
  )
  let gems = Array.from({ length: 8 }, () => {
    const g = new T.Group(),
      core = new T.Mesh(
        new T.OctahedronGeometry(0.16),
        new T.MeshToonMaterial({ color: 0x9b49f4, emissive: 0x411690 }),
      )
    core.scale.y = 1.73
    g.add(
      core,
      new T.Mesh(
        new T.OctahedronGeometry(0.182),
        new T.MeshBasicMaterial({ color: 0xffe2fc, wireframe: true }),
      ),
      glow(0xc464ff, 1.36),
    )
    g.children[1].scale.y = 1.83
    const halo = new T.Mesh(
      new T.TorusGeometry(0.244, 0.007, 6, 36),
      new T.MeshBasicMaterial({ color: 0xffdda4 }),
    )
    halo.rotation.x = 1.2
    g.add(halo)
    scene.add(g)
    return g
  })
  const check = new T.Group()
  for (let i of [-1, 1]) {
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.034, 0.06, 3.5),
      new T.MeshBasicMaterial({ color: 0xffd67e }),
    )
    beam.position.set(i * 2.42, 1.75, 0)
    let tip = glow(0xffce65, 1.8)
    tip.position.set(i * 2.42, 3.5, 0)
    check.add(beam, tip)
  }
  const bar = new T.Mesh(
    new T.TorusGeometry(2.42, 0.042, 8, 64, PI),
    new T.MeshBasicMaterial({ color: 0xfff1b5 }),
  )
  bar.position.y = 1.21
  check.add(bar)
  scene.add(check)
  const matrix = new T.Matrix4(),
    q = Q(),
    v = V(),
    sc = V(),
    e = new T.Euler()
  return (t: number, p: T.Vector3, s: number, home: boolean, g: any, eye: T.Vector3) => {
    const rain = data.weather === 2,
      forest = zone(s) === 4
    petals.visible = !rain && (data.weather === 3 || home)
    drops.visible = rain
    sparks.visible = !rain && (forest || data.glow)
    const n = data.quality < 2 ? 165 : 410
    petals.count = drops.count = n
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, w] = ps[i],
        wide = home ? 12 : 23
      const y = mod(b * 8 - t * (rain ? 10 : 0.49 + d * 0.7), 8)
      v.set(
        mod(a * wide - p.x + t * (rain ? 0.64 : 0.54 + d), wide) - wide * 0.5 + p.x,
        y + p.y - 0.35,
        mod(c * wide - p.z + t * 0.36, wide) - wide * 0.5 + p.z,
      )
      if (i < 110) xyz.setXYZ(i, v.x + sin(t + d * 32), p.y + 1.3 + 1.3 * sin(t * 0.71 + b * 67), v.z)
      if (sparks.visible) xyz.needsUpdate = true
      if (rain) {
        sc.set(0.009, 0.24, 0.01)
        q.setFromEuler(e.set(0.1, d * TAU, 0.1))
      } else {
        v.x += 0.27 * sin(d * 54 + t * 1.4)
        sc.set(0.016 + 0.022 * w, 0.004, 0.027 + w * 0.027)
        q.setFromEuler(e.set(t * 2 + a * 25, t * 0.9 + w * 11, c * 12 + t * 1.2))
      }
      if (eye && eye.distanceToSquared(v) < 1.15) sc.setScalar(0)
      ;(rain ? drops : petals).setMatrixAt(i, matrix.compose(v, q, sc))
    }
    ;(rain ? drops : petals).instanceMatrix.needsUpdate = true
    gems.forEach((o, i) => {
      const idx = mod(Math.floor((s - 13) / 20) + i - 1, coins.length),
        gem = coins[idx]
      o.visible = !home && !g.run && !g.cruise && !data.collected.includes(idx)
      if (o.visible) {
        o.position.copy(road(gem.s).at(gem.x, 1 + 0.108 * sin(t * 2.9 + i)))
        o.rotation.y = t * 1.4
      }
    })
    check.visible = !home && !!g.mode
    if (check.visible) {
      let R = road(g.start + (g.cp + 1) * (g.mode === 1 ? 240 : 80))
      check.position.copy(R.p)
      check.rotation.y = R.yaw
    }
  }
}
// Separate two-piece wings with a flexible tip. The flock circles the coastline.
export function gulls(scene: T.Scene) {
  const white = new T.MeshLambertMaterial({ color: 0xfff7ef, side: T.DoubleSide }),
    grey = new T.MeshLambertMaterial({ color: 0x655676, side: T.DoubleSide })
  const flock = new T.Group(),
    bodies = [] as T.Group[]
  for (let i = 0; i < 11; i++) {
    const bird = new T.Group(),
      body = new T.Mesh(new T.SphereGeometry(1, 12, 8), white)
    body.scale.set(0.072, 0.073, 0.315)
    bird.add(body)
    for (let d of [-1, 1]) {
      const joint = new T.Group(),
        tip = new T.Group()
      for (let k = 0; k < 2; k++) {
        const geo = new T.BufferGeometry()
        geo.setAttribute(
          'position',
          new T.Float32BufferAttribute(
            k
              ? [0, 0, -0.16, 0, 0, 0.085, 0.57 * d, 0, -0.28]
              : [0, 0, -0.14, 0.58 * d, 0, -0.16, 0.58 * d, 0, 0.085, 0, 0, 0.13],
            3,
          ),
        )
        geo.setIndex(k ? [0, 1, 2] : [0, 1, 2, 0, 2, 3])
        geo.computeVertexNormals()
        ;(k ? tip : joint).add(new T.Mesh(geo, k ? grey : white))
      }
      tip.position.set(0.58 * d, 0, 0)
      joint.add(tip)
      bird.add(joint)
    }
    flock.add(bird)
    bodies.push(bird)
  }
  scene.add(flock)
  return (s: number, t: number) => {
    flock.visible = zone(s) === 1 || zone(s) === 3
    if (!flock.visible) return
    let center = road(s + 26)
    flock.position.copy(center.at(12, 6))
    flock.rotation.y = center.yaw
    bodies.forEach((bird, i) => {
      let a = t * 0.46 + i * 0.35
      bird.position.set(9 * cos(a) + i * 0.34, 1.5 * sin(i * 12.3) + cos(a * 2), 12 * sin(a) + i)
      bird.rotation.set(0.09 * sin(a), -a, 0.3 * sin(a))
      for (let j of [1, 2]) {
        let d = j === 1 ? -1 : 1,
          wing = bird.children[j]
        wing.rotation.z = d * (0.16 + 0.39 * sin(t * 5 + i))
        wing.children[1].rotation.z = d * (-0.22 + 0.28 * cos(t * 5 + i))
      }
    })
  }
}
