import { test, expect, type Page } from '@playwright/test'

async function create(page: Page, fast = false) {
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  if (fast)
    await page.route('**/api/rooms', (route) =>
      route.continue({
        postData: JSON.stringify({ ...route.request().postDataJSON(), roundSeconds: 30 }),
      }),
    )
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
  const played = page.locator('label[data-selected="true"]')
  await expect(played).toHaveCSS('scale', '0.58')
  const pos = (await played.boundingBox())!
  expect(pos.x + pos.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 0)
  await expect(page.locator('label[data-selected="false"]')).toHaveCSS('opacity', '0')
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
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText('00:06', { timeout: 7000 })
  await expect(timer).toHaveCSS('color', 'rgb(181, 255, 218)')
  await expect(timer).toHaveText('00:05')
  await expect(timer).toHaveCSS('color', 'rgb(255, 133, 133)')
  await expect(timer).toHaveText('00:03')
  await expect(timer).toHaveCSS('color', 'rgb(255, 133, 133)')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('거래', { timeout: 13000 })
  await expect(timer).toHaveCSS('color', 'rgb(181, 255, 218)')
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

test('정보 공유 안내 뒤 공통 뒷면에서 진실과 거짓 앞면으로 뒤집힌다', async ({ page }, info) => {
  await create(page)
  await page.getByRole('button', { name: '게임 시작' }).click()
  const paper = page.locator('[data-phase-intro="SHARE"]')
  await expect(paper).toContainText('온누리제약, 신약 ‘폴라’ 개발 착수!')
  await expect(paper).toContainText('ROUND 01')
  const sheet = paper.locator('div')
  const transforms = await sheet.evaluate((el) => {
    const effect = el.getAnimations()[0].effect as KeyframeEffect
    return effect.getKeyframes().map((frame) => frame.transform)
  })
  expect(transforms[0]).toContain('rotate(-720deg)')
  await page.screenshot({ path: info.outputPath('spinning.png') })
  await expect(sheet).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  await page.screenshot({ path: info.outputPath('round-one.png') })
  const choices = page.getByRole('group', { name: '공유할 정보' })
  await expect(choices).toBeVisible()
  const backs = choices.locator('label > span > span[aria-hidden=true]')
  await expect(backs).toHaveCount(2)
  for (const back of await backs.all())
    await expect(back).toHaveCSS('background-image', /card-back/)
  await page.locator('[data-phase-intro]').waitFor({ state: 'detached' })
  await expect(choices.getByRole('radio')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('backs.png') })
  await expect(choices.getByRole('radio')).toHaveCount(2)
  await choices.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
  )
  await page.screenshot({ path: info.outputPath('faces.png') })
  await page.getByText('진실', { exact: true }).click()
  await expect(page.getByRole('radio', { name: '진실' })).toBeChecked()
  const card = choices.locator('label[data-selected="true"]')
  const before = (await card.boundingBox())!
  await page.getByRole('button', { name: '진실 공유하기' }).click()
  await expect
    .poll(
      async () => {
        const rect = await card.boundingBox()
        return rect && rect.y + rect.height / 2 < before.y + before.height / 2 - 50
      },
      { intervals: [25] },
    )
    .toBe(true)
  await page.screenshot({ path: info.outputPath('throw.png') })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('소문 확인')
  expect(await page.locator('[data-phase-intro]').count()).toBe(0)
  await expect(page.getByRole('list', { name: '공유된 소문' })).toBeVisible()
})

for (const roundTitle of [undefined, '새로운 공급 계약']) {
  test('신문 제목 표시 · ' + (roundTitle ?? '3라운드 기본 제목'), async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await create(page)
    await page.route('**/api/rooms/*/state', async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      if (json.phase === 'SHARE') Object.assign(json, { round: 3, roundTitle })
      await route.fulfill({ response, json })
    })
    await page.getByRole('button', { name: '게임 시작' }).click()
    const paper = page.locator('[data-phase-intro="SHARE"]')
    await expect(paper).toContainText('ROUND 03')
    const headline = paper.locator('strong')
    await expect(headline).toHaveText(roundTitle ?? '드론 안전 심사 시작… 폴라 운임 협상도 본격화')
    expect(
      await headline.evaluate(
        (el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth,
      ),
    ).toBe(true)
    await page.screenshot({ path: info.outputPath('headline.png') })
  })
}

test('모바일과 PC에서 소문을 확인하고 단어를 조합해 주고받는다', async ({
  page,
  browser,
}, info) => {
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await start(page, guest)
  for (const tab of [page, guest]) {
    await tab.getByText('진실', { exact: true }).click()
    await tab.getByRole('button', { name: '진실 공유하기' }).click()
  }
  const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
  await expect(guest.getByRole('listitem')).toHaveCount(4)
  await click(guest, '단어 채팅')
  for (const w of ['지민', '한빛드론', '떡락', '떡락 삭제', '떡상']) await click(guest, w)
  await click(guest, '보내기')
  await expect(page.getByRole('log')).toContainText('지민 한빛드론 떡상')
  await click(page, '여우')
  await click(page, '비우기')
  await expect(page.getByRole('button', { name: '보내기' })).toBeDisabled()
  await click(page, '나이스')
  await click(page, 'ㅋㅋㅋ')
  await click(page, '보내기')
  await expect(guest.getByRole('log')).toContainText('나이스 ㅋㅋㅋ')
  await page.screenshot({ path: info.outputPath('chat-pc.png') })
  await guest.screenshot({ path: info.outputPath('chat-mobile.png') })
  await guest.context().setOffline(true)
  await expect(guest.getByRole('alert')).toContainText('연결')
  await click(page, '좋아')
  await click(page, '보내기')
  await guest.context().setOffline(false)
  await expect(guest.getByRole('log')).toContainText('좋아')
  await expect(guest.getByRole('log')).toContainText('지민 한빛드론 떡상')
  await click(page, '소문 확인 완료')
  await expect(page.getByRole('button', { name: '좋아' })).toBeDisabled()
  await guest.close()
})
