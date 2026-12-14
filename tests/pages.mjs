// Run against the contents of docs/ served under a project subpath, without serve.py.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = process.env.GAME_URL || 'http://127.0.0.1:5276/violet-horizon/'
const key = process.env.VIOLET_KEY_FILE || '../紫电骑行-自用密钥.txt'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  const requests = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url()) })
  page.on('request', r => {
    if (r.url().startsWith('http')) requests.push([r.method(),r.url()])
  })
  await page.goto(url)
  await page.locator('#pass').fill('A'.repeat(43))
  await page.locator('#unlock button[type=submit]').click()
  await page.getByText('密钥与资源包不匹配', {exact:false}).waitFor()
  await page.locator('#key-file').setInputFiles(key)
  await page.waitForFunction(() => window.violet)
  const stats = () => page.evaluate(() => window.violet.stats)
  const model = await stats()
  assert.deepEqual([model.vertices, model.modelTriangles, model.bones, model.morphs, model.materials],
    [20614,25517,309,64,23])
  await page.setViewportSize({width: 1366, height: 768})
  await page.locator('[data-do="relax"]').click()
  await page.waitForFunction(() => window.violet.stats.music.level > 0)
  assert.equal((await stats()).music.notes, 1408)
  assert.ok((await stats()).cruise)
  await page.keyboard.press('e')
  await page.waitForFunction(() => window.violet.stats.run)
  await page.reload()
  await page.locator('#pass').waitFor()
  assert.deepEqual(errors, [])
  assert.ok(requests.every(([verb, target])=>['GET','HEAD'].includes(verb) && target.startsWith(url) && !target.includes('/model/')))
  assert.equal(requests.filter(([,target])=>target.endsWith('ride.vh')).length,1)
  console.log('Static subpath OK: bad key recovery, PMX, music, cruise, rush, reload and request scope')
} finally {
  await browser.close()
}
