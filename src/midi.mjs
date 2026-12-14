// The provided Type-1 arrangement has one tempo track and four piano tracks.
export function readScore(buffer) {
  const bytes = new Uint8Array(buffer),
    v = new DataView(buffer),
    ticks = v.getUint16(12),
    count = v.getUint16(10)
  let p = 14,
    tempo = 500000,
    last = 0,
    notes = []
  const vl = () => {
    let n = 0,
      x
    do {
      x = bytes[p++]
      n = n * 128 + (x & 127)
    } while (x & 128)
    return n
  }
  for (let track = 0; track < count; track++) {
    const end = p + 8 + v.getUint32(p + 4)
    p += 8
    const on = new Map()
    let tick = 0,
      status = 0
    while (p < end) {
      tick += vl()
      if (bytes[p] & 128) status = bytes[p++]
      if (status === 255) {
        const tag = bytes[p++],
          size = vl()
        if (tag === 81) tempo = (bytes[p] << 16) + (bytes[p + 1] << 8) + bytes[p + 2]
        p += size
        continue
      }
      if (status === 240 || status === 247) {
        let size = vl()
        p += size
        continue
      }
      let flag = status >> 4,
        key = bytes[p++],
        vel = flag === 12 || flag === 13 ? 0 : bytes[p++]
      if (flag === 9 && vel) {
        let n = { key, vel, at: tick, duration: 0, track }
        notes.push(n)
        on.set(key, n)
      }
      if (flag === 8 || (flag === 9 && !vel)) {
        let n = on.get(key)
        if (n) {
          n.duration = tick - n.at
          on.delete(key)
        }
      }
    }
    last = Math.max(last, tick)
  }
  const second = tempo / (1e6 * ticks)
  for (let n of notes) {
    n.duration *= second
    n.at *= second
  }
  return {
    notes: notes.sort((a, b) => a.at - b.at),
    length: Math.ceil(last / (ticks * 4)) * 4 * ticks * second,
    beat: second * ticks,
  }
}
