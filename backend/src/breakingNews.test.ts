import assert from 'node:assert/strict'
import test from 'node:test'
import { drawBreakingNews } from './breakingNews.ts'

test('each remaining round has an equal chance and the last round guarantees a shock', () => {
  for (let remaining = 6; remaining > 1; remaining--) {
    const threshold = 1 / remaining
    assert.equal(
      drawBreakingNews([{ id: 1 }], remaining, () => threshold),
      null,
    )
    assert.ok(drawBreakingNews([{ id: 1 }], remaining, () => threshold - 0.00001))
  }
  assert.ok(drawBreakingNews([{ id: 1 }], 1, () => 0.99999))
})

test('a shock selects one company independently of the headline', () => {
  const companies = [1, 2, 3, 4].map((id) => ({ id }))
  for (const { id } of companies) {
    for (const [i, rate] of [-80, -70, -60, 80, 70, 60].entries()) {
      const values = [0.07999, (id - 0.5) / 4, (i + 0.5) / 6]
      const news = drawBreakingNews(companies, 6, () => values.shift()!)
      assert.equal(news?.companyId, id)
      assert.equal(news?.changeRate, rate)
      assert.ok(news.text)
    }
  }
})
