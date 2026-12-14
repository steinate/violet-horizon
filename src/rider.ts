import { asset } from './assets'
import * as T from 'three'
import { MMDParser } from 'three/addons/libs/mmdparser.module.js'
import { V, Q, Y, X, TAU, PI, clamp, lerp, smooth, light, damp, cos, sin, min, max, abs } from './base'
const scale = 0.083
// PMX in right-handed coordinates, +Z forward. No resampling of mesh or weights.
export async function character(root: T.Group) {
  const a: any = new MMDParser.Parser().parsePmx(await asset('雷电将军.pmx'), true)
  const g = new T.BufferGeometry(),
    att = (arr: number[], n: number) => new T.Float32BufferAttribute(arr, n)
  const pos = [],
    norm = [],
    uv = [],
    bi = [],
    bw = []
  for (const v of a.vertices) {
    pos.push(...v.position.map((x) => x * scale))
    norm.push(...v.normal)
    uv.push(...v.uv)
    for (let i = 0; i < 4; i++) {
      bi.push(v.skinIndices[i] ?? 0)
      bw.push(v.skinWeights[i] ?? 0)
    }
  }
  g.setAttribute('position', att(pos, 3))
  g.setAttribute('normal', att(norm, 3))
  g.setAttribute('uv', att(uv, 2))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(bi, 4))
  g.setAttribute('skinWeight', att(bw, 4))
  g.setIndex(a.faces.flatMap((f) => f.indices))
  g.morphTargetsRelative = true
  g.morphAttributes.position = a.morphs.map((m) => {
    let attr = new T.BufferAttribute(new Float32Array(pos.length), 3)
    attr.name = m.name
    for (const el of m.elements)
      attr.setXYZ(el.index, ...(el.position.map((v) => v * scale) as [number, number, number]))
    return attr
  })
  const tex = await Promise.all(
    a.textures.map(async (file) => {
      const type = file.endsWith('.bmp') ? 'image/bmp' : 'image/png'
      const url = URL.createObjectURL(new Blob([await asset(file)], { type }))
      const t = await new T.TextureLoader().loadAsync(url).finally(() => URL.revokeObjectURL(url))
      t.flipY = false
      t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 8
      return t
    }),
  )
  const firstPerson = { value: false }
  let offset = 0
  const materials = a.materials.map((m, i) => {
    g.addGroup(offset, m.faceCount * 3, i)
    offset += m.faceCount * 3
    const hair = i === 9,
      face = i < 8,
      skin = i === 19,
      eye = i === 8
    let mat = new T.MeshBasicMaterial({
      map: tex[m.textureIndex],
      side: T.DoubleSide,
      name: m.name,
      transparent: i === 10,
      depthWrite: i !== 10,
      alphaTest: i === 10 ? 0.01 : 0.4,
    })
    if (i === 10) {
      mat.opacity = 0.45
      mat.polygonOffset = true
      mat.polygonOffsetFactor = -1
      mat.polygonOffsetUnits = -1
    }
    mat.customProgramCacheKey = () =>
      hair ? 'hair' : face ? 'face' : eye ? 'eyes' : skin ? 'skin' : 'silk'
    mat.onBeforeCompile = (s) => {
      s.uniforms.tint = light
      s.uniforms.firstPerson = firstPerson
      s.vertexShader =
        'varying float lateral; varying vec3 nView; varying vec3 viewDir;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n lateral=position.x;nView=normalMatrix*objectNormal;viewDir=-mvPosition.xyz;',
        )
      s.fragmentShader =
        'varying float lateral; varying vec3 nView; varying vec3 viewDir; uniform vec3 tint; uniform bool firstPerson;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
     if(firstPerson && abs(lateral)<.25)discard;
     vec3 n=normalize(nView)*(gl_FrontFacing?1.:-1.);
     vec3 L=normalize(mat3(viewMatrix)*vec3(.52,.86,.42)),v=normalize(viewDir);
     float d=dot(n,L),edge=1.-max(0.,dot(n,v));
     float band=.7*smoothstep(-.28,-.14,d)+.3*smoothstep(.46,.54,d);
     vec3 shade=mix(vec3(.61,.58,.82),vec3(1.14,1.09,1.08),band);
     vec3 h=normalize(v+L);
     float gloss=pow(max(0.,dot(n,h)),24.);
     vec3 rim=vec3(1.,.73,.88)*smoothstep(.46,.98,edge)*(.12+.23*max(0.,d));
     ${
       face
         ? 'outgoingLight*=mix(vec3(.99,.93,1.03),vec3(1.1,1.07,1.12),smoothstep(-.85,.35,d));'
         : eye
           ? 'outgoingLight*=1.26;outgoingLight+=gloss*.08;'
           : hair
             ? `
       float streak=pow(max(0.,1.-abs(dot(n,h)-.66)),16.);
       outgoingLight=outgoingLight*shade+vec3(.125,.082,.23)*streak+rim*.62;
     `
             : skin
               ? 'outgoingLight*=mix(shade,vec3(1.03),.33);outgoingLight+=rim*.36;'
               : `
       float metal=smoothstep(.06,.29,outgoingLight.r-outgoingLight.b);
       outgoingLight=outgoingLight*shade+rim*.66+gloss*mix(vec3(.048,.035,.086),vec3(.72,.48,.2),metal);
     `
     }
     outgoingLight*=tint;
     #include <opaque_fragment>`,
        )
    }
    return mat
  })
  const mesh = new T.SkinnedMesh(g, materials),
    bind = a.bones.map((b) => V().fromArray(b.position).multiplyScalar(scale))
  const bones: T.Bone[] = a.bones.map((b, i) => {
    const o = new T.Bone()
    o.name = b.name
    o.position.copy(bind[i])
    return o
  })
  bones.forEach((b, i) => {
    const j = a.bones[i].parentIndex
    if (j >= 0) {
      b.position.sub(bind[j])
      bones[j].add(b)
    } else mesh.add(b)
  })
  mesh.updateMatrixWorld(true)
  mesh.bind(new T.Skeleton(bones))
  mesh.castShadow = true
  mesh.frustumCulled = false
  root.add(mesh)
  const outlineMat = new T.MeshBasicMaterial({ color: 0x2b193e, side: T.BackSide })
  outlineMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <skinning_vertex>',
      '#include <skinning_vertex>\ntransformed+=objectNormal*.00155;',
    )
  }
  const outline = new T.SkinnedMesh(g, outlineMat)
  outline.bind(mesh.skeleton, mesh.bindMatrix)
  outline.frustumCulled = false
  outline.morphTargetInfluences = mesh.morphTargetInfluences
  root.add(outline)
  const stats = {
    vertices: pos.length / 3,
    triangles: offset / 3,
    bones: bones.length,
    morphs: g.morphAttributes.position.length,
    materials: materials.length,
    handError: 0,
    footError: 0,
    braidGap: 0,
    hemGap: 0,
    sleeveGap: 0,
  }
  const local = (i: number) => V().setFromMatrixPosition(bones[i].matrixWorld)
  function setQ(i: number, q: T.Quaternion) {
    let parent = bones[i].parent
    bones[i].quaternion.copy(Q().setFromRotationMatrix(parent.matrixWorld).invert().multiply(q))
    bones[i].updateMatrixWorld(true)
  }
  const align = (i: number, j: number, v: T.Vector3) =>
    setQ(i, Q().setFromUnitVectors(bind[j].clone().sub(bind[i]).normalize(), v.normalize()))
  // Two segment analytical solver with a projected knee/elbow pole in bike coordinates.
  function solve(i: number, j: number, k: number, goal: T.Vector3, pole: T.Vector3, end: T.Quaternion) {
    const p = local(i),
      l = bind[i].distanceTo(bind[j]),
      r = bind[j].distanceTo(bind[k]),
      axis = goal.clone().sub(p)
    let len = clamp(axis.length(), abs(l - r) + 0.00001, l + r - 0.00001)
    axis.normalize()
    const along = (len * len + l * l - r * r) / (2 * len)
    const mid = pole
      .addScaledVector(axis, -pole.dot(axis))
      .normalize()
      .multiplyScalar(Math.sqrt(max(0, l * l - along * along)))
      .addScaledVector(axis, along)
      .add(p)
    align(i, j, mid.clone().sub(p))
    align(j, k, goal.clone().sub(mid))
    setQ(k, end)
    return local(k).distanceTo(goal)
  }
  for (let d of [-1, 1]) {
    let side = d > 0 ? '左' : '右'
    for (const b of bones.filter((b) => b.name.startsWith(side) && /[人中薬小]指[１２３]/.test(b.name)))
      b.rotation.z = -d * (b.name.endsWith('１') ? 0.83 : 1.02)
    for (let i of [38, 43, 44]) bones[i + (d > 0 ? 0 : 33)].rotation.x = 0.45
  }
  // Keep secondary animation in bike space so the hair does not twist with every head turn.
  // Damped directions retain the previous frame. The collision pass only rotates bones.
  const cache = new Map<number, T.Vector3>()
  function project(
    i: number,
    j: number,
    dir: T.Vector3,
    rate: number,
    dt: number,
    limit: (p: T.Vector3) => void,
  ) {
    const root = local(i),
      len = bind[j].distanceTo(bind[i])
    let last = cache.get(i)
    if (!last) {
      last = dir.clone().normalize()
      cache.set(i, last)
    }
    last.lerp(dir.normalize(), 1 - Math.exp(-dt * rate)).normalize()
    const point = root.clone().addScaledVector(last, len)
    for (let iter = 0; iter < 3; iter++) {
      limit(point)
      last.copy(point).sub(root).normalize()
      point.copy(root).addScaledVector(last, len)
    }
    align(i, j, last.clone())
  }
  function clearance(t: number, wind: number, sway: number, brake: number, dt: number) {
    const seat = V(0, 0.908, -0.175)
    const wheelDistance = (p: T.Vector3) => Math.hypot(p.y - 0.35, p.z + 0.51)
    const safeWheel = (p: T.Vector3) => {
      let gap = wheelDistance(p)
      if (gap < 0.45 && abs(p.x) < 0.29) {
        p.y = 0.35 + ((p.y - 0.35) * 0.452) / gap
        p.z = -0.51 + ((p.z + 0.51) * 0.452) / gap
      }
    }
    stats.hemGap = stats.braidGap = stats.sleeveGap = 10
    for (let d of [-1, 1]) {
      const knee = local(d === 1 ? 306 + 1 : 304),
        hip = local(d === 1 ? 306 : 303)
      const lateral = (p: T.Vector3) => {
        const u = knee.clone().sub(hip)
        const at = hip.clone().addScaledVector(u, clamp(p.clone().sub(hip).dot(u) / u.lengthSq(), 0, 1))
        if (Math.hypot(at.y - p.y, at.z - p.z) < 0.134) p.x = d * max(d * p.x, d * at.x + 0.123)
        if (p.z < 0.12 && p.y < 1.08) p.x = d * max(0.215, p.x * d)
      }
      for (let a of d > 0 ? [273] : [282, 283, 284]) {
        let step = d > 0 ? 1 : 3
        for (let j = 0; j < (d > 0 ? 8 : 6); j++) {
          let i = a + j * step
          project(
            i,
            i + step,
            V(
              d * (0.085 + 0.17 * Math.exp(-j * 0.78)) + 0.1 * sway,
              -1,
              -0.48 - 0.74 * wind + 0.12 * sin(4 * t - j * 0.59) + 0.14 * brake,
            ),
            13 - j * 0.7,
            dt,
            lateral,
          )
          let pt = local(i + step)
          stats.sleeveGap = min(stats.sleeveGap, pt.distanceTo(knee))
        }
      }
      for (let j = 0; j < 7; j++) {
        let i = (d > 0 ? 258 : 257) + 2 * j
        project(
          i,
          i + 2,
          V(
            d * (0.26 - j * 0.019) + 0.21 * sway,
            -0.73 + 0.45 * wind + 0.14 * sin(4 * t - 0.66 * j),
            -1.18 + 0.078 * j - 0.15 * brake,
          ),
          13 - j,
          dt,
          (p) => {
            p.x = d * max(0.123, d * p.x)
            safeWheel(p)
            if (p.distanceTo(seat) < 0.177) p.z = min(p.z, -0.28)
          },
        )
        stats.hemGap = min(stats.hemGap, wheelDistance(local(i + 2)) - 0.35)
      }
    }
    const back = local(12),
      neck = local(13)
    for (let j = 0; j < 23; j++) {
      const i = 120 + j,
        u = j / 22,
        wave = sin(3 * t - u * 5)
      const dir = V(
        0.17 + sway * (0.76 + 0.69 * u) + 0.075 * wave,
        -0.86 + 0.49 * wind + 0.12 * wave - 0.09 * brake,
        -0.64 - 0.51 * wind - 0.41 * Math.exp(-j * 0.13) + brake * 0.18,
      )
      project(i, i + 1, dir, 18 - u * 12, dt, (p) => {
        if (j >= 2 && p.y < neck.y + 0.05) {
          const z = lerp(back.z - 0.124, neck.z - 0.131, smooth(p.y, back.y, neck.y))
          p.z = min(z, p.z)
        }
        if (p.y < 1.08) p.z = min(p.z, -0.386)
        safeWheel(p)
      })
      stats.braidGap = min(stats.braidGap, wheelDistance(local(i + 1)) - 0.35)
    }
  }
  let sway = 0,
    velocity = 0,
    wind = 0
  function pose(
    goals: any[],
    t: number,
    phase: number,
    speed: number,
    steer: number,
    sprint: number,
    brake: number,
    idle: number,
    dt: number,
    portrait = 0,
  ) {
    const lean = 0.55 + sprint * 0.164 + brake * 0.09 + 0.027 * abs(steer) + 0.008 * sin(t * 2.4),
      shift = sin(phase) * (0.007 + 0.016 * sprint) + 0.012 * steer
    const hipY = 1.035 + 0.057 * sprint + (0.004 + 0.007 * sprint) * cos(2 * phase) - 0.021 * idle
    const hipZ = -0.147 + 0.074 * sprint + 0.021 * brake
    mesh.position.set(shift, hipY - bind[95].y, hipZ - bind[95].z)
    mesh.matrixWorld.makeTranslation(...mesh.position.toArray())
    bones[8].rotation.set(lean * 0.63, 0, shift * 0.6)
    bones[9].rotation.x = lean * 0.22
    bones[10].rotation.set(lean * 0.15, -shift * 1.33, -shift * 1.4)
    bones[21].rotation.y = -0.135 - 0.065 * steer
    bones[24].rotation.y = 0.135 - 0.065 * steer
    bones[13].rotation.x = -lean * 0.62
    bones[14].rotation.set(
      -lean * 0.38 + 0.035 + 0.023 * sin(t * 1.8),
      steer * 0.42 + portrait * 0.51,
      -shift * 1.2,
    )
    for (let i of [16, 17]) bones[i].rotation.y = portrait * 0.15 + steer * 0.16
    mesh.morphTargetInfluences[45] = max(0, 1 - abs((t % 4.43) - 3.05) * 9)
    mesh.morphTargetInfluences[19] = 0.17 + portrait * 0.25
    wind = damp(wind, min(speed / 12, 1), 4, dt)
    velocity += dt * (32 * (-steer * 0.42 + sin(t * 2.7) * 0.08 - sway) - 7 * velocity)
    sway += velocity * dt
    for (let i of [144, 153, 162, 91, 92, 93, 94])
      bones[i].rotation.z = 0.055 * sin(t * 3 + i) + sway * 0.13
    for (let i = 0; i < 15; i++) {
      let front = cos((i * TAU) / 15),
        side = sin((i * TAU) / 15)
      bones[167 + i].rotation.set(-0.44 * max(0, front), 0, (0.19 + 0.064 * sprint) * side)
      const lift = 0.5 + 0.5 * cos(phase) * side
      bones[182 + i].rotation.x = -(0.46 + 0.32 * lift) * max(0, front)
      bones[197 + i].rotation.x = -0.22 * max(0, front) + 0.32 * max(0, -front)
    }
    for (let b of mesh.children) b.updateMatrixWorld(true)
    stats.handError = stats.footError = 0
    for (let idx = 0; idx < 2; idx++) {
      const { foot, hand } = goals[idx],
        d = idx ? 1 : -1
      const q = Q().setFromAxisAngle(X, 0.062 * d * sin(phase) + 0.03 * sprint + idle * (idx ? 0 : 0.13))
      const ankle = foot.clone().sub(V(0.005 * d, -0.164, 0.072).applyQuaternion(q))
      if (!idx) ankle.lerp(V(-0.231, 0.164, -0.112), idle)
      for (let i of idx ? [95, 306] : [98, 303])
        stats.footError = max(stats.footError, solve(i, i + 1, i + 2, ankle, V(d * 0.24, 0, 1), q))
      let j = idx ? 26 : 59
      const wrist = hand.clone().add(V(-d * 0.012, 0.037, -0.075))
      const palm = Q()
        .setFromAxisAngle(Y, -d * 1.51)
        .multiply(Q().setFromAxisAngle(V(0, 0, 1), d * 0.57))
      stats.handError = max(
        stats.handError,
        solve(j, j + 5, j + 10, wrist, V(0.64 * d, -1, -0.55), palm),
      )
    }
    clearance(t, wind, sway, brake, dt)
    mesh.updateMatrixWorld(true)
  }
  // Diagnostic only. Evaluate skinned vertices in bicycle space against the actual tyre torus.
  function measure() {
    mesh.updateWorldMatrix(true, true)
    let p = V(),
      near = [10, 10],
      hits = [0, 0]
    for (let i = 0; i < a.vertices.length; i++) {
      const indices = a.vertices[i].skinIndices
      const part = indices.some((n) => n >= 120 && n <= 143)
        ? 0
        : indices.some((n) => n >= 257 && n <= 272)
          ? 1
          : -1
      if (part < 0) continue
      p.fromBufferAttribute(g.getAttribute('position'), i)
      mesh.applyBoneTransform(i, p).add(mesh.position)
      const gap = Math.hypot(p.x, Math.hypot(p.y - 0.35, p.z + 0.51) - 0.328) - 0.022
      near[part] = min(near[part], gap)
      if (gap < 0) hits[part]++
    }
    return { braid: near[0], hem: near[1], tyreIntersections: hits[0] + hits[1] }
  }
  return { mesh, outline, pose, stats, firstPerson, measure }
}
