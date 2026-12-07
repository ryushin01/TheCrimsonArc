// 웹 글꼴이 준비됐는지 알려 주는 React 훅입니다.
// Canvas·three.js는 글자를 '그림'으로 그리므로, 글꼴이 오기 전에 그리면 기본 글꼴로 그려진 채 남습니다. 그래서 준비를 기다립니다.

import { useEffect, useState } from 'react'

/** 웹 글꼴이 준비됐는지. families에는 '700 64px "Electrolize"'처럼 CSS font 값과 같은 형식을 넘깁니다. */
export function useFontsReady(families: readonly string[] = []): boolean {
  // useState: 값이 바뀌면 컴포넌트를 다시 그리게 하는 상태. 처음에는 준비 전(false)입니다.
  const [ready, setReady] = useState(false)
  // 배열은 렌더마다 새로 만들어져 의존성 비교(===)가 늘 달라지므로, 문자열 하나로 합쳐 내용이 같으면 이펙트를 다시 돌리지 않습니다.
  const key = families.join('|')
  // useEffect: 화면을 그린 뒤 실행할 일(바깥 세계와 맞추기). 의존성([key])이 바뀔 때만 다시 실행됩니다.
  useEffect(() => {
    // 컴포넌트가 사라진 뒤 setReady를 부르지 않게 막는 깃발
    let cancelled = false
    // 글꼴 API가 없는 환경이면 기다리지 않고 준비된 것으로 칩니다.
    if (typeof document === 'undefined' || !('fonts' in document)) {
      // 이펙트 안에서 setState를 바로 부르지 않고 마이크로태스크로 미뤄, 렌더 도중 다시 렌더가 겹치지 않게 합니다.
      queueMicrotask(() => setReady(true))
      return
    }
    // document.fonts.load(): 그 글꼴·굵기를 지금 받아 달라고 부탁하고, 받으면 끝나는 Promise를 돌려줍니다.
    const loads = key
      ? key.split('|').map((family) => document.fonts.load(family))
      : []
    // allSettled는 하나가 실패해도 모두 끝날 때까지 기다립니다. 글꼴 하나가 실패해도 화면은 그려야 하니까요.
    // `void`는 이 Promise의 결과를 일부러 기다리지 않는다는 표시입니다(린트 규칙 no-floating-promises).
    void Promise.allSettled([...loads, document.fonts.ready]).then(() => {
      if (!cancelled) setReady(true)
    })
    // 정리 함수: 의존성이 바뀌거나 컴포넌트가 사라질 때 React가 부릅니다.
    return () => {
      cancelled = true
    }
  }, [key])
  return ready
}
