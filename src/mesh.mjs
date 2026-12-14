// Compile the right-handed PMX once, retaining the exact attributes used by the renderer.
export const scale = 0.083
export function compileRider(a) {
  const size = a.vertices.length
  const position = new Float32Array(3 * size)
  const normal = new Float32Array(3 * size)
  const uv = new Float32Array(2 * size)
  const skinIndex = new Uint16Array(4 * size)
  const skinWeight = new Float32Array(4 * size)
  a.vertices.forEach((v, i) => {
    position.set(
      v.position.map((x) => x * scale),
      i * 3,
    )
    normal.set(v.normal, i * 3)
    uv.set(v.uv, i * 2)
    skinIndex.set(v.skinIndices, i * 4)
    skinWeight.set(v.skinWeights, i * 4)
  })
  if (size >= 65535) throw Error('模型顶点数超过 16 位索引范围')
  const triangles = new Uint16Array(a.faces.flatMap((f) => f.indices))
  // Only include the maps sampled by the game's actual shaders.
  const used = [...new Set(a.materials.map((m) => m.textureIndex))]
  const rig = {
    textures: used.map((i) => a.textures[i]),
    materials: a.materials.map(({ name, faceCount, textureIndex }) => ({
      name,
      faceCount,
      textureIndex: used.indexOf(textureIndex),
    })),
    bones: a.bones.map(({ name, position, parentIndex }) => ({ name, position, parentIndex })),
    morphs: a.morphs.map(({ name, elements }) => ({
      name,
      elements: elements.map(({ index, position }) => ({ index, position })),
    })),
  }
  return { rig, buffers: { position, normal, uv, skinIndex, skinWeight, triangles } }
}
