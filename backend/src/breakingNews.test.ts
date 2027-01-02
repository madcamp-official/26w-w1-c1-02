import assert from 'node:assert/strict'
import test from 'node:test'
import { drawBreakingNews } from './breakingNews.ts'

test('a shock has an 8% threshold and selects one company independently of the headline', () => {
  const companies = [1, 2, 3, 4].map((id) => ({ id }))
  assert.equal(
    drawBreakingNews(companies, () => 0.08),
    null,
  )
  for (const { id } of companies) {
    for (const [i, rate] of [-80, -70, -60, 80, 70, 60].entries()) {
      const values = [0.07999, (id - 0.5) / 4, (i + 0.5) / 6]
      const news = drawBreakingNews(companies, () => values.shift()!)
      assert.equal(news?.companyId, id)
      assert.equal(news?.changeRate, rate)
      assert.ok(news.text)
    }
  }
})
