import { V, TAU, mod, sin, cos, smooth, lerp } from './base'
export const length = 2400,
  areas = ['花见坂', '潮音海岸', '风铃町', '云上神社', '幽光之森']
export const zone = (s: number) => Math.floor(mod(s, length) / 480)
export function height(s: number) {
  const levels = [24, 4, 6, 44, 26, 24],
    i = zone(s)
  return (
    lerp(levels[i], levels[i + 1], smooth(mod(s, 480), 30, 450)) +
    1.3 * sin((s * TAU) / 200) +
    0.46 * cos((s * TAU) / 96)
  )
}
const map = (s: number) => {
  const a = (s * TAU) / length,
    r = length / TAU + 10 * sin(9 * a) + 6 * cos(14 * a) + 2 * cos(23 * a)
  return V(r * cos(a), height(s), r * sin(a))
}
export function road(s: number) {
  const p = map(s),
    dir = map(s + 0.1).sub(map(s - 0.1)),
    slope = dir.y / Math.hypot(dir.x, dir.z),
    yaw = Math.atan2(dir.x, dir.z)
  const side = V(cos(yaw), 0, -sin(yaw))
  return {
    p,
    dir: dir.normalize(),
    slope,
    yaw,
    at: (x = 0, y = 0) => p.clone().addScaledVector(side, x).add(V(0, y)),
  }
}
export const locations = [0, 590, 1000, 1450, 2100],
  lookouts = [224, 769, 1220, 1730, 2280]
export const coins = Array.from({ length: 120 }, (_, i) => ({
  s: i * 20 + 13,
  x: i % 6 === 0 ? 0 : Math.sin(i * 0.8) * 1.86,
}))
export const wrap = (d: number) => mod(d + 1200, length) - 1200
