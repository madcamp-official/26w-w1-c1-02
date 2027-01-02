import { expect, test } from '@playwright/test'

for (const [kind, nickname, profit, amount, color, width] of [
  ['banknotes', '고래', 199800, '+199,800원', 'rgb(255, 150, 143)', 1440],
  ['coins', '여우', -22400, '−22,400원', 'rgb(133, 201, 255)', 1440],
  ['banknotes', '우리동네최고의투자왕', 123456789, '+123,456,789원', 'rgb(255, 150, 143)', 1280],
] as const) {
  test('손익 발표 ' + amount, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 720 })
    await page.route('**/api/rooms/*/state', async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      if (json.phase === 'RESULT') json.result.profits = [{ playerId: json.me.playerId, profit }]
      await route.fulfill({ response, json })
    })
    await page.goto('/')
    await page.getByLabel('닉네임').fill(nickname)
    await page.locator('button[type=submit]').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('대기실')
    await expect(page.locator('select[aria-label="모의 화면"]')).toBeAttached()
    await page.keyboard.press('Shift+d')
    await page.getByRole('combobox').selectOption('RESULT')
    const intro = page.locator('[data-phase-intro]')
    await expect(intro.locator('svg use')).toHaveCount(27)
    await expect(intro.locator('img')).toHaveCount(profit < 0 ? 1 : 0)
    const counter = intro.locator('strong [aria-hidden]')
    await expect(counter).toBeVisible()
    await expect(counter).not.toHaveText(amount)
    await expect.poll(async () => await counter.textContent()).not.toBe('0원')
    await page.screenshot({ path: info.outputPath('motion.png') })

    await expect(intro.locator('b')).toHaveText(nickname)
    await expect.poll(() => counter.textContent(), { intervals: [60] }).toBe(amount)
    await expect(intro.locator('strong')).toHaveCSS('color', color)
    for (const tag of ['b', 'strong']) {
      const box = await intro.locator(tag).boundingBox()
      expect(box!.width).toBeLessThan(width * 0.38)
      if (width === 1440) expect(box!.y).toBe(tag === 'b' ? 352 : 442)
    }
    await page.screenshot({ path: info.outputPath(kind + '.png') })
    await expect(intro).toHaveCount(0)
  })
}
