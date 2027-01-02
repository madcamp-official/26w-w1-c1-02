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
  const titles = [
    '1,000만 원으로 시작해요',
    '진실과 거짓 중 하나를 공유해요',
    '주식을 거래해서 수익을 올려요',
    '매수가 몰리면 더 오를 수 있어요',
    '가장 많은 수익을 올린 사람이 승리해요',
  ]
  const heading = dialog.getByRole('heading')
  for (const [index, title] of titles.entries()) {
    await expect(heading).toHaveText(title)
    await expect(dialog.locator('img')).toHaveJSProperty(
      'naturalWidth',
      [300, 452, 452, 300, 452][index],
    )
    await expect(dialog.getByText('🔥 매수 집중 · 과대평가')).toHaveCount(index === 3 ? 1 : 0)
    await expect(dialog.getByText('🧊 매도 집중 · 과소평가')).toHaveCount(index === 3 ? 1 : 0)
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
  await expect(heading).toHaveText(titles[1])
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await open.click()
  await expect(heading).toHaveText(titles[0])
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
