// Optional end-to-end test. Launch serve.py first and make playwright available.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const click = id => page.locator('[data-do="'+id+'"]:visible').last().click()
  const stats = () => page.evaluate(() => window.violet.stats)
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5168/')
  await page.waitForFunction(()=>window.violet)
  const model = await stats()
  assert.deepEqual([model.vertices,model.modelTriangles,model.bones,model.morphs,model.materials],
     [20614,25517,309,64,23])
  for(const trial of process.argv.includes('--full') ? [2,1] : [2]){
    await click('race')
    await click('trial'+trial)
    await page.keyboard.down('w')
    await page.keyboard.down('Shift')
    await page.waitForTimeout(3500)
    const samples=[]
    for(let i=0;i<300;i++){
      await page.waitForTimeout(1000)
      const state=await stats()
      samples.push(state)
      if(state.modal==='result')break
    }
    await page.keyboard.up('Shift')
    await page.keyboard.up('w')
    const last=samples.at(-1)
    console.log({last, meanFps:samples.reduce((a,x)=>a+x.fps,0)/samples.length,
      maxHandError:Math.max(...samples.map(x=>x.handError)),
      maxFootError:Math.max(...samples.map(x=>x.footError))})
    assert.equal(last.modal,'result')
    assert.equal(last.cp,trial===2?6:10)
    assert.ok(last.time<(trial===2?53:250))
    await click('home')
  }
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
