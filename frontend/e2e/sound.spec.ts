import { expect, test } from '@playwright/test'

test('효과음 순서를 확인하고 최종 순위에서만 환호가 들린다', async ({ page }) => {
  // Observe actual decoded buffers without substituting the browser audio engine.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    const ids = new Map<AudioBuffer, number>()
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer) {
        const root = document.documentElement
        root.dataset.musicStarts = String(Number(root.dataset.musicStarts ?? 0) + 1)
        root.dataset.musicDuration = String(this.buffer.duration)
        this.addEventListener('ended', () => {
          root.dataset.musicEnded = 'true'
        })
      } else if (this.buffer) {
        if (!ids.has(this.buffer)) ids.set(this.buffer, ids.size + 1)
        document.documentElement.dataset.sounds =
          (document.documentElement.dataset.sounds ?? '') + ids.get(this.buffer)
        document.documentElement.dataset.lastRate = String(this.playbackRate.value)
      }
      return start.apply(this, args)
    }
  })
  const effects = new Set<string>()
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/sounds/')) effects.add(path)
  })
  const heard = () => page.locator('html').getAttribute('data-sounds')
  const click = (name: string | RegExp) => page.getByRole('button', { name }).click()
  await page.goto('/')
  await page.getByLabel('닉네임').click()
  await expect(page.locator('html')).toHaveAttribute('data-music-starts', '1')
  await page.getByLabel('닉네임').fill('지민')
  expect(effects.size).toBe(0)
  await page.locator('button[type=submit]').click()
  await expect.poll(() => effects.has('/sounds/shutter.mp3')).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('data-music-starts', '1')
  await click('게임 시작')
  await expect(page.locator('html')).toHaveAttribute('data-music-starts', '1')
  expect(Number(await page.locator('html').getAttribute('data-music-duration'))).toBeCloseTo(
    99.25,
    1,
  )
  await expect.poll(heard).toBe('12') // newspaper, flip
  const truth = page.locator('label').filter({ has: page.getByRole('radio', { name: '진실' }) })
  await truth.click()
  await expect.poll(heard).toBe('123')
  await truth.click()
  expect(await heard()).toBe('123')
  await page.getByText('거짓', { exact: true }).click()
  await truth.click()
  await expect.poll(heard).toBe('12333')
  await click('진실 공유하기')
  await expect.poll(heard).toBe('1233345555') // play, four messages
  await click('소문 확인 완료')
  await expect.poll(heard).toBe('12333455556') // opening bell
  await click('알겠어요')
  await click('10주 즉시 매수')
  await expect.poll(heard).toBe('123334555567')
  await expect(page.locator('html')).toHaveAttribute('data-last-rate', '1')
  await click('10주 즉시 매도')
  await expect.poll(heard).toBe('1233345555677') // same cash register for both fills
  await expect(page.locator('html')).toHaveAttribute('data-last-rate', '1')
  await expect(page.getByRole('button', { name: /효과음/ })).toHaveCount(0)
  await click(/체결 2건/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('라운드 결과')
  const announcement = page.locator('[data-phase-intro]')
  await expect(announcement).toHaveCount(0)
  const roundSounds = await heard()
  await expect(page.locator('html')).not.toHaveAttribute('data-music-ended')
  await page.keyboard.press('Shift+d')
  await page.getByRole('combobox').selectOption('FINISHED')
  await expect
    .poll(heard)
    .toBe(roundSounds === '1233345555677' ? '12333455556778' : '123334555567789')
  await expect(page.locator('html')).not.toHaveAttribute('data-music-ended')
  await expect(page.locator('html')).toHaveAttribute('data-music-starts', '1')
})

test('첫 매수가 음원 로딩보다 빨라도 체결음이 출력된다', async ({ page }) => {
  // Measure the actual signal after gain, on the path to the speakers.
  await page.addInitScript(() => {
    const connect = GainNode.prototype.connect
    GainNode.prototype.connect = function (this: GainNode, destination: AudioNode) {
      if (destination === this.context.destination && document.body.dataset.measure) {
        const analyser = this.context.createAnalyser()
        const samples = new Float32Array(analyser.fftSize)
        Reflect.apply(connect, this, [analyser])
        analyser.connect(destination)
        const sample = () => {
          analyser.getFloatTimeDomainData(samples)
          if (samples.some((v) => Math.abs(v) > 0.03)) document.body.dataset.audible = 'true'
          else requestAnimationFrame(sample)
        }
        sample()
        return destination
      }
      return Reflect.apply(connect, this, [destination])
    } as typeof connect
  })
  let release!: () => void
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/sounds/cash.wav', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/')
  await page.getByLabel('닉네임').fill('지민')
  await page.locator('button[type=submit]').click()
  await expect(page.getByLabel('모의 화면')).toBeAttached()
  await page.keyboard.press('Shift+d')
  await page.getByLabel('모의 화면').selectOption('TRADE')
  await page.getByRole('button', { name: '알겠어요' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('거래')

  await expect(page.locator('[data-phase-intro]')).toHaveCount(0)
  await page.evaluate(() => {
    document.body.dataset.measure = 'true'
  })
  await page.getByRole('button', { name: '10주 즉시 매수' }).click()
  await expect(page.getByRole('button', { name: /체결 1건/ })).toBeEnabled()
  release()
  await expect(page.locator('body')).toHaveAttribute('data-audible', 'true', { timeout: 1500 })
})

for (const fast of [false, true]) {
  test(`신문 정지와 첫 셔터음 동기화 · ${fast ? '빠른' : '기본'} 모드`, async ({ page }) => {
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        const spin = document.querySelector('[data-phase-intro="SHARE"] > div')?.getAnimations()[0]
        if (spin && this.buffer && !this.loop) {
          const startMs =
            Number(spin.currentTime) +
            1000 * ((args[0] ?? 0) - this.context.currentTime - (args[1] ?? 0))
          const stopMs = Number(spin.effect?.getTiming().duration)
          document.body.dataset.clickError = String(Math.abs(startMs + 360 - stopMs))
          document.body.dataset.shutterEnd = String(startMs + this.buffer.duration * 1000)
        }
        return start.apply(this, args)
      }
    })
    await page.goto('/')
    await page.getByLabel('닉네임').fill('지민')
    if (fast)
      await page.route('**/api/rooms', (route) =>
        route.continue({
          postData: JSON.stringify({ ...route.request().postDataJSON(), roundSeconds: 30 }),
        }),
      )
    await page.locator('button[type=submit]').click()
    await page.getByRole('button', { name: '게임 시작' }).click()
    await expect
      .poll(() => page.evaluate(() => Number(document.body.dataset.clickError)))
      .toBeLessThan(40)
    const end = await page.evaluate(() => Number(document.body.dataset.shutterEnd))
    const paper = page.locator('[data-phase-intro="SHARE"]')
    const timing = await paper.evaluate((el) => {
      const effect = el.getAnimations()[0].effect as KeyframeEffect
      const duration = Number(effect.getTiming().duration)
      const hold = effect
        .getKeyframes()
        .filter((frame) => Number(frame.opacity) === 1)
        .at(-1)!
      return { duration, fadeAt: duration * hold.computedOffset }
    })
    expect(timing.duration).toBe(fast ? 1150 : 1800)
    expect(end).toBeLessThan(timing.fadeAt)
  })
}

test('배경음악이 마지막 마디에서 첫 박자로 이어지고 중단 후에도 복구된다', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start
    let starts = 0
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop || !this.buffer) return start.apply(this, args)
      const root = document.documentElement
      root.dataset.loops = String(++starts)
      if (starts !== 1) return start.apply(this, args)

      // Seek near the seam and measure browser-rendered audio after the wrap.
      const analyser = this.context.createAnalyser()
      this.connect(analyser)
      const samples = new Float32Array(analyser.fftSize)
      const began = this.context.currentTime
      start.call(this, 0, this.loopEnd - 0.5)
      const sample = () => {
        const elapsed = this.context.currentTime - began
        if (elapsed > 1.15) {
          analyser.getFloatTimeDomainData(samples)
          if (samples.some((v) => Math.abs(v) > 0.1)) {
            root.dataset.wrapped = 'true'
            this.stop()
            return
          }
        }
        if (elapsed < 1.5) requestAnimationFrame(sample)
      }
      sample()
    }
  })
  await page.goto('/')
  await page.getByLabel('닉네임').click()
  await expect(page.locator('html')).toHaveAttribute('data-wrapped', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-loops', '2')
})
