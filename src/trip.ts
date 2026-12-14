import { road, zone, areas, lookouts, wrap } from './route'
import { clamp, min, max, abs, damp, mod } from './base'
export const verses = [
  '石灯亮起来的时候，风把一树花送到了车轮前。',
  '栈道响了几声。回头看，白帆还在追赶海鸥。',
  '屋檐下的铃铛一路响过去，茶铺已经开门。',
  '最后一重朱门外，岛屿浮在云海中。',
  '萤火先认出了小路，替我照亮了归途。',
]
export const tripState = () => ({
  cruise: false,
  run: false,
  left: 0,
  ring: 0,
  combo: 0,
  record: 0,
  points: 0,
  hits: 0,
  boost: 0,
  flash: 0,
  split: 0,
  origin: 0,
  recover: false,
  summary: 0,
  travel: 0,
  place: -1,
  medal: '',
  lane: 0,
  pattern: 0,
  burst: 0,
})
const lines = [
  [0, 1, -1, 0, -1, 1],
  [0, -1, 0, 1, -1, 1],
  [0, 1, 0, -1, 1, 0],
  [0, -1, 1, 0, 1, -1],
  [0, 1, -1, 1, 0, -1],
]
export function ringTarget(g: any, i = g.ring) {
  return { s: g.origin + 24 + i * 32, x: 1.55 * lines[g.pattern][i] }
}
export function trips(g: any, data: any, note: Function, sfx: Function, save: Function) {
  function cruise() {
    if (g.mode || g.run) return
    g.cruise = !g.cruise
    g.summary = 0
    note(g.cruise ? '随风漫游  ·  自动慢骑，刹车退出' : '已切换为手动骑行')
  }
  function finish(cancel = false) {
    g.run = false
    g.left = 0
    g.cruise = g.recover
    g.boost = 0
    g.flash = 0
    g.summary = cancel ? 0 : 5.8
    if (cancel) {
      note('已退出追风')
      return
    }
    let best = g.points > data.high
    data.high = Math.max(g.points, data.high)
    g.medal = g.hits === 6 ? '金羽' : g.hits >= 4 ? '银羽' : g.hits >= 2 ? '铜羽' : '再试一次'
    if (g.hits === 6 && !data.achievements.includes('六门连破')) data.achievements.push('六门连破')
    if (best) g.medal += ' · 新纪录'
    save()
    sfx(g.hits >= 4 ? 1046 : 493)
  }
  function dash() {
    if (g.mode) return
    if (g.run) {
      finish(true)
      return
    }
    Object.assign(g, {
      pattern: zone(g.s),
      recover: g.cruise,
      cruise: false,
      run: true,
      origin: g.s,
      left: 18,
      ring: 0,
      combo: 0,
      points: 0,
      hits: 0,
      record: 0,
      summary: 0,
      boost: 0,
      flash: 0,
      lane: 0,
    })
    g.speed = max(g.speed, 6)
    sfx(587)
    note('自动踩踏　用 A / D 对准光门，连过加速')
  }
  function update(dt: number, last: number, move: number) {
    g.burst = damp(g.burst, g.boost > 0 ? 1 : 0, 5, dt)
    const z = zone(g.s)
    if (z !== g.place) {
      g.place = z
      g.travel = 0
    }
    g.travel += move
    g.summary = max(0, g.summary - dt)
    if (!g.run) {
      if (!g.mode && g.cruise && g.travel >= 23 && g.travel - move < 23 && !data.album[z])
        note('此处风景正好　按 P 收进旅册')
      return
    }
    g.left -= dt
    g.boost = max(0, g.boost - dt)
    g.flash = max(0, g.flash - dt)
    let target = ringTarget(g)
    if (g.s >= target.s && last < target.s) {
      const err = abs(g.x - target.x)
      if (err <= 1.02) {
        g.hits++
        g.combo++
        g.record = max(g.record, g.combo)
        g.points += g.combo * 100 + (err < 0.42 ? 80 : 0)
        g.boost = 1.88
        g.flash = 0.6
        g.stamina = min(100, g.stamina + 13)
        sfx(440 * 2 ** (g.combo / 6))
        note(
          (err < 0.42 ? '正中' : '穿门') +
            '   × ' +
            g.combo +
            '    +' +
            (g.combo * 100 + (err < 0.42 ? 80 : 0)),
        )
      } else {
        g.combo = 0
        if (g.ring < 5) note('错过光门　下一道还来得及')
      }
      g.ring++
    }
    if (g.ring === 6 || g.left <= 0) finish()
  }
  return { cruise, dash, update }
}
export function postcard(
  canvas: HTMLCanvasElement,
  s: number,
  data: any,
  save: Function,
  note: Function,
) {
  const z = zone(s),
    c = document.createElement('canvas')
  c.width = 560
  c.height = 315
  let ratio = Math.min(canvas.width / 560, canvas.height / 315),
    w = ratio * 560,
    h = ratio * 315
  c.getContext('2d').drawImage(
    canvas,
    (canvas.width - w) / 2,
    (canvas.height - h) / 2,
    w,
    h,
    0,
    0,
    560,
    315,
  )
  data.album[z] = c.toDataURL('image/jpeg', 0.84)
  const total = data.album.filter(Boolean).length
  if (total === 5 && !data.achievements.includes('五景留影')) data.achievements.push('五景留影')
  save()
  note(areas[z] + '  ·  已收入旅册   ' + total + ' / 5')
}
