import assert from 'node:assert/strict'
import test from 'node:test'
import { COMPANIES, makeStory } from './story.ts'

test('round 1 matches the example in the API document', () => {
  const [round] = makeStory(() => 0)
  assert.equal(round.title, '온누리제약, 신약 ‘폴라’ 개발 착수!')
  assert.equal(round.explanation, '참여 8곳 + 취소 2곳 = 10곳')
  assert.equal(
    round.events[2].true.text,
    '병원 **8곳**이 온누리제약의 폴라 신약 시험에 참여해 하늘배송의 운송 물량이 **늘었다.**',
  )
  assert.deepEqual(round.events[2].rates, [0, 0, 18, 12])
  const change = round.events.reduce((sum, event) => sum + event.rates[2], 0)
  assert.equal(Math.round((76000 * (100 + change)) / 100), 94240)
})

test('every possible story has complete cards and positive prices', () => {
  // 참·거짓을 12번 뽑으므로 가능한 이야기는 2의 12제곱, 4096가지다.
  for (let bits = 0; bits < 4096; bits++) {
    let draw = 0
    const story = makeStory(() => ((bits >> draw++) & 1 ? 0 : 0.999))
    assert.equal(draw, 12)
    assert.equal(story.length, 6)
    for (const round of story) {
      assert.ok(round.explanation)
      assert.equal(round.events.length, 4)
      for (const event of round.events) {
        assert.notEqual(event.true.text, event.false.text)
        for (const card of [event.true, event.false]) {
          for (const name of COMPANIES) {
            assert.equal(card.summary.includes(name), card.text.includes(name), card.summary)
          }
        }
        for (const text of [...Object.values(event.true), ...Object.values(event.false)]) {
          assert.ok(text && !/[{}]/.test(text), text)
          assert.equal(text.split('**').length % 2, 1, text)
        }
      }
      for (const i of COMPANIES.keys()) {
        assert.ok(round.events.reduce((sum, event) => sum + event.rates[i], 0) > -100)
      }
    }
  }
})
