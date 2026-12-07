// 브라우저의 '지켜보기' API(matchMedia, IntersectionObserver, ResizeObserver)를 React 훅으로 감싼 파일입니다.
// 컴포넌트는 구독·정리를 신경 쓰지 않고 값만 읽으면 됩니다.

import {
  type RefObject,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react'

/** CSS 미디어 쿼리가 맞는지. 예: useMediaQuery('(hover: hover)')는 마우스가 있는 기기에서 true */
export function useMediaQuery(query: string): boolean {
  // useSyncExternalStore(구독, 지금 값, 서버 값): 브라우저 상태처럼 React 밖에서 바뀌는 값을 읽는 공식 방법입니다.
  return useSyncExternalStore(
    // 구독 함수: 바뀌면 onChange를 부르게 걸고, 구독을 끊는 함수를 돌려줍니다.
    (onChange) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    // 지금 값(렌더 때마다 읽음). boolean이라 같은 값이면 다시 그리지 않습니다.
    () => window.matchMedia(query).matches,
    // 서버 렌더링 때 쓸 값
    () => false,
  )
}

/** 요소가 화면에 들어왔는지. once면 한 번 들어온 뒤로는 계속 true(3D를 한 번만 불러오는 데 씀) */
export function useInView<T extends Element>(
  // RefObject: useRef가 돌려주는 { current } 상자. 요소가 붙기 전에는 current가 null입니다.
  ref: RefObject<T | null>,
  // 설정 객체를 구조 분해하면서 기본값을 둡니다. rootMargin을 '600px 0px'로 주면 화면에 닿기 600px 전부터 true입니다.
  { rootMargin = '0px', once = false, threshold = 0 } = {},
): boolean {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    // IntersectionObserver: 요소가 화면(또는 지정 영역)과 겹치는지 알려 주는 API. 스크롤 이벤트로 매번 위치를 재는 것보다 가볍습니다.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        setInView(entry.isIntersecting)
        // once면 들어온 뒤 더 지켜보지 않아 비용이 없습니다.
        if (entry.isIntersecting && once) observer.disconnect()
      },
      { rootMargin, threshold },
    )
    observer.observe(element)
    return () => observer.disconnect()
    // 설정 값이 바뀌면 관찰을 새로 겁니다.
  }, [ref, rootMargin, once, threshold])
  return inView
}

/** 요소의 콘텐츠 크기(px). 창이 아니라 요소 자체의 크기가 바뀔 때도 알 수 있습니다. */
export function useElementSize<T extends Element>(
  ref: RefObject<T | null>,
): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      // 함수형 업데이트(prev => …): 크기가 같으면 같은 객체를 돌려줘 다시 그리지 않습니다.
      setSize((prev) =>
        prev.width === width && prev.height === height
          ? prev
          : { width, height },
      )
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}
