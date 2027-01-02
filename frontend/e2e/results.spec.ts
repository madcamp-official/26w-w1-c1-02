import { expect, test } from '@playwright/test'

test('6라운드 정산, 차트, 복기 캐시, 같은 방 재시작', async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let reviews = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/review') && req.resourceType() === 'fetch') reviews++
  })
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  const click = (name: string | RegExp) => page.getByRole('button', { name }).click()
  await click('게임 시작')
  const room = page.url()
  for (let r = 1; r <= 6; r++) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
    await page.getByText('거짓', { exact: true }).click()
    await click('거짓 공유하기')
    await click('소문 확인 완료')
    if (r === 1) {
      await click('알겠어요')
      await click('10주 즉시 매수')
    }
    await click(r === 1 ? /체결 1건/ : /주문 없이 거래 종료/)
    await expect(page.getByRole('article')).toHaveCount(4)
    await click(r === 6 ? '최종 순위 보기' : '다음 라운드')
  }
  await click('종목별 차트')
  await expect(page.getByRole('dialog')).toBeVisible()
  await click('닫기')
  for (let i = 0; i < 2; i++) {
    await click('이번 판 돌아보기')
    await expect(page).toHaveURL(room + '/review')
    await click('6R')
    await page.getByLabel('작성자', { exact: true }).selectOption({ label: '지민' })
    await expect(page.getByRole('article')).toHaveCount(1)
    await expect(page.getByText('공유한 소문')).toBeVisible()
    await click('최종 순위로 돌아가기')
  }
  expect(reviews).toBe(1)
  await click('대기실로 돌아가기')
  await click('게임 시작')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
  await expect(page).toHaveURL(room)
  await expect(page.getByText('10,000,000원')).toBeVisible()
})

test('내 총자산은 첫 공동 1위부터 순위에 따라 금·은·동·빨강으로 바뀐다', async ({ page }) => {
  let rank: number | undefined
  await page.route('**/api/rooms/*/state', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    if (rank && json.status === 'PLAYING') json.me.rank = rank
    await route.fulfill({ response, json })
  })
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await page.getByText('게임 시작').click()
  const amount = page.getByText('내 총자산', { exact: false }).locator('strong')
  await expect(amount).toHaveCSS('color', 'rgb(255, 218, 116)')
  for (const [i, color] of [
    'rgb(214, 223, 233)',
    'rgb(239, 165, 106)',
    'rgb(255, 133, 133)',
  ].entries()) {
    rank = i + 2
    await expect(amount).toHaveCSS('color', color)
  }
})

test('돌발 속보는 작성자 네 명과 별도로 결과와 복기에 표시된다', async ({ page }) => {
  const news = { companyId: 1, changeRate: -80, text: '주력 생산 공장에 대형 화재, 가동 전면 중단' }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/rooms/*/state', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    if (json.result) json.result.breakingNews = news
    await route.fulfill({ response, json })
  })
  await page.route('**/api/rooms/*/review', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    json.rounds[0].breakingNews = news
    await route.fulfill({ response, json })
  })
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  const preview = page.locator('select[aria-label="모의 화면"]')
  await expect(preview).toBeAttached()
  await page.keyboard.press('Shift+d')
  await preview.selectOption('RESULT')
  const banner = page.getByRole('status').filter({ hasText: '돌발 속보' })
  await expect(banner).toContainText(news.text)
  await expect(banner).toContainText('한빛드론 -80%')
  await expect(page.getByRole('article')).toHaveCount(4)
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(banner).toBeInViewport()
    expect(await banner.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await preview.selectOption('FINISHED')
  await page.getByRole('button', { name: '이번 판 돌아보기' }).click()
  await expect(banner).toContainText(news.text)
  await page.getByRole('button', { name: '2R' }).click()
  await expect(banner).toHaveCount(0)
})
