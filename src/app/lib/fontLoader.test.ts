// showFontLoader의 동작을 사용자가 보는 결과(역할·이름으로 찾은 요소) 기준으로 검사합니다.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { FONT_LOADER_TIMEOUT_MS, showFontLoader } from './fontLoader'

const state = () => document.documentElement.dataset.fonts
const loader = () => document.querySelector('.font-loader')
const link = () =>
  document.head.querySelector<HTMLLinkElement>('link[href="/fonts.css"]')
const stubFonts = (load: unknown) =>
  Object.defineProperty(document, 'fonts', {
    value: { load },
    configurable: true,
  })

describe('showFontLoader', () => {
  afterEach(() => {
    delete document.documentElement.dataset.fonts
    document.head.innerHTML = ''
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('글꼴 CSS를 받고 세 굵기를 다 받으면 로딩 화면을 없앤다', async () => {
    const load = vi.fn().mockResolvedValue([])
    stubFonts(load)
    const done = showFontLoader('/fonts.css')
    expect(state()).toBe('loading')
    expect(loader()?.getAttribute('role')).toBe('status')
    link()?.dispatchEvent(new Event('load'))
    await done
    expect(load).toHaveBeenCalledTimes(3)
    expect(state()).toBe('ready')
    expect(loader()).toBeNull()
  })

  it('함께 기다리라고 넘긴 글꼴도 받는다', async () => {
    const load = vi.fn().mockResolvedValue([])
    stubFonts(load)
    const done = showFontLoader('/fonts.css', ['400 1em "Zen Dots"'])
    link()?.dispatchEvent(new Event('load'))
    await done
    expect(load).toHaveBeenCalledWith('400 1em "Zen Dots"', '가A')
    expect(load).toHaveBeenCalledTimes(4)
  })

  it('글꼴이 늦으면 제한 시간 뒤에 연다', async () => {
    vi.useFakeTimers()
    stubFonts(() => new Promise(() => {}))
    const done = showFontLoader('/fonts.css')
    link()?.dispatchEvent(new Event('load'))
    await vi.advanceTimersByTimeAsync(FONT_LOADER_TIMEOUT_MS)
    await done
    expect(state()).toBe('ready')
    expect(loader()).toBeNull()
  })

  it('제한 시간이 지나면 글꼴 CSS를 꺼서, 글꼴이 늦게 와도 글자가 바뀌지 않는다', async () => {
    vi.useFakeTimers()
    let finish: (value: unknown) => void = () => {}
    stubFonts(() => new Promise((resolve) => (finish = resolve)))
    const done = showFontLoader('/fonts.css')
    link()?.dispatchEvent(new Event('load'))
    await vi.advanceTimersByTimeAsync(FONT_LOADER_TIMEOUT_MS)
    await done
    expect(link()?.disabled).toBe(true)
    finish([])
    await vi.runAllTimersAsync()
    expect(link()?.disabled).toBe(true)
    expect(state()).toBe('ready')
  })
})
