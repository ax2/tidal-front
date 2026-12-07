import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { Game, newMeta } from '../src/game.ts'
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright-core')
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  let p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  let errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const click = (a) =>
    p
      .locator('[data-id="' + a + '"]')
      .first()
      .tap({ timeout: 10000 })
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('tidal-front-v1')))
  await p.addInitScript(() => {
    const Original = window.AudioContext
    window.AudioContext = class extends Original {
      constructor() {
        super()
        window.audioTest = this
      }
      createGain() {
        const g = super.createGain()
        if (!window.masterGain) window.masterGain = g
        return g
      }
    }
  })
  await p.goto(pathToFileURL(resolve('dist/verified/TidalFront.html')).href)
  await click('settings')
  await p.locator('[data-vol="volume"]').fill('0')
  assert.equal(await p.evaluate(() => window.masterGain.gain.value), 0)
  await click('quality0')
  await click('back')
  await p.reload()
  assert.equal((await read()).settings.volume, 0)
  await click('settings')
  await p.locator('[data-vol="volume"]').fill('35')
  await click('back')
  await click('start')
  await click('back')
  await p.touchscreen.tap(216, 454)
  await click('choose0')
  await click('build')
  await p.reload()
  await click('continue')
  assert.equal(await p.locator('#cash').innerText(), '210')
  await p.touchscreen.tap(216, 454)
  await click('up0')
  await click('close')
  await click('go')
  await click('pause')
  await p.waitForTimeout(500)
  assert.equal(await p.evaluate(() => window.audioTest.state), 'suspended')
  await click('back')
  await p.waitForTimeout(250)
  assert.equal(await p.evaluate(() => window.audioTest.state), 'running')
  await click('pause')
  await click('restart')
  await click('new')
  assert.equal(await p.locator('#cash').innerText(), '300')
  await click('pause')
  await click('menu')
  console.log('Audio, mute, reload, pause, restart and menu passed')
  for (let win of [false, true]) {
    let m = await read(),
      g = new Game(m)
    g.wave = win ? 20 : 1
    g.life = win ? 30 : 1
    g.cash = 30000
    if (win)
      for (let i = 0; i < 18; i++) {
        g.build(i, [4, 0, 3, 4, 2, 1][i % 6])
        let t = g.towers[i]
        while (t.level < 5) g.up(t, i % 2)
      }
    g.snapshot()
    await p.evaluate((m) => localStorage.setItem('tidal-front-v1', JSON.stringify(m)), m)
    await p.reload()
    await click('continue')
    await click('go')
    await click('rate')
    await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForTimeout(2200)
    await p.screenshot({ path: win ? 'beast.png' : 'loss.png' })
    await p.setViewportSize({ width: 390, height: 844 })
    await p.getByText(win ? '海岸守住了！' : '防线失守').waitFor({ timeout: 130000 })
    await p.screenshot({ path: win ? 'victory.png' : 'defeat.png' })
    assert.equal((await read()).save, null)
    console.log('Result', win, (await read()).best, errors)
    if (win) {
      await click('research')
      await click('tech0')
      await click('back')
    }
    await click('menu')
  }
  await p.reload()
  assert.equal((await read()).tech[0], 1)
  assert.equal((await read()).wins[0], 1)
  await click('mode2')
  await click('start')
  assert.deepEqual(errors, [])
  console.log('Endless unlocked. UI acceptance passed')
} finally {
  await b.close()
}
