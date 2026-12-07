import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright-core')
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--no-first-run'],
})
try {
  let p = await b.newPage({ viewport: { width: 1120, height: 680 }, hasTouch: true })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => console.log('ERROR', e.stack))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  let click = (id) =>
      p
        .locator('[data-id="' + id + '"]')
        .first()
        .tap(),
    shot = async (name) => {
      await p.waitForTimeout(550)
      await p.screenshot({ path: name + '.png' })
    }
  await p.goto(pathToFileURL(resolve('dist/TidalFront.html')).href)
  await shot('menu')
  console.log((await p.locator('body').innerText()).slice(0, 180))
  await click('start')
  await click('back')
  await shot('board')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await p.touchscreen.tap(216, 454)
  await click('choose0')
  await shot('buy')
  await click('build')
  await p.touchscreen.tap(216, 454)
  await click('up0')
  await click('close')
  await click('go')
  await click('rate')
  await click('skill0')
  await p.touchscreen.tap(185, 245)
  await click('cast')
  await click('pause')
  await click('back')
  await shot('fight')
  console.log(await p.locator('body').innerText())
} finally {
  await b.close()
}
