// 머리글이 배경에 맞춰 글자색·배경을 바꾸도록 돕는 훅 두 개: 아래 섹션 색조 감지, 스크롤 여부

import { useEffect, useState } from 'react'

/**
 * 헤더 아래에 어두운 섹션([data-theme="dark"])이 지나가는지 살펴 글자색을 바꿀 수 있게 합니다.
 * 화면 맨 위 헤더 높이만큼의 띠와 겹치는 섹션만 봅니다.
 */
export function useHeaderTone(headerHeight = 72): 'light' | 'dark' {
  // 기본은 밝은 바탕(light). 어두운 섹션이 머리글 띠와 겹치면 'dark'로 바꿉니다.
  const [tone, setTone] = useState<'light' | 'dark'>('light')
  // 뷰포트 높이는 resize 때만 바꿔 관찰자(IntersectionObserver)를 다시 만듭니다. 서버에는 window가 없어 기본값 800을 씁니다.
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 800 : window.innerHeight,
  )

  useEffect(() => {
    // AbortController: signal 하나로 리스너를 한꺼번에 떼는 현대적 정리 방식입니다(removeEventListener 대신).
    const listeners = new AbortController()
    const onResize = () => setViewportHeight(window.innerHeight)
    window.addEventListener('resize', onResize, { signal: listeners.signal })
    return () => listeners.abort()
  }, [])

  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-theme]'),
    )
    if (sections.length === 0) return
    // 지금 머리글 띠와 겹친 섹션들과 그 색조
    const visible = new Map<Element, string>()
    // rootMargin은 calc()를 받지 않으므로 화면 높이로 픽셀 값을 계산합니다.
    const bottom = Math.max(0, viewportHeight - headerHeight)
    // IntersectionObserver: 요소가 화면 영역과 겹치는지 브라우저가 알려 주는 API입니다(scroll 이벤트 계산보다 가볍습니다).
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // 경계가 맞닿기만 한 섹션(넓이 0)은 겹친 것으로 보지 않습니다.
          if (entry.isIntersecting && entry.intersectionRect.height > 0) {
            visible.set(
              entry.target,
              entry.target.getAttribute('data-theme') ?? 'light',
            )
          } else {
            visible.delete(entry.target)
          }
        }
        setTone([...visible.values()].includes('dark') ? 'dark' : 'light')
      },
      // rootMargin을 아래쪽만 음수로 줘서 '화면 맨 위 머리글 높이의 띠'만 관찰 영역으로 만듭니다.
      { rootMargin: `0px 0px -${bottom}px 0px` },
    )
    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [headerHeight, viewportHeight])
  return tone
}

// 스크롤을 조금이라도 내렸는지 (헤더 배경을 깔기 위해)
/** 스크롤을 조금이라도 내렸는지 (헤더 배경을 깔기 위해) */
export function useScrolled(offset = 24): boolean {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > offset)
    const listeners = new AbortController()
    update()
    // passive: true는 이 리스너가 스크롤을 막지 않겠다는 약속이라 브라우저가 스크롤을 매끄럽게 처리합니다.
    window.addEventListener('scroll', update, {
      passive: true,
      signal: listeners.signal,
    })
    return () => listeners.abort()
  }, [offset])
  return scrolled
}
