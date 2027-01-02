import { expect, test } from '@playwright/test'

test('메인 미리보기에서 거래, 체결, 정보 공유와 소문 확인을 순서대로 보여준다', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const preview = page.getByRole('img', { name: /게임 미리보기/ })
  await expect(preview).toBeVisible()
  for (const [name, time, text] of [
    ['trade', 0, '10주 즉시 매수'],
    ['fill', 1700, '10주 즉시 매도'],
    ['back', 2900, '공유하기'],
    ['share', 4300, '진실 공유하기 →'],
    ['chat', 6900, '소문 단톡방'],
  ] as const) {
    await preview.evaluate((el, t) => {
      for (const animation of el.getAnimations({ subtree: true })) {
        animation.pause()
        animation.currentTime = t
      }
    }, time)
    const label = preview.getByText(text, { exact: name !== 'chat' })
    expect(await label.evaluate((el) => el.checkVisibility({ checkOpacity: true }))).toBe(true)
    await preview.screenshot({ path: info.outputPath(name + '.png') })
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(preview.getByText('10주 즉시 매수')).toHaveCSS('opacity', '1')
  await expect(preview.getByText('10주 더 매수')).toHaveCSS('opacity', '0')
})
