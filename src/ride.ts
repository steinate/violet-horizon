import { tripState, trips } from './trip'
import RAPIER from '@dimforge/rapier3d-compat'
import { road, zone, length, wrap, lookouts, coins, areas, locations } from './route'
import { V, Q, Y, clamp, mod, damp, sin, cos, PI, abs, min, max, smooth } from './base'
import { obstacles } from './island'
export const modes = ['自由骑行', '环岛竞速', '山道挑战'],
  limits = [0, 250, 53],
  targets = [0, length, 480]
export const format = (t: number) =>
  Math.floor(t / 60)
    .toString()
    .padStart(2, '0') +
  ':' +
  Math.floor(t % 60)
    .toString()
    .padStart(2, '0')
export const storage = 'violet.isle.v1'
export const data = {
  s: 0,
  x: 0,
  saved: false,
  high: 0,
  album: Array<string>(5).fill(''),
  visited: [] as number[],
  spots: [] as number[],
  collected: [] as number[],
  best: [0, 0, 0],
  achievements: [] as string[],
  hour: 10.2,
  cycle: true,
  weather: 3,
  quality: 3,
  sound: 0.44,
  music: 0.31,
  assist: true,
  glow: true,
  post: true,
  ao: true,
  motion: true,
  dof: true,
  bloom: 0.14,
}
try {
  Object.assign(data, JSON.parse(localStorage.getItem(storage) || '{}'))
} catch {}
export function save() {
  try {
    localStorage.setItem(storage, JSON.stringify(data))
  } catch {}
}
export const held = new Set<string>()
export async function dynamics(
  note: (s: string) => void,
  sfx: (n: number) => void,
  end: (success: boolean, record: boolean) => void,
) {
  await RAPIER.init()
  const world = new RAPIER.World(V(0, -9.81))
  for (let { s, x, r, h } of obstacles) {
    const pos = road(s).at(x, h / 2)
    world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(pos.x, pos.y, pos.z))
  }
  world.step()
  const shape = new RAPIER.Ball(0.32)
  const g = {
    ...tripState(),
    s: 0,
    x: 0,
    speed: 0,
    angle: 0,
    turn: 0,
    lean: 0,
    phase: 1.1,
    cadence: 0,
    dist: 0,
    stamina: 100,
    rest: false,
    sprint: 0,
    brake: 0,
    idle: 0,
    time: 0,
    mode: 0,
    start: 0,
    cp: 0,
    count: 0,
    camera: 0,
    stick: 0,
    throttle: 0,
    collide: 0,
  }
  const trip = trips(g, data, note, sfx, save)
  function reset(mode = 0, s = 0, x = 0) {
    Object.assign(g, {
      ...tripState(),
      s,
      x,
      start: s,
      speed: 0,
      angle: 0,
      turn: 0,
      lean: 0,
      dist: 0,
      phase: 1.1,
      cadence: 0,
      stamina: 100,
      rest: false,
      sprint: 0,
      brake: 0,
      idle: 1,
      time: 0,
      mode,
      cp: 0,
      count: mode ? 3 : 0,
      collide: 0,
    })
  }
  function safe() {
    g.angle = g.x = g.turn = g.lean = g.speed = 0
    note('已回到路中央')
  }
  const clip = (p, offset) => {
    const ray = new RAPIER.Ray(p, offset.clone().normalize()),
      hit = world.castRay(ray, offset.length(), true)
    return hit ? max(1.15, hit.timeOfImpact - 0.32) : offset.length()
  }
  function unlock(name: string) {
    if (!data.achievements.includes(name)) {
      data.achievements.push(name)
      note('成就解锁  ·  ' + name)
      sfx(988)
    }
  }
  function step(dt: number) {
    if (g.count > 0) {
      const old = Math.ceil(g.count)
      g.count = max(0, g.count - dt)
      if (old !== Math.ceil(g.count)) sfx(g.count ? 440 : 880)
      return
    }
    let last = g.s,
      oldtime = g.time
    g.time += dt
    if (data.cycle) data.hour = mod(data.hour + dt / 55, 24)
    let turn = clamp(+held.has('KeyA') - +held.has('KeyD') + g.stick, -1, 1)
    let emergency = held.has('Space'),
      braking = emergency || held.has('KeyS') || g.throttle < -0.25,
      push = !braking && (held.has('KeyW') || held.has('TouchPush') || g.throttle > 0.18)
    if (braking) {
      g.cruise = false
      g.recover = false
    }
    const stroll = g.cruise && !push
    if (!braking && (g.cruise || g.run)) push = true
    if (g.run) {
      // Three soft steering lanes keep the short trial playable without precise key holds.
      if (abs(turn) > 0.2) g.lane = 1.55 * Math.sign(turn)
      else g.lane = 0
      turn = clamp((g.lane - g.x) * 0.88, -1, 1)
    }
    if (g.stamina >= 25) g.rest = false
    let sprint = push && (held.has('ShiftLeft') || held.has('ShiftRight')) && !g.rest
    g.stamina = clamp(g.stamina + dt * (sprint ? -13 : 6.3), 0, 100)
    if (g.stamina === 0) g.rest = true
    g.sprint = damp(g.sprint, +sprint, 5, dt)
    g.brake = damp(g.brake, +(braking && g.speed > 0.2), 7, dt)
    const R = road(g.s),
      wet = data.weather === 2,
      grass = abs(g.x) > 3.36
    const drag = 0.205 + 0.022 * g.speed * g.speed + (grass ? 1.3 : 0)
    const sightseeing = 3.91 - 0.83 * (1 - smooth(abs(wrap(g.s - lookouts[zone(g.s)])), 0, 22))
    let power = push ? (sprint ? 6.65 : 3.52) * max(0.54, 1 - g.speed * 0.019) : 0
    if (stroll && !sprint)
      power = drag + 9.81 * R.slope + clamp(2 * (sightseeing - g.speed), -2.25, 1.73)
    if (g.run && !braking) power = max(power, 4.47) + (g.boost > 0 ? 6.45 : 0)
    g.speed = clamp(
      g.speed +
        dt *
          (power -
            drag -
            (braking ? (emergency ? 12 : 6) * (wet ? 0.76 : 1) : 0) -
            (g.speed || push ? 9.81 * R.slope : 0)),
      0,
      21,
    )
    g.turn = damp(g.turn, turn, g.run ? 14 : wet ? 5 : 8, dt)
    const offset = !g.run && (data.assist || g.cruise) && abs(turn) < 0.04 ? -0.11 * g.x : 0
    g.angle = damp(
      g.angle,
      (g.turn * (0.71 - 0.023 * g.speed) + offset) * min(1, g.speed),
      g.run ? 9 : wet ? 3 : 4.8,
      dt,
    )
    const steering = Math.atan((1.075 * Math.tan(g.angle)) / (1.6 + g.speed * 0.3))
    const curvature = wrapAngle(road(g.s + 1).yaw - R.yaw)
    g.lean = damp(
      g.lean,
      clamp(-Math.atan((g.speed * g.speed * curvature + g.speed * g.turn * 1.5) / 9.81), -0.49, 0.49),
      5,
      dt,
    )
    const move = g.speed * dt
    g.x = clamp(g.x + move * sin(g.angle), -3.58, 3.58)
    g.s += (move * cos(g.angle)) / max(0.6, road(g.s + 0.5).p.distanceTo(road(g.s - 0.5).p))
    g.collide -= dt
    if (abs(g.x) > 2.24) {
      const next = road(g.s + 0.44).at(g.x, 0.52)
      if (world.intersectionWithShape(next, Q(), shape) || abs(g.x) > 3.56) {
        if (g.collide <= 0) {
          g.speed *= 0.4
          g.collide = 0.55
          sfx(104)
          note('擦碰  ·  注意路边')
        }
        g.x = Math.sign(g.x) * min(2.03, abs(g.x))
        g.angle = -Math.sign(g.x) * 0.18
      }
    }
    g.dist += move
    trip.update(dt, last, move)
    g.cadence = damp(g.cadence, push ? min(11.6, g.speed * 0.78 + 1.02) : 0, push ? 6 : 10, dt)
    g.phase += dt * g.cadence
    g.idle = damp(g.idle, +(g.speed < 0.15 && !push), 6, dt)
    const index = mod(Math.round((g.s - 13) / 20), coins.length),
      gem = coins[index]
    if (
      !g.run &&
      !g.cruise &&
      abs(wrap(gem.s - g.s)) < 1.16 &&
      abs(gem.x - g.x) < 1.04 &&
      !data.collected.includes(index)
    ) {
      data.collected.push(index)
      g.stamina = min(100, g.stamina + 17)
      sfx(784)
      note('紫晶  +1     ·     体力恢复')
      if (data.collected.length === 1) unlock('初遇紫晶')
      if (data.collected.length === 120) unlock('星屑满怀')
    }
    const i = zone(g.s)
    if (!data.visited.includes(i)) {
      data.visited.push(i)
      if (data.visited.length === 5) unlock('环岛旅人')
    }
    if (
      !g.run &&
      abs(wrap(lookouts[i] - g.s)) < 3.6 &&
      (g.x > 1 || g.cruise) &&
      !data.spots.includes(i)
    ) {
      data.spots.push(i)
      sfx(659)
      note('发现秘景  ·  ' + ['春风溪', '听涛石', '风铃小巷', '云端之庭', '夜萤潭'][i])
      if (data.spots.length === 5) unlock('追光者')
    }
    if (!g.run && g.speed > 15) unlock('逐风而行')
    if (g.mode) {
      const interval = g.mode === 1 ? 240 : 80
      if (g.s - g.start >= (g.cp + 1) * interval) {
        g.cp++
        note('通过检查点  ' + g.cp)
        sfx(659)
      }
      if (g.s - g.start >= targets[g.mode] || g.time >= limits[g.mode]) {
        let win = g.time <= limits[g.mode] && g.s - g.start >= targets[g.mode],
          best = win && (!data.best[g.mode] || data.best[g.mode] > g.time)
        if (best) data.best[g.mode] = g.time
        if (win) unlock(g.mode === 1 ? '海岛追风' : '山道之巅')
        save()
        end(win, best)
      }
    } else {
      data.s = mod(g.s, length)
      data.x = g.x
      data.saved = true
    }
    if (Math.floor(oldtime / 3) !== Math.floor(g.time / 3)) save()
    return steering
  }
  return { g, reset, step, clip, safe, trip }
}
export function wrapAngle(a: number) {
  return mod(a + PI, 2 * PI) - PI
}
