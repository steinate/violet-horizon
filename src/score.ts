import { asset } from './assets'
import { random, TAU } from './base'
type Event = { key: number; vel: number; at: number; duration: number; track: number }
// The provided Type-1 arrangement has one tempo track and four piano tracks.
export function readScore(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer),
    v = new DataView(buffer),
    ticks = v.getUint16(12),
    count = v.getUint16(10)
  let p = 14,
    tempo = 500000,
    last = 0,
    notes: Event[] = []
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
    const on = new Map<number, Event>()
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
export const musicStatus = {
  title: '雷电将军主题 · 钢琴编曲',
  notes: 0,
  played: 0,
  level: 0,
  duration: 0,
}
export function theme(ctx: AudioContext, master: GainNode) {
  const tones = new Map<number, AudioBuffer>(),
    r = random(542)
  const meter = ctx.createAnalyser(),
    buf = new Float32Array(256)
  meter.fftSize = 256
  meter.connect(master)
  const mix = ctx.createGain(),
    reverb = ctx.createConvolver(),
    wet = ctx.createGain()
  mix.connect(meter)
  mix.connect(reverb).connect(wet).connect(meter)
  wet.gain.value = 0.21
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const a = impulse.getChannelData(ch)
    for (let i = 0; i < a.length; i++) a[i] = (r() * 2 - 1) * Math.exp((-7 * i) / a.length)
  }
  reverb.buffer = impulse
  const layers = [0, 0.74, 0.76, 1, 0.65].map((gain, i) => {
    const b = ctx.createGain(),
      p = ctx.createStereoPanner()
    p.pan.value = [0, -0.24, -0.14, 0.15, 0.27][i]
    b.gain.value = gain
    b.connect(p).connect(mix)
    return b
  })
  function renderNote(key: number) {
    if (tones.has(key)) return tones.get(key)!
    const rate = 24000,
      b = ctx.createBuffer(1, rate * 4, rate),
      a = b.getChannelData(0),
      hz = 440 * 2 ** ((key - 69) / 12)
    const partials = [1, 0.44, 0.24, 0.153, 0.061, 0.067, 0.036, 0.02, 0.022]
    partials.forEach((power, h) => {
      const inc = (TAU * hz * (h + 1) * (1 + 0.000115 * h * h)) / rate
      if (inc >= Math.PI) return
      let amp = power * 0.24,
        decay = Math.exp(-(1.17 + 0.78 * h + hz * 0.00089) / rate)
      for (let i = 0; i < a.length; i++) {
        a[i] += amp * (Math.sin(inc * i) + 0.43 * Math.sin(inc * 1.00135 * i)) * Math.min(1, i / 94)
        amp *= decay
      }
    })
    tones.set(key, b)
    return b
  }
  let score: ReturnType<typeof readScore>,
    base = 0,
    index = 0
  async function load() {
    let file = await asset('score')
    if (new DataView(file).getUint32(0) !== 0x4d546864) {
      try {
        const original = ctx.createBufferSource()
        original.buffer = await ctx.decodeAudioData(file)
        original.loop = true
        original.connect(meter)
        original.start()
        musicStatus.title = '雷电将军主题 · 本地录音'
        musicStatus.duration = original.buffer.duration
        return
      } catch {
        file = await asset('raiden_shogun_theme_arrangement.mid')
      }
    }
    score = readScore(file)
    if (!score.notes.length || score.length <= 0) throw Error('无法读取 MIDI')
    musicStatus.notes = score.notes.length
    musicStatus.duration = score.length
    base = ctx.currentTime + 0.12
  }
  load().catch((e) => {
    musicStatus.title = '主题曲读取失败'
    console.error(e)
  })
  return (energy: number) => {
    meter.getFloatTimeDomainData(buf)
    musicStatus.level = Math.sqrt(buf.reduce((sum, x) => sum + x * x, 0) / buf.length)
    if (!score) return
    const t = ctx.currentTime
    layers[1].gain.setTargetAtTime(0.67 + energy * 0.42, t, 0.32)
    layers[2].gain.setTargetAtTime(0.62 + energy * 0.43, t, 0.32)
    layers[4].gain.setTargetAtTime(0.48 + energy * 0.32, t, 0.32)
    if (t - base > score.length * 2) {
      base = t + 0.1
      index = 0
    }
    while (base + score.notes[index].at < t + 0.28) {
      const n = score.notes[index++],
        at = base + n.at
      if (at > t - 0.08) {
        const src = ctx.createBufferSource(),
          env = ctx.createGain()
        src.buffer = renderNote(n.key)
        src.connect(env).connect(layers[n.track] || mix)
        env.gain.setValueAtTime(Math.pow(n.vel / 95, 1.36), at)
        env.gain.setTargetAtTime(0, at + n.duration + 0.054, 0.14)
        src.start(at)
        src.stop(at + n.duration + 1.12)
        musicStatus.played++
      }
      if (index === score.notes.length) {
        index = 0
        base += score.length
      }
    }
  }
}
