import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

// jsdom에는 없는 브라우저 API를 테스트용으로 채웁니다.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
globalThis.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver
globalThis.IntersectionObserver ??=
  NoopObserver as unknown as typeof IntersectionObserver

// jsdom의 performance에는 Performance Timeline 조회가 없어(브라우저에는 있음) 빈 목록을 돌려주게 채웁니다. 테스트는 vi.spyOn으로 바꿔 씁니다.
if (typeof performance.getEntriesByType !== 'function')
  performance.getEntriesByType = () => []

// jsdom은 canvas를 그리지 못하므로 콘솔 경고 없이 null을 돌려줍니다.
HTMLCanvasElement.prototype.getContext = vi.fn(
  () => null,
) as unknown as HTMLCanvasElement['getContext']

// jsdom의 dialog에 showModal·close가 없으면 open 속성만 바꾸는 간단한 대역을 씁니다.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true
  }
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function close() {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}
