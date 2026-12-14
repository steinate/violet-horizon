// Compile only the data used by the game. Do not copy model source files or credentials.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { MMDParser } from 'three/addons/libs/mmdparser.module.js'
import { compileRider } from '../src/mesh.mjs'
import { readScore } from '../src/midi.mjs'

const root = process.env.RAIDEN_DIR
assert(root, '请设置 RAIDEN_DIR 指向原始角色目录')
const manifest = readFileSync('tests/files.sha256.txt', 'utf8')
  .split(/\r?\n/)
  .filter((x) => /^[a-f0-9]{64} /.test(x))
assert.equal(manifest.length, 12)
const files = new Map(
  manifest.map((line) => {
    const name = line.slice(65)
    assert(!name.includes('..') && !name.startsWith('/'))
    const bytes = readFileSync(join(root, name))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), line.slice(0, 64), name)
    return [name, bytes]
  }),
)
const input = (name) => Uint8Array.from(files.get(name)).buffer
const model = new MMDParser.Parser().parsePmx(input('雷电将军.pmx'), true)
const { rig, buffers } = compileRider(model)
const score = readScore(input('raiden_shogun_theme_arrangement.mid'))
assert.deepEqual(
  [
    buffers.position.length / 3,
    buffers.triangles.length / 3,
    rig.bones.length,
    rig.materials.length,
    rig.morphs.length,
    score.notes.length,
  ],
  [20614, 25517, 309, 23, 64, 1408],
)
const parts = new Map([
  ['rig', Buffer.from(JSON.stringify(rig))],
  ['notes', Buffer.from(JSON.stringify(score))],
])
for (const [name, attribute] of Object.entries(buffers)) parts.set(name, Buffer.from(attribute.buffer))
for (const name of rig.textures) parts.set(name, files.get(name))
const header = Buffer.from(
  JSON.stringify(Array.from(parts, ([name, bytes]) => [name, bytes.length])) + '\n',
)
const raw = Buffer.concat([header, ...parts.values()])
const pack = gzipSync(raw, { level: 9 })
const path = 'docs/island.vh'
writeFileSync(path + '.tmp', pack)
assert(gunzipSync(readFileSync(path + '.tmp')).equals(raw))
renameSync(path + '.tmp', path)
console.log('Game data verified:', pack.length, 'bytes,', rig.textures.length, 'material maps')
