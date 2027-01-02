import { expect, test } from '@playwright/test'
import type { Playing } from '../src/game/room'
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
        y: 15.5,
        width: 45,
        height: 45,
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
        const bubbles = page.getByRole('listitem')
        await expect(bubbles).toHaveCount(4)
        expect(
          await bubbles.evaluateAll((items) =>
            items.map((i) => getComputedStyle(i).animationDelay),
          ),
        ).toEqual(['0s', '0.14s', '0.28s', '0.42s'])
        await expect(bubbles.last()).toHaveCSS('opacity', '1')
        await expect(bubbles.locator(':scope > span')).toHaveCount(4)
        const mine = bubbles.filter({ hasText: '지민 (나)' })
        await expect(mine.locator(':scope > span')).toHaveText('지')
        const widths = await bubbles
          .locator('p')
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().width))
        expect(widths).toEqual([430, 430, 430, 430])
        await capture('check')
      }
      if (value === 'TRADE') {
        const opening = page.locator('[data-phase-intro="TRADE"]')
        await expect(opening).toHaveText('정규장 개장')
        await expect(opening.locator('img')).toHaveJSProperty('naturalWidth', 240)
        await capture('market-open')
        await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
        await page.keyboard.press('Shift+d')
        const intro = page.getByRole('dialog', { name: '첫 거래 안내' })
        await expect(intro).toBeVisible()
        await expect(intro).toContainText('회사의 가치가 높아지면')
        await capture('onboarding')
        const buy = page.locator('button').filter({ hasText: '10주 즉시 매수' })
        const rect = await buy.boundingBox()
        await page.mouse.click(rect!.x + 10, rect!.y + 10)
        await expect(intro).toBeVisible()
        if (width === 1280) await page.keyboard.press('Escape')
        else await intro.getByRole('button', { name: '알겠어요' }).click()
        await expect(intro).toHaveCount(0)
        await expect(page.getByText(/보유 0주.*주문 가능 10,000,000원/)).toBeVisible()
        await capture('trade')
        if (width === 1440)
          expect(await page.getByRole('timer').boundingBox()).toMatchObject({ x: 236, y: 87 })
        await page.getByRole('button', { name: '10주 즉시 매수' }).click()
        await expect(page.getByText(/주문 가능 9,460,000원/)).toBeVisible()
        await expect(page.getByRole('button', { name: /체결 1건/ })).toBeEnabled()
        await capture('fill')
        await page.keyboard.press('Shift+d')
      }
      if (value === 'RESULT') {
        // Bot orders move the price, so derive the total from the current room state.
        const state = await page.waitForResponse((r) => r.url().endsWith('/state'))
        const { companies } = (await state.json()) as Playing
        const total = 9460000 + 10 * companies.find((c) => c.name === '한빛드론')!.price
        await expect(page.getByText('내 총자산').locator('strong')).toHaveText(
          total.toLocaleString('ko-KR') + '원',
        )
        const table = page.getByRole('region', { name: '발언 대조' })
        const rows = table.getByRole('article')
        await expect(rows).toHaveCount(4)
        const heights = await rows.evaluateAll((items) =>
          items.map((row) => row.getBoundingClientRect().height),
        )
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1)
        const last = (await rows.last().boundingBox())!
        const panel = (await table.boundingBox())!
        expect(Math.abs(last.y + last.height - panel.y - panel.height)).toBeLessThan(1)
      }
      if (value === 'RESULT' || value === 'FINISHED') {
        await page.keyboard.press('Shift+d')
        await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
        if (value === 'FINISHED') {
          const pieces = page.locator('main i')
          await expect(pieces).toHaveCount(40)
          await expect
            .poll(() =>
              pieces.evaluateAll(
                (items) => items.filter((item) => item.getBoundingClientRect().bottom < 260).length,
              ),
            )
            .toBeGreaterThan(10)
          expect(
            await page.evaluate(() =>
              document
                .getAnimations()
                .some((animation) => animation.effect?.getTiming().iterations === Infinity),
            ),
          ).toBe(true)
        }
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
