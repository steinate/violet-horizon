// Pack exactly the assets consumed by this game. Never scan the surrounding project.
import { randomBytes, createCipheriv, createDecipheriv, createHash } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import assert from 'node:assert/strict'

const root = process.env.RAIDEN_DIR
const path = 'docs/ride.vh'
const keyPath = resolve(process.argv[2] || '../紫电骑行-自用密钥.txt')
assert(root, '请设置 RAIDEN_DIR 指向原始角色目录')
assert(!keyPath.startsWith(process.cwd() + sep), '密钥必须保存在仓库以外')
const manifest = readFileSync('tests/files.sha256.txt', 'utf8')
  .split(/\r?\n/)
  .filter((x) => /^[a-f0-9]{64} /.test(x))
assert.equal(manifest.length, 12)
const files = manifest.map((line) => {
  const name = line.slice(65)
  assert(!name.includes('..') && !name.startsWith('/'))
  const bytes = readFileSync(join(root, name))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), line.slice(0, 64), name)
  return { name, bytes }
})
const index = Buffer.from(JSON.stringify(files.map((f) => [f.name, f.bytes.length])) + '\n')
const body = Buffer.concat([index, ...files.map((f) => f.bytes)])
if (!existsSync(keyPath)) {
  writeFileSync(keyPath, randomBytes(32).toString('base64url') + '\n', { mode: 0o600, flag: 'wx' })
}
const key = Buffer.from(readFileSync(keyPath, 'utf8').trim(), 'base64url')
assert.equal(key.length, 32)
const iv = randomBytes(12)
const cipher = createCipheriv('aes-256-gcm', key, iv)
const bundle = Buffer.concat([iv, cipher.update(body), cipher.final(), cipher.getAuthTag()])
writeFileSync(path + '.tmp', bundle)
const disk = readFileSync(path + '.tmp')
const check = createDecipheriv('aes-256-gcm', key, disk.subarray(0, 12))
check.setAuthTag(disk.subarray(-16))
assert(Buffer.concat([check.update(disk.subarray(12, -16)), check.final()]).equals(body))
renameSync(path + '.tmp', path)
console.log('已验证 12 项原始资源及解密结果。请在仓库外备份密钥。')
