import { useEffect, useRef } from 'react'
import { useFrameLoop } from '@/shared/lib/frame-loop'
import { damp } from '@/shared/lib/math'
import { useMotion } from '@/shared/lib/motion'
import { pointerStore } from '@/shared/lib/pointer'
import { useMediaQuery } from '@/shared/lib/viewport'
import styles from './CursorRing.module.css'

// 고리가 커질 대상(링크·버튼 등 누를 수 있는 요소)의 CSS 선택자
const INTERACTIVE =
  'a, button, label, input, select, textarea, summary, [role="application"]'

/**
 * 마우스 포인터를 lerp로 늦게 따라오는 고리. 원래 커서는 그대로 둡니다.
 * 터치 기기와 '동작 줄이기'에서는 쓰지 않습니다.
 */
export function CursorRing() {
  // 고리 요소와 (hover·정밀 포인터) 환경인지: 터치 기기에는 마우스 고리가 의미 없어서 쓰지 않습니다.
  const ring = useRef<HTMLDivElement>(null)
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)')
  const { reduced } = useMotion()
  const enabled = fine && !reduced
  // 고리의 현재 위치·크기, 목표 크기, 처음 놓았는지
  const state = useRef({ x: 0, y: 0, scale: 1, target: 1, placed: false })

  useEffect(() => {
    if (!enabled) return
    const release = pointerStore.retain()
    // 누를 수 있는 요소 위로 가면 고리가 커집니다(closest가 가장 가까운 조상까지 찾음).
    const onOver = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      state.current.target = target?.closest(INTERACTIVE) ? 1.7 : 1
    }
    const listeners = new AbortController()
    window.addEventListener('pointerover', onOver, {
      passive: true,
      signal: listeners.signal,
    })
    return () => {
      release()
      listeners.abort()
    }
  }, [enabled])

  // 매 프레임 고리가 마우스를 부드럽게 따라가게 합니다. 처음 움직이는 순간에는 점프하지 않도록 현재 위치에서 바로 시작하고 보이게 합니다.
  useFrameLoop((dt) => {
    const element = ring.current
    const pointer = pointerStore.get()
    if (!element || !pointer.active) return
    const s = state.current
    if (!s.placed) {
      s.x = pointer.clientX
      s.y = pointer.clientY
      s.placed = true
      element.style.opacity = '1'
    }
    s.x = damp(s.x, pointer.clientX, 14, dt)
    s.y = damp(s.y, pointer.clientY, 14, dt)
    s.scale = damp(s.scale, s.target, 10, dt)
    element.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${s.scale.toFixed(3)})`
  }, enabled)

  // 장식이라 스크린 리더에서 숨깁니다(aria-hidden). 쓰지 않을 환경에서는 아예 그리지 않습니다.
  if (!enabled) return null
  return <div ref={ring} className={styles.ring} aria-hidden="true" />
}
