import * as T from 'three'
import { clock, V, Y, TAU, PI, random, cos, sin, light, lerp, mod, smooth, clamp } from './base'
const noise = `
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 f=fract(p),q=f*f*(3.-2.*f),i=floor(p);return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+1.),q.x),q.y);}
float fb(vec2 p){return n(p)*.54+.26*n(p*2.1)+.13*n(p*4.3)+.07*n(p*9.5);}
`
export function skies(scene: T.Scene) {
  const sun = new T.DirectionalLight(0xffead9, 2),
    hemi = new T.HemisphereLight(0xfffdff, 0xcabaff, 1.8)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, near: 0.5, far: 88 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.015
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 3
  scene.add(sun, hemi, sun.target)
  const fog = new T.FogExp2(0xc4e1ff, 0.0105)
  scene.fog = fog
  const uniforms = {
    t: clock,
    topColor: { value: new T.Color() },
    horizon: { value: fog.color },
    day: { value: 1 },
    cloud: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(850, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir; uniform vec3 topColor,horizon;uniform float t,day,cloud;
 ${noise}
 void main(){
 vec3 d=normalize(dir);float h=max(.0,d.y);
 vec3 col=mix(horizon,topColor,smoothstep(-.035,.64,h));
 vec2 p=d.xz/(h+.085)*1.6+vec2(.007*t,0.);
 float f=fb(p)+.085*fb(3.*p)+cloud*.12;
 float c=smoothstep(.557,.59,f)*smoothstep(.01,.18,h);
 vec3 body=mix(horizon,vec3(1.,.97,.96)*(.18+.95*day),.15+.85*smoothstep(.55,.69,f));
 col=mix(col,body,c*.94);
 col+=pow(max(0.,dot(d,normalize(vec3(.53,.43,.67)))),18.)*vec3(1.,.71,.5)*.46;
 col+=step(.9988,hash(floor(700.*d.xz)))*(1.-day)*h;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  sky.renderOrder = -9
  scene.add(sky)
  const ocean = new T.Mesh(
    new T.PlaneGeometry(2200, 2200),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `varying vec3 p;uniform float t,day;uniform vec3 horizon;
 ${noise}
 void main(){
 float d=distance(cameraPosition,p);
 vec2 q=p.xz*vec2(.75,2.2);
 float f=fb(q+vec2(t*.36,.0))+.16*n(q*2.-t*.35);
 vec3 col=mix(vec3(.013,.29,.59),vec3(.035,.84,.88),f);
 col+=smoothstep(.77,.84,f)*.68;
 gl_FragColor=vec4(mix(col*(.16+.88*day),horizon,smoothstep(20.,234.,d)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  ocean.rotation.x = -PI / 2
  ocean.position.y = -0.5
  scene.add(ocean)
  const rnd = random(8756)
  const peaks = new T.IcosahedronGeometry(1, 3),
    pos = peaks.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      k = 1 + 0.08 * cos(16 * x + 9 * z) + 0.06 * cos(z * 23)
    pos.setXYZ(i, x * k, y * (1 - 0.3 * Math.abs(x)) * k, z * k)
  }
  peaks.computeVertexNormals()
  const mounts = new T.InstancedMesh(peaks, new T.MeshLambertMaterial({ color: 0x708fba }), 54)
  for (let i = 0; i < 54; i++) {
    let a = i * 2.4,
      r = i % 2 ? 260 + rnd() * 42 : 545 + rnd() * 85
    mounts.setMatrixAt(
      i,
      new T.Matrix4().compose(
        V(r * cos(a), -18, r * sin(a)),
        new T.Quaternion().setFromAxisAngle(Y, a),
        V(35 + rnd() * 54, 47 + rnd() * 99, 27 + rnd() * 38),
      ),
    )
  }
  scene.add(mounts)
  const pal = [
    ['#17164a', '#655e9f', '#bcafff', 0.25],
    ['#8089e3', '#ffded5', '#ffbe93', 0.78],
    ['#3288e8', '#cdeaff', '#fff1dc', 1],
    ['#9873cb', '#ffbf9a', '#ff985c', 0.74],
    ['#17164a', '#655e9f', '#bcafff', 0.25],
  ]
  return (p: T.Vector3, hour: number, weather: number, quality: number) => {
    let k = Math.floor(hour / 6),
      f = smooth(hour % 6, 0, 6),
      a = pal[k],
      b = pal[k + 1],
      cloud = weather === 2 ? 1 : weather === 1 ? 0.55 : 0
    const set = (c: T.Color, i: number) => c.set(a[i] as string).lerp(new T.Color(b[i] as string), f)
    let day = lerp(+a[3], +b[3], f) * (1 - cloud * 0.28)
    set(uniforms.topColor.value, 0).lerp(new T.Color(0x7679a1), cloud * 0.78)
    set(fog.color, 1).lerp(new T.Color(0xb5bed1), cloud * 0.78)
    set(sun.color, 2)
    sun.intensity = day * (2.07 - cloud)
    hemi.intensity = 0.49 + day * 1.32
    hemi.color.copy(fog.color).lerp(new T.Color(0xfffaff), 0.55)
    light.value.setRGB(0.41 + day * 0.62, 0.41 + day * 0.61, 0.67 + day * 0.35)
    fog.density = 0.009 + cloud * 0.005 + (quality < 2 ? 0.004 : 0)
    uniforms.day.value = day
    uniforms.cloud.value = cloud
    sky.position.copy(p)
    sun.position.copy(p).add(V(15, 24, 13))
    sun.target.position.copy(p)
  }
}
