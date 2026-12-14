import * as T from 'three'
import { data } from './ride'
// Depth-aware single-pass finishing. Sample colours in linear space, convert only on the final pass.
export function lens(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const quadScene = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
  })
  const u = {
    nearPlane: { value: 0.045 },
    rgb: { value: target.texture },
    depthTex: { value: target.depthTexture },
    px: { value: new T.Vector2(1, 1) },
    focus: { value: 4 },
    bloom: { value: 0.14 },
    dof: { value: 0 },
    speed: { value: 0 },
    ao: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 screen;void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
 varying vec2 screen;
 uniform sampler2D rgb,depthTex;uniform vec2 px;uniform float nearPlane,focus,bloom,dof,speed,ao;
 float dist(vec2 p){float d=texture2D(depthTex,p).r;return nearPlane*1000./(1000.-(1000.-nearPlane)*d);}
 void main(){
  vec2 p=screen,rad=p-.5;
  vec3 base=texture2D(rgb,p).rgb;
  float z=dist(p);
  float blur=dof*smoothstep(focus+.58,focus+6.,z);
  float motion=speed*smoothstep(.18,.53,length(rad));
  vec3 sum=base,bright=vec3(0.);float occ=0.,count=1.;
  vec2 a=vec2(.92,.39);
  for(int i=0;i<10;i++){
   float f=(float(i)+1.)*.1;
   a=mat2(-.737,.676,-.676,-.737)*a;
   vec2 delta=a*px;
   float gap=z-dist(p+delta*(1.+f*min(24.,62./z)));
   occ+=smoothstep(.025,.14,gap)*(1.-smoothstep(.16,.64,gap));
   vec3 c=texture2D(rgb,p+delta*(1.+f*15.)).rgb;
   bright+=c*smoothstep(.68,1.14,dot(c,vec3(.3,.55,.15)));
   if(blur+motion>.001){
    vec2 tap=p+delta*(.8+blur*3.1)*f+rad*f*motion*.022;
    float valid=step(focus+.19,dist(tap))+motion;valid=min(1.,valid);
    sum+=texture2D(rgb,tap).rgb*valid;count+=valid;
   }
  }
  vec3 col=mix(base,sum/count,max(blur*.87,motion*.53))*(1.-occ*.052*ao*(1.-smoothstep(10.,24.,z)));
  col+=bright*bloom*.1;
  col=mix(vec3(dot(col,vec3(.21,.72,.07))),col,1.068);
  col=col*vec3(1.035,1.01,1.028)+vec3(.003,.001,.005);
  col=mix(col,1.-.23*exp((.77-col)/.23),step(vec3(.77),col));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`,
  })
  quadScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  renderer.info.autoReset = false
  const supported = renderer.extensions.has('EXT_color_buffer_float')
  return (focus: number, portrait: boolean, sprint: number) => {
    renderer.info.reset()
    if (!supported || data.quality < 2 || !data.post) {
      renderer.render(scene, camera)
      return
    }
    const { width, height } = renderer.domElement
    if (
      width !== target.width ||
      height !== target.height ||
      target.samples !== (data.quality >= 3 ? 4 : 2)
    ) {
      target.dispose()
      target.samples = data.quality >= 3 ? 4 : 2
      target.setSize(width, height)
    }
    u.nearPlane.value = camera.near
    u.px.value.set(1 / width, 1 / height)
    u.focus.value = focus
    u.dof.value = portrait && data.dof ? 1 : 0
    u.speed.value = data.motion ? sprint : 0
    u.bloom.value = data.bloom
    u.ao.value = data.ao ? 1 : 0
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quadScene, ortho)
  }
}
