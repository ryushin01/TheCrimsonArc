// React 컴포넌트에서 매 프레임 무언가를 하게 해 주는 훅입니다(createFrameLoop의 React 판).

import { useEffect, useEffectEvent } from 'react'
import { createFrameLoop } from '@/shared/lib/canvas'

/**
 * active인 동안 매 프레임 callback(dt초, 경과 시간초)을 부릅니다.
 * 루프는 createFrameLoop를 그대로 써서, 탭을 숨겼다 돌아왔을 때 dt를 0.1초로 자르고 꺼지거나 사라지면 예약된 프레임까지 지웁니다.
 */
export function useFrameLoop(
  callback: (dt: number, elapsed: number) => void,
  active = true,
): void {
  // useEffectEvent(React 19.2+): 이펙트 안에서 부르되 '늘 최신 props·state를 보는' 함수를 만듭니다.
  // callback은 렌더마다 새 함수지만, 이것을 의존성에 넣지 않아도 되므로 매 렌더마다 루프를 껐다 켜지 않습니다.
  // (예전에는 ref에 최신 callback을 베껴 두는 방법을 썼습니다.)
  const onFrame = useEffectEvent(callback)
  useEffect(() => {
    // 꺼져 있으면 루프를 만들지 않습니다.
    if (!active) return
    // 경과 시간의 기준점
    const start = performance.now()
    const loop = createFrameLoop((dt, now) => onFrame(dt, (now - start) / 1000))
    // 정리 함수에서 루프를 멈춰 예약된 프레임까지 취소합니다. active가 false가 되거나 컴포넌트가 사라질 때 불립니다.
    loop.start()
    return () => loop.stop()
  }, [active])
}
