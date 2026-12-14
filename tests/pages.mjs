// Run against the contents of docs/ served under a project subpath, without serve.py.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = process.env.GAME_URL || 'http://127.0.0.1:5276/violet-horizon/'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  const requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push([r.method(), r.url()])
  })
  page.setDefaultTimeout(60000)
  const ready = async () => {
    await page.waitForFunction(() => window.violet)
    assert.equal(await page.locator('#unlock, #pass, #key-file, input[type=password]').count(), 0)
    await page.locator('[data-do="relax"]').waitFor()
  }
  await page.goto(url)
  await ready()
  const stats = () => page.evaluate(() => window.violet.stats)
  const model = await stats()
  assert.deepEqual(
    [model.vertices, model.modelTriangles, model.bones, model.morphs, model.materials],
    [20614, 25517, 309, 64, 23],
  )
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.locator('[data-do="relax"]').click()
  await page.waitForFunction(() => window.violet.stats.music.level > 0)
  assert.equal((await stats()).music.notes, 1408)
  assert.ok((await stats()).cruise)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.violet.stats.run)
  await page.reload()
  await ready()
  assert.equal((await stats()).modelTriangles, 25517)
  await page.locator('[data-do="relax"]').click()
  await page.waitForFunction(() => window.violet.stats.music.level > 0 && window.violet.stats.cruise)
  assert.deepEqual(errors, [])
  assert.ok(
    requests.every(
      ([verb, target]) =>
        ['GET', 'HEAD'].includes(verb) && target.startsWith(url) && !target.includes('/model/'),
    ),
  )
  assert.equal(requests.filter(([, target]) => target.endsWith('island.vh')).length, 2)
  console.log(
    'Static subpath OK: keyless start, PMX, music, cruise, rush, keyless reload and request scope',
  )
} finally {
  await browser.close()
}
