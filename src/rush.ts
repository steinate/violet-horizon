import * as T from 'three'
import { V, Q, PI, TAU, sin, cos, mod, min, max, random, Y } from './base'
import { road } from './route'
import { ringTarget } from './trip'
export function rush(scene: T.Scene, root: T.Group) {
  const pool = []
  const violet = new T.MeshBasicMaterial({
    color: 0xc286ff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  })
  const gold = new T.MeshBasicMaterial({ color: 0xffec9e })
  const white = new T.MeshBasicMaterial({ color: 0xfff0fd })
  const glass = new T.MeshBasicMaterial({
    color: 0xad60ff,
    transparent: true,
    opacity: 0.26,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (let i = 0; i < 6; i++) {
    const group = new T.Group()
    const ring = new T.Mesh(new T.TorusGeometry(1.145, 0.04, 7, 64), violet)
    ring.position.y = 1.05
    group.add(ring)
    for (let r of [1.04, 1.19]) {
      const line = new T.Mesh(new T.TorusGeometry(r, 0.009, 6, 60), white)
      line.position.y = 1.05
      group.add(line)
    }
    const trim = new T.Group()
    trim.position.y = 1.05
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8,
        gem = new T.Mesh(new T.OctahedronGeometry(0.095), gold)
      gem.scale.set(0.63, 1.92, 0.68)
      gem.position.set(1.15 * sin(a), 1.15 * cos(a), 0)
      gem.rotation.z = -a
      trim.add(gem)
    }
    group.add(trim)
    const disk = new T.Mesh(new T.CircleGeometry(1.12, 48), glass)
    disk.position.y = 1.06
    group.add(disk)
    for (let sign of [-1, 1])
      for (let j = 0; j < 3; j++) {
        let stripe = new T.Mesh(new T.BoxGeometry(0.71, 0.016, 0.126), gold)
        stripe.position.set(0.31 * sign, 0.033, -j * 0.68 - 0.78)
        stripe.rotation.y = sign * 0.5
        group.add(stripe)
      }
    pool.push({ group, trim, ring })
    scene.add(group)
  }
  const count = 50,
    buf = new Float32Array(count * 6),
    geo = new T.BufferGeometry()
  const rand = random(485),
    noise = Array.from({ length: count }, () => [rand() * TAU, rand(), rand()])
  geo.setAttribute('position', new T.BufferAttribute(buf, 3))
  const streaks = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0xf4c1ff,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  streaks.frustumCulled = false
  root.add(streaks)
  return (g, t, active) => {
    for (let i = 0; i < 6; i++) {
      const { group, trim, ring } = pool[i],
        target = ringTarget(g, i)
      group.visible = active && g.run && i >= g.ring && target.s - g.s < 85
      if (!group.visible) continue
      let R = road(target.s)
      group.position.copy(R.at(target.x))
      group.rotation.set(-Math.atan(R.slope), R.yaw, 0, 'YXZ')
      trim.rotation.z = t * 1.03
      ring.material = i === g.ring ? gold : violet
    }
    streaks.visible = active && (g.sprint > 0.45 || g.boost > 0) && g.speed > 8
    if (!streaks.visible) return
    streaks.material.opacity = g.boost > 0 ? 0.73 : 0.19 * g.sprint
    noise.forEach(([a, k, u], i) => {
      let x = cos(a) * (1.3 + k * 1.8),
        y = 1.39 + sin(a) * (1.5 + k * 1.6),
        z = mod(u * 12 - t * (18 + 9 * k), 12) - 3
      buf.set([x, y, z, x, y, z + 0.55 + k * (g.boost > 0 ? 2.2 : 0.54)], i * 6)
    })
    geo.attributes.position.needsUpdate = true
  }
}
