import { expect, test } from '@playwright/test'

test('로비에서 5장 가이드를 읽고 입력한 닉네임으로 대기실에 입장한다', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const open = page.getByRole('button', { name: '게임 가이드' })
  const dialog = page.getByRole('dialog', { name: '게임 가이드' })
  const click = (name: string) => dialog.getByRole('button', { name, exact: true }).click()
  await page.getByLabel('닉네임').fill('지민')
  await open.click()
  await click('다음')
  await click('이전')
  for (const [index, title] of ['게임 목표', '정보 공유', '소문 확인', '거래', '결과'].entries()) {
    await expect(dialog.getByText(title, { exact: true })).toBeVisible()
    await expect(dialog.locator('img')).toHaveJSProperty('naturalWidth', 452)
    await expect(dialog).toHaveJSProperty('clientHeight', 580)
    await dialog.screenshot({ path: testInfo.outputPath('guide-' + index + '.png') })
    await click(index === 4 ? '확인' : '다음')
  }
  await expect(dialog).not.toBeVisible()
  await expect(page.getByLabel('닉네임')).toHaveValue('지민')
  await page.locator('button[type=submit]').click()
  await expect(page.getByRole('heading', { name: '대기실' })).toBeVisible()
  await open.click()
  await page.keyboard.press('ArrowRight')
  await expect(dialog.getByText('정보 공유', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await open.click()
  await expect(dialog.getByText('게임 목표', { exact: true })).toBeVisible()
  await page.mouse.click(10, 10)
  await expect(dialog).not.toBeVisible()
  await open.click()
  await click('닫기')
  await page.getByRole('button', { name: '게임 시작' }).click()
  await expect(open).toHaveCount(0)
})

test('다른 참가자가 가이드를 보고 있을 때 방장이 시작하면 가이드가 닫힌다', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  const start = page.getByRole('button', { name: '게임 시작' })
  await expect(start).toBeVisible()
  const guest = await browser.newPage()
  try {
    await guest.goto('/')
    await guest.getByText('참가하기').click()
    await guest.getByLabel('닉네임').fill('여우')
    await guest.getByLabel('방 코드').fill(page.url().split('/').pop()!)
    await guest.locator('button[type=submit]').click()
    await expect(guest.getByRole('heading', { name: '대기실' })).toBeVisible()
    await guest.getByRole('button', { name: '게임 가이드' }).click()
    await expect(guest.getByRole('dialog')).toBeVisible()
    await start.click()
    await expect(guest.getByRole('heading', { name: '정보 공유' })).toBeVisible()
    await expect(guest.getByRole('dialog')).toHaveCount(0)
  } finally {
    await guest.close()
  }
})
