import { test, expect, type Page } from '@playwright/test'

async function create(page: Page, fast = false) {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  if (fast) await page.getByText('빠르게 30초').click()
  await page.locator('button[type=submit]').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('대기실')
  return page.url().split('/').pop()!
}
async function start(host: Page, other: Page) {
  const code = await create(host)
  await other.goto('/')
  await other.getByText('참가하기').click()
  await other.getByLabel('닉네임').fill('여우')
  await other.getByLabel('방 코드').fill(code)
  await other.locator('button[type=submit]').click()
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('대기실')
  await host.getByRole('button', { name: '게임 시작' }).click()
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('정보 공유')
}
test('두 참가자의 단서 비공개와 거짓 공유, 확인 완료 후 동시 거래 진입', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage()
  await start(page, guest)
  const state = await (await page.waitForResponse((r) => r.url().endsWith('/state'))).json()
  expect(state.rumors).toEqual([])
  expect(JSON.stringify(state)).not.toContain('정비 예산')
  await expect(guest.getByText('운송 물량 감소')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '공유하기' })).toBeDisabled()
  const lie = page.getByRole('radio', { name: '거짓' })
  await lie.focus()
  await page.keyboard.press('Space')
  const posted = page.waitForRequest((r) => r.url().endsWith('/rumor'))
  await page.getByRole('button', { name: '거짓 공유하기' }).click()
  expect((await posted).postDataJSON()).toEqual({ isTrue: false })
  await expect(lie).toBeDisabled()
  await expect(lie).toBeChecked()
  await expect(page.getByRole('status')).toContainText('3 / 4명 완료')
  await expect(guest.getByRole('list')).toHaveCount(0)
  await guest.getByText('진실', { exact: true }).click()
  await guest.getByRole('button', { name: '진실 공유하기' }).click()
  for (const tab of [page, guest]) {
    await expect(tab.getByRole('listitem')).toHaveCount(4)
    await expect(tab.getByRole('list')).toContainText('병원 2곳만')
    await expect(tab.getByRole('list')).not.toContainText('**')
    await expect(tab.getByRole('list')).not.toContainText('거짓')
  }
  await page.getByRole('button', { name: '소문 확인 완료' }).click()
  await expect(page.getByText('확인 완료', { exact: true })).toBeVisible()
  await guest.getByRole('button', { name: '소문 확인 완료' }).click()
  for (const tab of [page, guest])
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText('거래')
  await guest.close()
})
test('빠른 모드에서 미제출 시 진실 자동 공유 후 시간 만료로 거래 진입', async ({ page }) => {
  await create(page, true)
  let posts = 0
  page.on('request', (r) => {
    if (r.url().endsWith('/rumor')) posts++
  })
  await page.getByText('게임 시작').click()
  await page.getByText('거짓', { exact: true }).click()
  await expect(page.getByRole('list')).toContainText('병원 8곳이', { timeout: 8000 })
  expect(posts).toBe(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('거래', { timeout: 13000 })
})
test('연결 끊김 안내 및 같은 탭에서 최신 단계 복구', async ({ page, browser }) => {
  const guest = await browser.newPage()
  await start(page, guest)
  await guest.context().setOffline(true)
  await expect(guest.getByRole('alert')).toContainText('연결')
  await expect(guest.getByRole('radio', { name: '거짓' })).toBeDisabled()
  await page.getByText('진실', { exact: true }).click()
  await page.getByRole('button', { name: '진실 공유하기' }).click()
  await expect(page.getByText(/여우 님의 연결/)).toBeVisible({ timeout: 13000 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('소문 확인')
  await guest.context().setOffline(false)
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText('소문 확인')
  await expect(guest.getByRole('list')).toContainText('임상 취소가 2곳')
  await expect(page.getByText(/여우 님의 연결/)).toHaveCount(0)
  await guest.close()
})
