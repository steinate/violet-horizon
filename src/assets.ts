// Both Pages and the local launcher use the same build. Only the launcher
// has a loopback-only endpoint for reading the original files directly.
const files = new Map<string, ArrayBuffer>()
const midi = 'raiden_shogun_theme_arrangement.mid'
let local = false

export async function asset(name: string): Promise<ArrayBuffer> {
  name = name.replaceAll('\\', '/')
  if (local) {
    const response = await fetch('./model/' + name)
    if (!response.ok) throw Error('缺少本机资源 ' + name)
    return response.arrayBuffer()
  }
  const data = files.get(name === 'score' ? midi : name)
  if (!data) throw Error('资源包中缺少 ' + name)
  return data
}

async function unpack(value: string, data: ArrayBuffer) {
  const bytes = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/') + '='), (c) =>
    c.charCodeAt(0),
  )
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt'])
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: data.slice(0, 12) },
    key,
    data.slice(12),
  )
  const end = new Uint8Array(raw).indexOf(10)
  if (end < 0) throw Error()
  const index: [string, number][] = JSON.parse(new TextDecoder().decode(raw.slice(0, end)))
  let offset = end + 1
  for (const [name, length] of index) {
    files.set(name, raw.slice(offset, offset + length))
    offset += length
  }
  if (offset !== raw.byteLength || files.size !== 12) throw Error()
}

export async function prepareAssets() {
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const res = await fetch('./', { method: 'HEAD', cache: 'no-store' })
    local = res.headers.get('X-Violet-Local') === '1'
    if (local) return
  }
  if (!crypto.subtle) throw Error('请使用 HTTPS 或本机回环地址打开游戏。')
  const form = document.querySelector<HTMLFormElement>('#unlock')!
  const message = document.getElementById('message')!
  const progress = document.querySelector('progress')!
  const field = form.querySelector<HTMLInputElement>('#pass')!
  const picker = form.querySelector<HTMLInputElement>('#key-file')!
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const choose = form.querySelector<HTMLButtonElement>('button[type=button]')!
  let encrypted: ArrayBuffer | undefined
  form.hidden = false
  progress.hidden = true
  message.innerText = '请选择自用密钥文件，或粘贴密钥'
  await new Promise<void>((resolve) => {
    choose.onclick = () => picker.click()
    picker.onchange = async () => {
      const file = picker.files?.[0]
      picker.value = ''
      if (!file) return
      if (file.size > 256) {
        message.innerText = '请选择「紫电骑行-自用密钥.txt」'
        return
      }
      field.value = (await file.text()).trim()
      form.requestSubmit()
    }
    form.onsubmit = async (event) => {
      event.preventDefault()
      if (submit.disabled) return
      const value = field.value.trim()
      field.value = ''
      if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
        message.innerText = '密钥格式不符，请选择自用密钥文件'
        return
      }
      choose.disabled = submit.disabled = true
      try {
        message.innerText = '正在打开鸣樱岛资源包…'
        if (!encrypted) {
          const r = await fetch('./ride.vh')
          if (!r.ok) throw Error()
          encrypted = await r.arrayBuffer()
        }
        await unpack(value, encrypted)
        form.remove()
        progress.hidden = false
        resolve()
      } catch {
        message.innerText = encrypted
          ? '密钥与资源包不匹配，请重新选择'
          : '无法下载资源包，请检查网络并重试'
        choose.disabled = submit.disabled = false
        field.focus()
      }
    }
  })
}
