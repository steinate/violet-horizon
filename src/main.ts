import { prepareAssets } from './assets'
import { postcard } from './trip'
import { rush } from './rush'
import { musicStatus } from './score'
import * as T from 'three'
import { V, Y, Q, clock, cos, sin, clamp, min, max, damp, PI, TAU, mod, smooth, abs } from './base'
import { character } from './rider'
import { bicycle } from './bike'
import { road, zone, locations, areas } from './route'
import { skies } from './sky'
import { island } from './island'
import { effects, gulls } from './effects'
import { dynamics, data, save, held, wrapAngle } from './ride'
import { soundscape } from './audio'
import { lens } from './lens'
import { ui, $, notify, views } from './interface'
const progress = (n: number, txt: string) => {
  document.querySelector('progress').value = n
  $('message').innerText = txt
}
async function run() {
  progress(5, '正在载入鸣樱岛…')
  await prepareAssets((ratio) =>
    progress(5 + ratio * 10, '正在载入鸣樱岛 · ' + Math.round(ratio * 100) + '%'),
  )
  const canvas = $('scene') as HTMLCanvasElement
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, innerWidth / innerHeight, 0.045, 1000)
  const finish = lens(renderer, scene, camera)
  const root = new T.Group()
  scene.add(root)
  progress(15, '正在读取角色与原始贴图…')
  const bike = bicycle(root),
    rider = await character(root)
  progress(52, '正在铺设环岛山路…')
  await new Promise((res) => setTimeout(res, 35))
  const sky = skies(scene),
    world = island(scene),
    dashFX = rush(scene, root),
    flock = gulls(scene),
    fx = effects(scene),
    audio = soundscape()
  let page = 'home',
    modal = '',
    stack: string[] = [],
    hidden = false,
    orbit = 0,
    pitch = 0,
    zoom = 1,
    up = 0,
    release = 0,
    yaw = 0,
    camRadius = 0,
    turn = 0
  let t = 0,
    acc = 0,
    prev = performance.now(),
    fps = 0,
    frameCount = 0,
    meter = prev,
    elapsed = 0
  progress(83, '正在调整骑行姿态…')
  const physics = await dynamics(notify, audio.tone, (win, best) => {
    modal = 'result'
    menu.result(win, best)
    clearKeys()
  })
  const { g } = physics,
    menu = ui(g)
  function resize() {
    const quality = data.quality
    renderer.setPixelRatio(min(devicePixelRatio, [0.7, 0.86, 1, 1.25, 1.65][quality]))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.clearViewOffset()
    camera.aspect = innerWidth / innerHeight
    renderer.shadowMap.enabled = quality > 0
    scene.traverse((o) => {
      if (o instanceof T.DirectionalLight) {
        const sz = [512, 768, 1024, 2048, 3072][quality]
        if (o.shadow.mapSize.x !== sz) {
          o.shadow.map?.dispose()
          o.shadow.map = null
          o.shadow.mapSize.set(sz, sz)
        }
      }
    })
    camera.updateProjectionMatrix()
  }
  function clearKeys() {
    held.clear()
    g.throttle = g.stick = 0
    stick.style.transform = ''
  }
  function resetCamera() {
    orbit = pitch = up = camRadius = 0
    zoom = 1
    release = 0
    yaw = road(g.s).yaw
    camera.clearViewOffset()
    camera.aspect = innerWidth / innerHeight
  }
  function show() {
    $('home').hidden = page !== 'home'
    $('hud').hidden = page !== 'game' || hidden || !!modal
    $('photo').hidden = page !== 'photo' || hidden
    $('overlay').hidden = !modal
    if (modal) {
      $('toast').hidden = true
      menu.showPanel(modal)
    }
    if (page === 'home') {
      menu.home()
      $('toast').hidden = true
    }
  }
  function start(mode = 0, s = 0, x = 0) {
    physics.reset(mode, s, x)
    page = 'game'
    modal = ''
    stack = []
    hidden = false
    g.camera = 0
    turn = 0
    clearKeys()
    resetCamera()
    show()
    if (!mode) notify(areas[zone(s)] + '　·　自由骑行')
  }
  function act(id: string) {
    audio.init()
    if (id === 'back') {
      if (modal === 'result') return
      if (modal) {
        modal = stack.pop() || ''
        save()
      } else if (page === 'photo') {
        page = 'game'
        hidden = false
        resetCamera()
      } else if (page === 'game') {
        modal = 'pause'
        clearKeys()
      }
    } else if (id === 'home') {
      save()
      page = 'home'
      modal = ''
      stack = []
      clearKeys()
      resetCamera()
    } else if (id === 'fast' || id === 'relax') {
      start(0, data.saved ? data.s : 0, data.saved ? data.x : 0)
      if (id === 'relax') physics.trip.cruise()
      else physics.trip.dash()
      return
    } else if (id === 'resume') return start(0, data.s, data.x)
    else if (id === 'start') return start()
    else if (/^go\d/.test(id)) return start(0, locations[+id.slice(2)])
    else if (id.startsWith('trial')) return start(+id.at(-1), id === 'trial1' ? 0 : 960)
    else if (id === 'retry') {
      if (g.mode) return start(g.mode, g.start)
      physics.safe()
      modal = ''
      stack = []
      resetCamera()
    } else if (id === 'cruise' || id === 'dash') {
      if (!modal && page === 'game' && !g.mode) physics.trip[id]()
    } else if (id === 'card') {
      if (!modal && !g.mode && !g.run && page === 'game') {
        render(0)
        postcard(canvas, g.s, data, save, notify)
      }
    } else if (id === 'photo') {
      if (page === 'photo') return act('back')
      if (page !== 'game' || modal) return
      clearKeys()
      page = 'photo'
      hidden = false
      resetCamera()
      orbit = -0.95
      pitch = 0.08
    } else if (id === 'snap') {
      render(0)
      const a = document.createElement('a')
      a.download = '紫电骑行-' + Date.now() + '.png'
      a.href = canvas.toDataURL('image/png')
      a.click()
      if (!g.mode && !g.run) postcard(canvas, g.s, data, save, notify)
      else notify('照片已保存')
    } else {
      clearKeys()
      if (modal) stack.push(modal)
      modal = id
    }
    show()
  }
  const stick = $('stick').firstElementChild as HTMLElement
  document.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('[data-do]')
    if (b) act(b.dataset.do)
    else if (ev.target === $('overlay')) act('back')
  })
  document.addEventListener('input', (ev) => {
    const el = ev.target as HTMLInputElement,
      key = el.dataset.setting
    if (el.id === 'trackFile' && el.files?.length) {
      const file = el.files[0]
      audio
        .local(file)
        .then(() => {
          if ($('songTitle')) $('songTitle').textContent = '♫　' + musicStatus.title
        })
        .catch(() => {
          if ($('songTitle')) $('songTitle').textContent = '无法播放这个文件，已保留原曲'
        })
    }
    if (!key) return
    data[key] = el.type === 'checkbox' ? el.checked : +el.value * (key === 'hour' ? 6 : 1)
    if (key === 'quality') resize()
    if (key === 'sound') audio.tone(440)
    save()
  })
  window.addEventListener('keydown', (ev) => {
    const k = ev.code
    if (k === 'Escape' && !ev.repeat) {
      act('back')
      return
    }
    if (modal) {
      if ((k === 'KeyM' && modal === 'map') || (k === 'KeyJ' && modal === 'album')) act('back')
      return
    }
    if (page === 'home') {
      if (ev.key === 'Enter' && document.activeElement === document.body)
        act(data.saved ? 'resume' : 'start')
      return
    }
    ev.preventDefault()
    if (ev.repeat) return
    held.add(k)
    if (k === 'KeyF') act('photo')
    if (k === 'KeyH') {
      hidden = !hidden
      show()
    }
    if (page !== 'game') return
    if (k === 'KeyT') act('cruise')
    if (k === 'KeyE') act('dash')
    if (k === 'KeyP') act('card')
    if (k === 'KeyJ') act('album')
    if (k === 'KeyR') physics.safe()
    if (k === 'KeyM') act('map')
    if (k === 'KeyC') {
      g.camera = (g.camera + 1) % 5
      resetCamera()
      notify(views[g.camera])
    }
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  for (let b of document.querySelectorAll<HTMLElement>('[data-code]')) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      held.add(b.dataset.code)
      if (b.dataset.code === 'ShiftLeft') held.add('TouchPush')
    }
    b.onlostpointercapture = () => {
      held.delete(b.dataset.code)
      if (b.dataset.code === 'ShiftLeft') held.delete('TouchPush')
    }
  }
  function moveStick(e: PointerEvent) {
    const box = $('stick').getBoundingClientRect(),
      x = clamp((e.clientX - box.left - box.width / 2) / 39, -1, 1),
      y = clamp((e.clientY - box.top - box.height / 2) / 39, -1, 1)
    g.stick = -x
    g.throttle = -y
    stick.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'
  }
  $('stick').onpointerdown = (e) => {
    $('stick').setPointerCapture(e.pointerId)
    moveStick(e)
  }
  $('stick').onpointermove = (e) => {
    if ($('stick').hasPointerCapture(e.pointerId)) moveStick(e)
  }
  $('stick').onlostpointercapture = () => {
    g.stick = g.throttle = 0
    stick.style.transform = ''
  }
  let drag: any = null
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY]
  }
  canvas.onpointermove = (e) => {
    if (!drag || page === 'home') return
    orbit += (drag[0] - e.clientX) * 0.006
    pitch = clamp(pitch + (e.clientY - drag[1]) * 0.005, -0.18, 1.06)
    drag = [e.clientX, e.clientY]
    release = 1.8
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  canvas.onwheel = (e) => {
    zoom = clamp(zoom * Math.exp(e.deltaY * 0.0012), 0.43, 1.7)
  }
  window.addEventListener('resize', resize)
  window.addEventListener('pagehide', save)
  window.addEventListener('blur', () => {
    clearKeys()
    save()
    if (page === 'game' && !modal) act('pause')
  })
  const debug = {
    measure: rider.measure,
    get stats() {
      return {
        ...rider.stats,
        modelTriangles: rider.stats.triangles,
        fps,
        frame: renderer.info.render.frame,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        mode: g.mode,
        s: g.s,
        x: g.x,
        speed: g.speed,
        time: g.time,
        dist: g.dist,
        cp: g.cp,
        view: g.camera,
        page,
        modal,
        stamina: g.stamina,
        cruise: g.cruise,
        run: g.run,
        left: g.left,
        combo: g.combo,
        ring: g.ring,
        boost: g.boost,
        points: g.points,
        hits: g.hits,
        music: { ...musicStatus },
        album: data.album.filter(Boolean).length,
      }
    },
  }
  ;(window as any).violet = debug
  function render(dt: number) {
    const home = page === 'home',
      photo = page === 'photo',
      play = !modal && !photo && !home,
      portrait = innerWidth <= innerHeight
    if (!photo && (!modal || home)) t += dt
    clock.value = t
    if (play) {
      acc += dt
      while (acc >= 1 / 100 && !modal) {
        turn = physics.step(0.01) ?? 0
        acc -= 0.01
      }
      if (!hidden) menu.hud(t)
    } else acc = 0
    const s = home ? 477 : g.s,
      R = road(s),
      x = home ? 0 : g.x,
      phase = home ? 1.1 : g.phase
    const steering = home ? -0.053 : turn
    const bob = home ? 0 : sin(g.dist * 12.56) * 0.002 * min(1, g.speed * 0.32)
    root.position.copy(R.at(x, 0.003 + bob))
    root.rotation.set(
      -Math.atan(R.slope) + (home ? 0 : g.brake * 0.008),
      R.yaw + (home ? 0 : g.angle),
      home ? 0 : g.lean,
      'YXZ',
    )
    rider.pose(
      bike(home ? 0.84 : g.dist, phase, steering),
      t,
      phase,
      home ? 0 : g.speed,
      home ? 0 : g.angle,
      home ? 0 : max(g.sprint, g.burst * 0.86),
      home ? 0 : g.brake,
      home ? 0 : g.idle,
      photo || (modal && !home) ? 0 : dt,
      home ? -1 : 0,
    )
    const first = !home && !photo && g.camera === 4
    camera.near = first ? 0.205 : 0.045
    rider.firstPerson.value = first
    rider.outline.visible = !first
    rider.mesh.material.forEach((m, i) => (m.visible = !first || (i >= 13 && i !== 21 && i !== 22)))
    dashFX(g, t, !home && !photo)
    world(s, data.quality)
    flock(s, t)
    sky(root.position, data.hour, data.weather, data.quality)
    fx(t, root.position, s, home, g, camera.position)
    if (home) {
      const a = 0.706 + sin(t * 0.17) * 0.044,
        r = portrait ? 6.35 : 3.88
      camera.fov = portrait ? 40 : 36
      camera.position
        .copy(R.at(-sin(a) * r, 1.29 + 0.046 * sin(t * 0.28)))
        .addScaledVector(R.dir, cos(a) * r)
      camera.lookAt(R.at(0, 0.957))
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -0.18 * innerWidth,
        portrait ? 0.228 * innerHeight : 0,
        innerWidth,
        innerHeight,
      )
    } else {
      if (!drag && !photo && !modal) {
        release -= dt
        if (release < 0) {
          orbit = damp(orbit, 0, 4, dt)
          pitch = damp(pitch, 0, 5, dt)
        }
      }
      if (photo) up = clamp(up + (+held.has('ArrowUp') - +held.has('ArrowDown')) * dt, -0.68, 1.8)
      const mode = photo ? 0 : g.camera,
        goal = R.yaw + g.angle * 0.46 + wrapAngle(road(s + 4).yaw - R.yaw) * 0.61
      yaw += wrapAngle(goal - yaw) * (camRadius === 0 ? 1 : 1 - Math.exp(-dt * 6))
      const heading =
          yaw +
          orbit +
          (g.cruise && !drag && !photo && mode === 0 ? sin(t * 0.28) * 0.32 : 0) +
          (mode === 3 ? 1.29 : 0),
        base = [4.14, 2.79, 6.65, 3.66, 0][mode] * zoom
      const dy = pitch + (photo ? 0.027 : [0.234, 0.175, 0.346, 0.107, 0][mode])
      const aim = root.position.clone().add(V(0, photo ? 1 + up : 1.03, 0))
      let dir = V(-sin(heading) * cos(dy), sin(dy), -cos(heading) * cos(dy))
      let radius = physics.clip(aim, dir.clone().multiplyScalar(base))
      camRadius = camRadius === 0 ? radius : min(radius, damp(camRadius, radius, 6, dt))
      camera.position.copy(aim).addScaledVector(dir, camRadius)
      camera.position.y = max(camera.position.y, R.p.y + 0.25)
      camera.lookAt(aim.addScaledVector(R.dir, mode === 3 || photo ? 0 : 0.48))
      if (first) {
        camera.position.copy(V(0, 1.59, 0.066).applyQuaternion(root.quaternion).add(root.position))
        const face = R.yaw + g.angle + orbit
        camera.lookAt(camera.position.clone().add(V(sin(face), R.slope - 0.46 - pitch, cos(face))))
      }
      camera.fov = photo
        ? 34
        : first
          ? 72
          : mode === 3
            ? 41
            : 42 + g.speed * 0.38 + g.burst * 5.3 + (portrait ? 9 : 0)
    }
    camera.updateProjectionMatrix()
    finish(
      camera.position.distanceTo(root.position.clone().add(V(0, 1, 0))),
      home || photo,
      play ? max(g.sprint, g.burst * 0.88) : 0,
    )
    audio.tick(
      s,
      g.speed,
      g.brake,
      play,
      held.has('KeyW') || g.throttle > 0.18 || g.cruise || g.run,
      play ? max(g.sprint, g.run ? 0.9 : 0) : 0,
    )
  }
  function frame(ms: number) {
    const dt = clamp((ms - prev) * 0.001, 0, 0.1)
    prev = ms
    if (ms - meter >= 1000) {
      fps = Math.round((frameCount * 1000) / (ms - meter))
      frameCount = 0
      meter = ms
    }
    frameCount++
    render(dt)
    requestAnimationFrame(frame)
  }
  resize()
  show()
  render(0.01)
  $('loading').hidden = true
  prev = performance.now()
  requestAnimationFrame(frame)
}
run().catch((e) => {
  console.error(e)
  progress(0, '加载失败　' + (e.message || '请检查浏览器的 WebGL 2 支持与本地模型目录。'))
})
