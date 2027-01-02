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

for (const [rate, text, profit, width] of [
  [80, '신사옥 착공 첫날, 지하에서 금맥 발견', 450000, 1440],
  [-70, 'CEO, 중국 스파이와 불륜 의혹… 긴급 이사회 소집', -350000, 390],
  [-80, '주력 생산 공장에 대형 화재, 가동 전면 중단', 0, 1280],
] as const) {
  test('거래 종료 후 속보 신문과 손익 발표 순서 ' + rate, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('**/api/rooms/*/state', async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      if (json.phase === 'RESULT') {
        json.result.breakingNews = { companyId: 1, text, changeRate: rate }
        json.result.profits = [{ playerId: json.me.playerId, profit }]
      }
      await route.fulfill({ response, json })
    })
    await page.goto('/')
    await page.getByLabel('닉네임').fill('유노')
    await page.locator('button[type=submit]').click()
    const preview = page.locator('select[aria-label="모의 화면"]')
    await expect(preview).toBeAttached()
    await page.keyboard.press('Shift+d')
    await preview.selectOption('TRADE')
    await page.keyboard.press('Shift+d')
    await page.getByRole('button', { name: '알겠어요' }).click()
    await page.getByRole('button', { name: /주문 없이 거래 종료/ }).click()
    const paper = page.locator('[data-phase-intro="NEWS"]')
    const star = page.locator('[data-phase-intro][data-gain]')
    const results = page.getByRole('region', { name: '발언 대조' })
    await expect(paper).toContainText('속보!')
    await expect(paper).toContainText((rate > 0 ? '+' : '') + rate + '%')
    const title = paper.locator('strong')
    await expect(title).toHaveText('한빛드론, ' + text)
    await expect(star).toHaveCount(0)
    await expect(results).toHaveCount(0)
    await expect(paper.locator('div')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    expect(
      await title.evaluate(
        (el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth,
      ),
    ).toBe(true)
    await page.screenshot({ path: info.outputPath('breaking.png') })
    await expect(paper).toHaveCount(0)
    if (profit) {
      await expect(star).toHaveAttribute('data-gain', String(profit > 0))
      await expect(results).toHaveCount(0)
    } else await expect(star).toHaveCount(0)
    await expect(results).toContainText(text)
    await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
  })
}
