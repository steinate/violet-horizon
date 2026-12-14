// Optional integration test, same prerequisites as tests/run.mjs.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5168/')
  await p.locator('[data-do="relax"]').click()
  await p.waitForTimeout(3000)
  const stats = () => p.evaluate(() => window.violet.stats)
  assert.ok((await stats()).cruise)
  assert.ok((await stats()).music.duration > 0)
  await p.keyboard.press('p')
  await p.keyboard.press('e')
  let prev = -1,
    key = '',
    n = 0
  for (let i = 0; i < 220; i++) {
    const state = await stats()
    if (!state.run) break
    if (state.ring !== prev) {
      if (key) await p.keyboard.up(key)
      key = ['', 'a', 'd', '', 'd', 'a'][state.ring]
      prev = state.ring
      if (key) await p.keyboard.down(key)
    }
    if (i % 7 === 0) {
      const gap = await p.evaluate(() => window.violet.measure())
      assert.equal(gap.tyreIntersections, 0)
      n++
    }
    await p.waitForTimeout(110)
  }
  if (key) await p.keyboard.up(key)
  const result = await stats()
  assert.equal(result.hits, 6)
  assert.ok(result.cruise)
  console.log('points', result.points, 'tyre checks', n)
  await p.reload()
  await p.locator('[data-do="resume"]').click()
  assert.equal((await stats()).album, 1)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
