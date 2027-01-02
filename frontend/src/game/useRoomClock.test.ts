// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useRoomClock } from './useRoomClock'

afterEach(() => vi.useRealTimers())

test('초 사이에는 다시 그리지 않고, 응답이 늦어져도 0초에서 멈춘다', () => {
  vi.useFakeTimers()
  const updated = Date.now()
  const clock = vi.fn(() => useRoomClock(2, updated))
  const { result, unmount } = renderHook(clock)
  act(() => vi.advanceTimersByTime(999))
  expect(clock).toHaveBeenCalledTimes(1)
  act(() => vi.advanceTimersByTime(1))
  expect(result.current).toBe(1)
  act(() => vi.advanceTimersByTime(1000))
  expect(result.current).toBe(0)
  expect(vi.getTimerCount()).toBe(0)
  unmount()
})

test('새 서버 응답에 맞춰 이전 타이머를 교체하고 화면을 떠나면 해제한다', () => {
  vi.useFakeTimers()
  const { result, rerender, unmount } = renderHook(
    ({ seconds, updated }) => useRoomClock(seconds, updated),
    { initialProps: { seconds: 5, updated: Date.now() } },
  )
  act(() => vi.advanceTimersByTime(800))
  rerender({ seconds: 40, updated: Date.now() })
  act(() => vi.advanceTimersByTime(200))
  expect(result.current).toBe(40)
  act(() => vi.advanceTimersByTime(800))
  expect(result.current).toBe(39)
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})
