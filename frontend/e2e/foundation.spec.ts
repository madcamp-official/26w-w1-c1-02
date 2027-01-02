import { expect, test } from '@playwright/test'
for (const [width, height] of [
  [1440, 900],
  [1366, 768],
  [1280, 720],
]) {
  test('같은 방에서 6개 상태를 표시한다 ' + width, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.screenshot({ path: testInfo.outputPath('home.png') })
    await page.getByLabel('닉네임').fill('지민')
    await page.locator('button[type=submit]').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('대기실')
    const url = page.url()
    const capture = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.screenshot({ path: testInfo.outputPath(name + '.png') })
    }
    await capture('lobby')
    await page.getByRole('button', { name: '게임 시작' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
    await expect(page.getByRole('timer')).toHaveCSS('color', 'rgb(181, 255, 218)')
    await expect(page.getByRole('timer')).toHaveCSS('font-size', '26px')
    if (width === 1440) {
      expect(await page.locator('header img').first().boundingBox()).toMatchObject({
        x: 124,
        y: 19.5,
        width: 37,
        height: 37,
      })
      expect((await page.getByRole('timer').boundingBox())?.x).toBe(242)
    }
    await expect(page.getByRole('radio', { name: '진실' })).toBeVisible()
    await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
    await capture('share')
    await page.keyboard.press('Shift+d')
    for (const [value, title] of Object.entries({
      CHECK: '소문 확인',
      TRADE: '거래',
      RESULT: '라운드 결과',
      FINISHED: '최종 순위',
      LOBBY: '대기실',
    })) {
      await page.getByRole('combobox').selectOption(value)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
      expect(page.url()).toBe(url)
      if (value === 'CHECK') {
        await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
        await capture('check')
      }
      if (value === 'TRADE') {
        await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
        await page.keyboard.press('Shift+d')
        await capture('trade')
        if (width === 1440)
          expect(await page.getByRole('timer').boundingBox()).toMatchObject({ x: 236, y: 87 })
        await page.getByRole('button', { name: '10주 즉시 매수' }).click()
        await expect(page.getByText(/주문 가능 9,240,000원/)).toBeVisible()
        await expect(page.getByRole('button', { name: /체결 1건/ })).toBeEnabled()
        await capture('fill')
        await page.keyboard.press('Shift+d')
      }
      if (value === 'RESULT') await expect(page.getByText('10,182,400원')).toBeVisible()
      if (value === 'RESULT' || value === 'FINISHED') {
        await page.keyboard.press('Shift+d')
        await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
        await capture(value === 'RESULT' ? 'result' : 'ranking')
        if (value === 'FINISHED') {
          await expect(page.getByRole('timer')).toHaveCount(0)
          await page.getByRole('button', { name: '이번 판 돌아보기' }).click()
          await expect(page.getByLabel('작성자')).toBeVisible()
          await capture('review')
          await page.getByRole('button', { name: '최종 순위로 돌아가기' }).click()
          await expect(page).toHaveURL(url)
        }
        await page.keyboard.press('Shift+d')
      }
    }
    await page.getByRole('button', { name: '나가기' }).click()
    await page.getByRole('dialog').getByText('나가기').click()
    await expect(page).toHaveURL('/')
  })
}

test('방 코드 검증 및 모의 상태 조회', async ({ page }) => {
  await page.goto('/rooms/AAAAAA')
  await expect(page.getByRole('alert')).toContainText('다시 입장')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await page.getByRole('button', { name: '게임 시작' }).click()
  const timer = page.getByRole('timer')
  await expect(timer).toBeVisible()
  const initial = await timer.textContent()
  await expect(timer).not.toHaveText(initial!)
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await page.keyboard.press('Shift+d')
  await expect(page.getByRole('combobox')).toBeVisible()
})
