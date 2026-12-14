import { theme, musicStatus } from './score'
import { data } from './ride'
import { zone } from './route'
import { min, random, sin } from './base'
// Synthesised effects and the local soundtrack use separate volume controls.
export function soundscape() {
  let ctx: AudioContext,
    fx: GainNode,
    bgm: GainNode,
    playMusic: ReturnType<typeof theme>,
    click = 0,
    bird = 0
  let themeBus: GainNode, track: AudioBufferSourceNode
  async function local(file: File) {
    init()
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    src.connect(bgm)
    track?.stop()
    track = src
    themeBus.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
    src.start()
    musicStatus.title = file.name.slice(0, 48)
  }
  const noiseBands: { node: GainNode; filter: BiquadFilterNode; pan: StereoPannerNode }[] = []
  const init = () => {
    if (ctx) {
      ctx.resume()
      return
    }
    ctx = new AudioContext()
    fx = ctx.createGain()
    bgm = ctx.createGain()
    fx.connect(ctx.destination)
    bgm.connect(ctx.destination)
    themeBus = ctx.createGain()
    themeBus.connect(bgm)
    playMusic = theme(ctx, themeBus)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      a = buffer.getChannelData(0),
      r = random(349)
    for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1
    for (let f of [360, 960, 1850, 5200, 260, 7200]) {
      const o = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        node = ctx.createGain(),
        pan = ctx.createStereoPanner()
      o.buffer = buffer
      o.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = f
      filter.Q.value = 1.35
      node.gain.value = 0
      o.connect(filter).connect(pan).connect(node).connect(fx)
      o.start()
      noiseBands.push({ node, filter, pan })
    }
  }
  function tone(hz: number, vol = 0.075, len = 0.65, music = false, to = hz, panValue = 0) {
    if (!ctx) return
    let osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      p = ctx.createStereoPanner(),
      t = ctx.currentTime
    p.pan.value = panValue
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + len)
    gain.gain.setValueAtTime(0.00001, t)
    gain.gain.linearRampToValueAtTime(vol, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + len)
    osc
      .connect(gain)
      .connect(p)
      .connect(music ? bgm : fx)
    osc.start()
    osc.stop(t + len + 0.01)
  }
  function tick(s: number, v: number, brake: number, active: boolean, pedal: boolean, energy = 0) {
    if (!ctx) return
    const t = ctx.currentTime,
      z = zone(s)
    fx.gain.setTargetAtTime(data.sound * (active ? 1 : 0.35), t, 0.09)
    bgm.gain.setTargetAtTime(data.music * (active ? 1 : 0.6), t, 0.2)
    ;[
      0.012 + 0.013 * v,
      v * 0.004 * (1 + 0.29 * sin(s * 12)),
      brake * 0.043,
      data.weather === 2 ? 0.052 : 0.004,
      z === 1 ? 0.125 + 0.088 * sin(t * 1.8) : z === 4 ? 0.044 : 0,
      v * 0.0012,
    ].forEach((value, i) => {
      let b = noiseBands[i]
      b.node.gain.setTargetAtTime(active ? value : 0, t, 0.1)
      b.pan.pan.value = i === 4 ? -0.72 : 0.1 * sin(t + i)
    })
    if (active && v > 0.5 && click < t) {
      tone(pedal ? 1300 : 2300, 0.015, 0.036, false, 630)
      click = t + 0.5 / v
    }
    if (!track) playMusic(energy)
    if (t > bird) {
      bird = t + 4 + Math.random() * 6
      if (z % 2 === 0) tone(1840, 0.024, 0.32, false, 3410, 0.65)
      else tone(1306, 0.025, 1.8, false, 1306, -0.55)
    }
  }
  return { init, tone, tick, local }
}
