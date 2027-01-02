import { expect, test, type Page } from '@playwright/test'

async function trade(page: Page) {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await page.getByText('게임 시작').click()
  await page.getByText('진실', { exact: true }).click()
  await page.getByRole('button', { name: '진실 공유하기' }).click()
  await page.getByRole('button', { name: '소문 확인 완료' }).click()
  await page.getByRole('button', { name: '알겠어요' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('거래')
  await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
}

test('한빛드론 반복 주문과 체결 영수증, 매도 기준, 소문 전체 보기', async ({ page }) => {
  await trade(page)
  await expect(page.getByRole('heading', { name: '소문 요약', exact: true })).toBeVisible()
  await expect(page.locator('aside article p')).toHaveText([
    /온누리제약.*한빛드론·태산드론/,
    /하늘배송.*(태산드론 대신 한빛드론|한빛드론 대신 태산드론)/,
    /한빛드론.*하늘배송.*태산드론/,
  ])
  const size = page.getByLabel('주문 수량')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByRole('img', { name: '과열' })).toHaveCount(0)
  await expect(page.getByRole('img', { name: '저평가' })).toHaveCount(0)
  const tickers = page.getByLabel('주식 주문').locator('button[aria-pressed]')
  await expect(tickers.first()).toHaveAttribute('aria-pressed', 'true')
  await tickers.nth(1).click()
  await expect(tickers.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await tickers.first().click()
  await btn('25%').click()
  await expect(size).toHaveValue('46')
  await size.fill('10')
  let count = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/trades')) count++
  })
  const positions = () =>
    Promise.all([
      page.getByRole('timer').boundingBox(),
      page.getByLabel('주식 주문').boundingBox(),
      btn('수량 줄이기').boundingBox(),
      page.getByRole('button', { name: /거래 종료/ }).boundingBox(),
    ])
  const beforeOrder = await positions()
  await btn('10주 즉시 매수').dblclick()
  await expect(page.getByRole('status')).toContainText('매수 완료')
  expect(await positions()).toEqual(beforeOrder)
  await expect(page.getByText(/주문 가능 9,460,000원/)).toBeVisible()
  await page.getByRole('status').click()
  expect(count).toBe(1)
  await btn('매도 기준').click()
  await btn('50%').click()
  await expect(size).toHaveValue('5')
  await size.fill('3')
  await page.getByRole('button', { name: /소문 전체/ }).click()
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(size).toHaveValue('3')
  await btn('3주 즉시 매도').click()
  await expect(page.getByRole('status')).toContainText('매도 완료')
  expect(await positions()).toEqual(beforeOrder)
  await expect(page.getByText(/보유 7주.*주문 가능 9,622,000원/)).toBeVisible()
  await expect(page.getByText(/평가손익/)).toContainText('0원')
  await btn('100%').click()
  await expect(size).toHaveValue('7')
  await btn('7주 즉시 매도').click()
  await expect(page.getByText(/보유 0주.*주문 가능 10,000,000원/)).toBeVisible()
  await page.getByRole('button', { name: /체결 3건/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라운드 결과')
})
test('잘못된 수량과 잔액 부족을 차단하고 무주문 종료', async ({ page }) => {
  await trade(page)
  for (const value of ['-1', '1.5', '0', '186']) {
    await page.getByLabel('주문 수량').fill(value)
    await expect(page.getByRole('button', { name: /매수/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /매도 불가/ })).toBeDisabled()
  }
  await page.getByRole('button', { name: /주문 없이 거래 종료/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라운드 결과')
})
test('체결 응답이 유실되면 다시 주문하지 않고 잔고와 체결 수를 복구한다', async ({ page }) => {
  await trade(page)
  let attempts = 0
  await page.route('**/trades', async (route) => {
    attempts++
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: '10주 즉시 매수' }).click()
  await expect(page.getByRole('status')).toContainText('요청 결과')
  await expect(page.getByText(/보유 10주.*주문 가능 9,460,000원/)).toBeVisible()
  await expect(page.getByRole('button', { name: /체결 1건/ })).toBeEnabled()
  expect(attempts).toBe(1)
})

test('두 참가자 계좌 분리 및 먼저 완료한 사람의 주문 잠금', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await expect(page.getByText('게임 시작')).toBeVisible()
  const other = await browser.newPage()
  await other.goto('/')
  await other.getByText('참가하기').click()
  await other.getByLabel('닉네임').fill('여우')
  await other.getByLabel('방 코드').fill(page.url().split('/').pop()!)
  await other.locator('button[type=submit]').click()
  await expect(page.getByText('여우')).toBeVisible()
  await page.keyboard.press('Shift+d')
  await page.getByRole('combobox').selectOption('TRADE')
  for (const tab of [page, other]) await tab.getByRole('button', { name: '알겠어요' }).click()
  await page.getByRole('button', { name: '10주 즉시 매수' }).click()
  await page.getByRole('button', { name: /체결 1건/ }).click()
  await expect(page.getByText('3 / 4명 완료')).toBeVisible()
  await expect(page.getByLabel('주문 수량')).toBeDisabled()
  await expect(page.getByRole('button', { name: '10주 더 매수' })).toBeDisabled()
  await expect(other.getByText(/보유 0주.*주문 가능 10,000,000원/)).toBeVisible()
  await other.getByRole('button', { name: /주문 없이 거래 종료/ }).click()
  for (const tab of [page, other])
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText('라운드 결과')
  await other.close()
})

test('다음 라운드 거래 시작 시 목록에서 가장 앞선 보유 기업을 선택한다', async ({ page }) => {
  await trade(page)
  const tickers = page.getByLabel('주식 주문').locator('button[aria-pressed]')
  for (const index of [2, 1]) {
    await tickers.nth(index).click()
    await page.getByRole('button', { name: '10주 즉시 매수' }).click()
    await expect(page.getByRole('button', { name: '10주 더 매수' })).toBeEnabled()
  }
  await tickers.first().click()
  await expect(tickers.first()).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /체결 2건/ }).click()
  await page.getByRole('button', { name: '다음 라운드' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
  await page.getByText('진실', { exact: true }).click()
  await page.getByRole('button', { name: '진실 공유하기' }).click()
  await page.getByRole('button', { name: '소문 확인 완료' }).click()
  await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
  await expect(tickers.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '10주 즉시 매도' })).toBeEnabled()
})
