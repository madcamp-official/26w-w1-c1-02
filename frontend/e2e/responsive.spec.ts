import { expect, test, type Page } from '@playwright/test'

async function fits(page: Page) {
  const width = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
}

async function centered(page: Page) {
  const top = (await page.locator('header').boundingBox())!
  const main = (await page.locator('main').boundingBox())!
  const above = main.y - top.y - top.height
  const below = page.viewportSize()!.height - main.y - main.height
  expect(top.y).toBe(24)
  expect(Math.abs(above - below)).toBeLessThan(2)
}

test('큰 화면에서 헤더를 위에 두고 로비와 대기실을 남은 공간 가운데에 둔다', async ({ page }) => {
  await page.goto('/')
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height })
    await fits(page)
    await centered(page)
  }
  await page.getByLabel('닉네임').fill('테스트')
  await page.locator('button[type=submit]').click()
  await page.getByText('대기실', { exact: true }).waitFor()
  await centered(page)
})

test('모바일에서 카드 공유, 거래, 소문 다시 보기와 결과 탭을 이용한다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  const click = (name: string | RegExp) => page.getByRole('button', { name }).click()
  await page.goto('/')
  await page.getByLabel('닉네임').fill('우리동네최고의투자왕')
  await page.locator('button[type=submit]').click()
  await click('게임 시작')
  await page.getByText('진실', { exact: true }).click()
  await fits(page)
  await click('진실 공유하기')
  await click('소문 확인 완료')
  await click('알겠어요')
  await click('10주 즉시 매수')
  await expect(page.getByRole('status')).toContainText('매수 완료')
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [844, 390],
    [960, 720],
    [1366, 768],
    [1920, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await fits(page)
    const market = await page.getByLabel('주식 주문').boundingBox()
    const end = await page.getByRole('button', { name: /거래 종료/ }).boundingBox()
    expect(market!.y + market!.height).toBeLessThanOrEqual(end!.y)
    if (width >= 960) await expect(page.getByText('소문 요약', { exact: true })).toBeVisible()
  }
  await click('소문 다시 보기')
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(4)
  await click('거래로 돌아가기')
  await click('10주 즉시 매도')
  await page.setViewportSize({ width: 375, height: 667 })
  await click(/체결 2건/)
  await expect(page.getByRole('button', { name: '실제 사건' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await click('손익과 시세')
  await expect(page.getByText('참가자별 손익')).toBeVisible()
  await click('실제 사건')
  await expect(page.getByRole('article')).toHaveCount(4)
  await expect(page.getByText('이번 라운드 내 손익')).toBeInViewport()
  await fits(page)
})
