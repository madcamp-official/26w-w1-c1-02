import { test, expect, type Page } from '@playwright/test'

async function create(page: Page) {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await expect(page.getByRole('heading')).toHaveText('대기실')
  return page.url().split('/').pop()!
}
async function join(page: Page, code: string, name: string) {
  await page.goto('/')
  await page.getByText('참가하기').click()
  await page.getByLabel('닉네임').fill(name)
  await page.getByLabel('방 코드').fill(code.toLowerCase())
  await page.locator('button[type=submit]').click()
}
test('독립된 두 브라우저에서 방장 승계와 봇 충원, 시작 후 참가 제한', async ({ browser, page }) => {
  const code = await create(page)
  await page.context().grantPermissions(['clipboard-write'])
  await page.getByText('코드 복사').click()
  const copied = page.getByRole('button', { name: '복사 완료' })
  await expect(copied).toBeVisible()
  await expect(copied).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(copied).toHaveCSS('color', 'rgb(6, 63, 51)')
  const guest = await browser.newPage()
  await join(guest, code, '여우')
  await expect(guest.getByText(/2분 × 6라운드/)).toBeVisible()
  await expect(guest.getByRole('button', { name: '게임 시작' })).toHaveCount(0)
  await expect(page.getByText('여우')).toBeVisible()
  await page.goBack()
  await page.getByText('취소').click()
  await expect(page.getByText('여우')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('banner').getByRole('button', { name: '나가기' }).click()
  await page.getByRole('dialog').getByText('나가기').click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await guest.getByRole('button', { name: '게임 시작' }).click({ timeout: 5000 })
  await expect(guest.getByRole('heading')).toHaveText('정보 공유')
  const state = await guest.waitForResponse((r) => r.url().endsWith('/state'))
  const snapshot = await state.json()
  expect(snapshot.players.filter((p: { isBot: boolean }) => p.isBot)).toHaveLength(3)
  expect(snapshot.players[0]).not.toHaveProperty('token')
  await join(page, code, '고래')
  await expect(page.getByRole('alert')).toContainText('이미 게임')
  await expect(page.getByLabel('닉네임')).toHaveValue('고래')
  await guest.close()
})
test('마지막 좌석 경합과 방장 전용 시작', async ({ page, request }) => {
  const code = await create(page)
  const path = '/api/rooms/' + code
  const add = (nickname: string) => request.post(path + '/players', { data: { nickname } })
  const guest = await (await add('여우')).json()
  const start = await request.post(path + '/start', {
    headers: { Authorization: 'Bearer ' + guest.token },
  })
  expect(start.status()).toBe(403)
  await add('고래')
  const responses = await Promise.all([add('불개미'), add('판다')])
  expect(responses.map((r) => r.status()).sort()).toEqual([201, 409])
  await expect(page.getByText(/4 \/ 4/)).toBeVisible()
  await expect(page.getByText('＋ 빈자리')).toHaveCount(0)
})
test('입력 오류와 존재하지 않는 방에서 입력 유지', async ({ page }) => {
  await page.goto('/')
  const submit = page.locator('button[type=submit]')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('닉네임')
  await page.getByLabel('닉네임').fill('지민')
  await page.getByText('참가하기').click()
  await page.getByLabel('방 코드').fill('xyz')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('6자리')
  await page.getByLabel('방 코드').fill('xyz123')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('찾을 수 없어요')
  await expect(page.getByLabel('방 코드')).toHaveValue('XYZ123')
})

test('복기 중 방장이 다시 시작하면 새 판으로 합류한다', async ({ page, browser }) => {
  const code = await create(page)
  const guest = await browser.newPage()
  await join(guest, code, '지수')
  await expect(guest.getByRole('heading')).toHaveText('대기실')
  await page.keyboard.press('Shift+d')
  await page.getByRole('combobox').selectOption('FINISHED')
  await guest.getByRole('button', { name: '이번 판 돌아보기' }).click()
  await expect(guest.getByLabel('작성자', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '대기실로 돌아가기' }).click()
  await page.getByText('게임 시작').click()
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
  await expect(guest).toHaveURL('/rooms/' + code)
  await guest.close()
})

test('빠른 참가는 코드로 만든 비밀방을 건너뛰고 같은 공개방에 들어간다', async ({
  page,
  browser,
}) => {
  const privateCode = await create(page)
  await expect(page.getByText(/^비밀방/)).toBeVisible()
  const first = await browser.newPage()
  const second = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    for (const [tab, name] of [
      [first, '수달'],
      [second, '토끼'],
    ] as const) {
      await tab.goto('/')
      await expect(tab.getByText('라운드 시간')).toHaveCount(0)
      const quick = tab.getByRole('button', { name: '빠른 참가' })
      await quick.click()
      await expect(tab.getByRole('alert')).toContainText('닉네임')
      await tab.getByLabel('닉네임').fill(name)
      await quick.click()
      await expect(tab.getByText(/^공개방/)).toBeVisible()
    }
    expect(first.url()).not.toContain(privateCode)
    expect(second.url()).toBe(first.url())
    await expect(first.getByText('토끼')).toBeVisible()
    await expect(second.getByRole('button', { name: '게임 시작' })).toHaveCount(0)
    await expect(page.getByText(/1 \/ 4/)).toBeVisible()
    await first.getByRole('button', { name: '게임 시작' }).click()
    await expect(second.getByRole('heading', { name: '정보 공유' })).toBeVisible()
  } finally {
    await first.close()
    await second.close()
  }
})
