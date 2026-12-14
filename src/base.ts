import * as T from 'three'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  Q = () => new T.Quaternion(),
  Y = V(0, 1),
  X = V(1),
  Z = V(0, 0, 1)
export const { sin, cos, PI, abs, max, min, sqrt } = Math,
  TAU = 2 * PI
export const { clamp, lerp, damp, smoothstep: smooth, euclideanModulo: mod } = T.MathUtils
export function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}
export function canvas(
  n: number,
  fn: (c: CanvasRenderingContext2D, r: () => number) => void,
  seed = 343,
) {
  const a = document.createElement('canvas')
  a.width = a.height = n
  fn(a.getContext('2d')!, random(seed))
  const t = new T.CanvasTexture(a)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return t
}
export const clock = { value: 0 },
  light = { value: new T.Color(1, 1, 1) }
export function shade(w = 1) {
  const tex = canvas(128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(0.55, '#ffffff77')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  return new T.MeshBasicMaterial({
    map: tex,
    color: 0x281134,
    opacity: w,
    transparent: true,
    depthWrite: false,
  })
}
