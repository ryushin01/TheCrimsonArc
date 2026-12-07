// 부드러운 스크롤(lenis)을 켜고 끄는 훅과, 같은 페이지 안의 '#구간' 링크 이동을 맡는 파일입니다.
// lenis는 휠 입력을 받아 스크롤 위치를 lerp로 천천히 따라가게 해, 캔버스 연출이 덜컥이지 않고 이어지게 합니다.
// '움직임 멈춤'이나 동작 줄이기에서는 끄고 브라우저 기본 스크롤을 씁니다.

import Lenis from 'lenis'
import { useEffect } from 'react'
import { scrollStore } from './scroll-store'

// 지금 켜져 있는 lenis. 여러 곳(scrollToElement, 인트로)에서 써야 해서 모듈 변수에 둡니다.
let activeLenis: Lenis | null = null

/** 지금 켜져 있는 lenis(부드러운 스크롤을 끄면 null) */
export function getLenis(): Lenis | null {
  return activeLenis
}

/**
 * enabled일 때 lenis로 부드러운 스크롤을 켜고, 꺼져 있으면 기본 스크롤 위치만 모읍니다.
 * 어느 쪽이든 scrollStore에 위치와 속도를 남겨, 읽는 쪽은 어느 방식인지 몰라도 됩니다.
 */
export function useSmoothScroll(enabled: boolean): void {
  useEffect(() => {
    // 부드러운 스크롤이 꺼져 있을 때: scroll 이벤트로 위치를 모읍니다.
    if (!enabled) {
      let last = window.scrollY
      let frame = 0
      // scroll 이벤트는 한 프레임에 여러 번 올 수 있어, 프레임마다 한 번만 저장하도록 rAF로 모읍니다(throttle).
      const update = () => {
        frame = 0
        const y = window.scrollY
        scrollStore.set({ y, velocity: y - last })
        last = y
      }
      const onScroll = () => {
        if (!frame) frame = requestAnimationFrame(update)
      }
      // AbortController: abort()를 부르면 이 signal로 붙인 리스너가 모두 떨어집니다. removeEventListener 짝을 맞출 필요가 없습니다.
      const listeners = new AbortController()
      update()
      window.addEventListener('scroll', onScroll, {
        passive: true,
        signal: listeners.signal,
      })
      return () => {
        listeners.abort()
        if (frame) cancelAnimationFrame(frame)
        // 멈췄으니 속도는 0으로 돌려 둡니다(속도에 따라 기울던 연출이 제자리로).
        scrollStore.set({ velocity: 0 })
      }
    }

    // 부드러운 스크롤이 켜져 있을 때: lenis를 만듭니다.
    // autoRaf는 lenis가 스스로 매 프레임 갱신하게 하고, lerp 0.1은 남은 거리의 10%씩 따라가는 빠르기입니다.
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      smoothWheel: true,
      // data-lenis-prevent가 붙은 안쪽 스크롤 영역(스튜디오 패널 등)은 기본 스크롤을 씁니다.
      allowNestedScroll: true,
    })
    activeLenis = lenis
    scrollStore.set({ y: lenis.scroll, velocity: 0 })
    // lenis.on은 구독을 끊는 함수를 돌려줍니다.
    const off = lenis.on('scroll', (instance) => {
      scrollStore.set({ y: instance.scroll, velocity: instance.velocity })
    })
    // 정리: 구독을 끊고 lenis를 없앱니다. 다른 lenis가 이미 들어왔으면 덮어쓰지 않습니다.
    return () => {
      off()
      lenis.destroy()
      if (activeLenis === lenis) activeLenis = null
      scrollStore.set({ velocity: 0 })
    }
    // enabled가 바뀔 때마다 껐다 다시 켭니다.
  }, [enabled])
}

/**
 * 요소로 스크롤하고 키보드 초점도 옮깁니다(본문 바로가기·목차 링크용).
 * 화면만 옮기고 초점을 그대로 두면, 다음 Tab이 원래 자리부터 시작해 키보드 사용자가 길을 잃습니다.
 * 초점을 받을 수 없는 요소(section 등)에는 tabindex="-1"을 붙여 스크립트로만 초점을 줄 수 있게 합니다.
 */
export function scrollToElement(
  element: HTMLElement,
  // `{ smooth = true }: { smooth?: boolean } = {}`: 객체 인자를 구조 분해하고 기본값을 둡니다.
  { smooth = true }: { smooth?: boolean } = {},
): void {
  if (!element.hasAttribute('tabindex') && !isFocusable(element)) {
    element.setAttribute('tabindex', '-1')
  }
  // preventScroll: 초점을 옮길 때 브라우저가 멋대로 스크롤하지 않게 합니다(스크롤은 아래에서 직접).
  element.focus({ preventScroll: true })
  if (activeLenis && smooth) {
    activeLenis.scrollTo(element, { offset: 0 })
  } else {
    element.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'start',
    })
  }
}

// 이미 Tab으로 갈 수 있는 요소인지
function isFocusable(element: HTMLElement): boolean {
  return element.matches(
    'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
  )
}

/**
 * 같은 페이지 안의 '#아이디' 링크를 눌렀을 때 lenis로 부드럽게 이동하고 초점을 옮깁니다.
 * 주소의 해시도 바꿔 뒤로 가기와 공유가 되게 합니다.
 */
export function useHashLinks(smooth: boolean): void {
  useEffect(() => {
    // 문서 전체의 클릭을 한 곳에서 받는 '이벤트 위임'입니다. 링크마다 리스너를 달지 않아도 됩니다.
    const onClick = (event: MouseEvent) => {
      // 다른 곳이 이미 처리했거나 왼쪽 버튼이 아니면 건드리지 않습니다.
      if (event.defaultPrevented || event.button !== 0) return
      // Ctrl·⌘ 등을 누른 클릭은 '새 탭에서 열기' 같은 브라우저 기능이므로 그대로 둡니다.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return
      // 누른 요소에서 가장 가까운 '#'으로 시작하는 링크를 찾습니다(링크 안의 아이콘을 눌러도 찾음).
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href^="#"]')
          : null
      // instanceof로 타입을 좁히면(타입 가드) 아래에서 link.hash를 안전하게 씁니다.
      if (!(link instanceof HTMLAnchorElement)) return
      // 한글 id('#사양')처럼 주소에 인코딩된 글자를 원래대로 풉니다.
      const id = decodeURIComponent(link.hash.slice(1))
      const target = id ? document.getElementById(id) : null
      if (!target) return
      // 브라우저의 기본 점프를 막고 직접 부드럽게 옮깁니다.
      event.preventDefault()
      scrollToElement(target, { smooth })
      // pushState는 페이지를 다시 읽지 않고 주소만 바꿔 기록을 남깁니다(뒤로 가기가 됨).
      if (window.location.hash !== link.hash) {
        window.history.pushState(null, '', link.hash)
      }
    }
    const listeners = new AbortController()
    document.addEventListener('click', onClick, { signal: listeners.signal })
    return () => listeners.abort()
  }, [smooth])
}
