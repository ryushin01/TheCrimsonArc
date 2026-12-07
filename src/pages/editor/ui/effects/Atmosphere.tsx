// 편집기 소개의 배경 분위기: 어두운 그늘과, 마우스를 천천히 따라 움직이는 크림슨 빛 번짐

import { useEffect, useRef } from 'react'
import { useFrameLoop } from '@/shared/lib/frame-loop'
import { damp } from '@/shared/lib/math'
import { useMotion } from '@/shared/lib/motion'
import { pointerStore } from '@/shared/lib/pointer'
import { useTuningValue } from '../../model/tuning'
import styles from './Atmosphere.module.css'

/** 첫 화면의 버건디 그늘과, 마우스를 lerp로 천천히 따라오는 크림슨 빛 */
// glow는 DOM을 직접 움직이므로 ref, 마우스 위치는 평범한 객체(ref)에 둡니다. 매 프레임 바꿔도 React가 다시 그리지 않습니다.
export function Atmosphere() {
  const glow = useRef<HTMLDivElement>(null)
  const intensity = useTuningValue('glow')
  const { reduced } = useMotion()
  const position = useRef({ x: 0, y: 0 })

  // 이 화면이 떠 있는 동안만 포인터 위치 추적을 켭니다.
  useEffect(() => pointerStore.retain(), [])

  // 매 프레임 빛이 마우스 쪽으로 다가가게 합니다. damp는 프레임 간격(dt)에 상관없이 같은 속도로 따라가는 감쇠 보간입니다. 동작 줄이기에서는 멈춥니다.
  useFrameLoop((dt) => {
    const element = glow.current
    if (!element) return
    const pointer = pointerStore.get()
    position.current.x = damp(position.current.x, pointer.x, 2.5, dt)
    position.current.y = damp(position.current.y, pointer.y, 2.5, dt)
    element.style.transform = `translate3d(${(position.current.x * 6).toFixed(2)}vw, ${(-position.current.y * 5).toFixed(2)}vh, 0)`
  }, !reduced)

  return (
    <div className={styles.atmosphere} aria-hidden="true">
      <div className={styles.shade} />
      <div ref={glow} className={styles.glow} style={{ opacity: intensity }} />
    </div>
  )
}
