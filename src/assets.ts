import { compileRider } from './mesh.mjs'

const files = new Map<string, ArrayBuffer>()
export let local = false

function take(name: string) {
  const data = files.get(name)
  if (!data) throw Error('资源包中缺少 ' + name)
  files.delete(name)
  return data
}

export function bundledJSON(name: string) {
  return JSON.parse(new TextDecoder().decode(take(name)))
}

export async function asset(name: string): Promise<ArrayBuffer> {
  name = name.replaceAll('\\', '/')
  if (!local) return take(name)
  const response = await fetch('./model/' + name)
  if (!response.ok) throw Error('缺少本机资源 ' + name)
  return response.arrayBuffer()
}

export async function riderData() {
  if (local) {
    const { MMDParser } = await import('three/addons/libs/mmdparser.module.js')
    return compileRider(new MMDParser.Parser().parsePmx(await asset('雷电将军.pmx'), true))
  }
  return {
    rig: bundledJSON('rig'),
    buffers: {
      position: new Float32Array(take('position')),
      normal: new Float32Array(take('normal')),
      uv: new Float32Array(take('uv')),
      skinIndex: new Uint16Array(take('skinIndex')),
      skinWeight: new Float32Array(take('skinWeight')),
      triangles: new Uint16Array(take('triangles')),
    },
  }
}

export async function prepareAssets(report: (ratio: number) => void) {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const res = await fetch('./', { method: 'HEAD', cache: 'no-store' })
    local = res.headers.get('X-Violet-Local') === '1'
    if (local) return
  }
  const response = await fetch('./island.vh')
  if (!response.ok || !response.body) throw Error('无法下载游戏资源，请刷新页面重试。')
  const total = Number(response.headers.get('content-length'))
  let loaded = 0
  const stream = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength
        if (total) report(Math.min(1, loaded / total))
        controller.enqueue(chunk)
      },
    }),
  )
  const raw = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const end = new Uint8Array(raw).indexOf(10)
  if (end < 0) throw Error('游戏资源包不完整，请刷新页面重试。')
  const index: [string, number][] = JSON.parse(new TextDecoder().decode(raw.slice(0, end)))
  let offset = end + 1
  for (const [name, length] of index) {
    files.set(name, raw.slice(offset, offset + length))
    offset += length
  }
  if (offset !== raw.byteLength) throw Error('游戏资源包大小不匹配，请刷新页面重试。')
}
