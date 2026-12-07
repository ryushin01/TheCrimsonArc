// 구성기의 3D 무대(three.js)입니다. 크기가 커서 Colors.tsx가 React.lazy로 따로 받습니다. 구성기 atom(조합·방향·크로노그래프·푸셔)을 Canvas 안에서 읽어 시계를 그립니다.
// 그리기 방식: 움직임이 켜져 있으면 늘 그리고(frameloop 'always'), 멈춤이면 바뀔 때만 그립니다('demand'). 화면 밖이면 아예 멈춥니다('never').

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useAtomValue } from 'jotai'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Group } from 'three'
import {
  BEATS_PER_SECOND,
  WatchLighting,
  WatchModel,
  showcaseTime,
} from '@/entities/watch'
import { damp, stepDelta } from '@/shared/lib/math'
import { pointerStore } from '@/shared/lib/pointer'
import type { WatchView } from '../../model/config-url'
import {
  chronoAtom,
  isChronoRunning,
  pushersAtom,
  watchConfigAtom,
  watchViewAtom,
} from '../../model/configurator'

// WatchView 타입을 이 모듈에서도 다시 내보냅니다(스토리·테스트에서 쓰기 편하게).
export type { WatchView }

// 보는 방향별 회전각(라디안): 앞면 0, 옆면 -90°, 뒷면 180°
const VIEW_ANGLE: Record<WatchView, number> = {
  front: 0,
  side: -Math.PI / 2,
  back: Math.PI,
}

// 움직임을 멈췄을 때 시계가 가리키는 제품 사진 시각
const SHOWCASE_TIME = showcaseTime()

/** 보는 방향으로 돌리고, 저절로 흔들리며, 마우스를 따라 기울어지는 받침 */
export function WatchRig({
  view,
  paused,
  children,
}: {
  view: WatchView
  paused: boolean
  children: ReactNode
}) {
  // 받침 그룹 ref와 흐른 시간. 매 프레임 바뀌는 값이라 ref에 둡니다.
  const group = useRef<Group>(null)
  const elapsed = useRef(0)
  /** 지난 프레임에서 다 돌아 쉬던 중이었는지 */
  const settledRef = useRef(true)
  const invalidate = useThree((state) => state.invalidate)

  // 필요할 때만 그리는 장면(frameloop="demand")에서도 마우스가 움직이거나 방향을 바꾸면 다시 그립니다.
  useEffect(() => {
    const release = pointerStore.retain()
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') invalidate()
    }
    const listeners = new AbortController()
    window.addEventListener('pointermove', onMove, {
      passive: true,
      signal: listeners.signal,
    })
    return () => {
      release()
      listeners.abort()
    }
  }, [invalidate])
  useEffect(() => {
    invalidate()
  }, [invalidate, view, paused])

  // 매 프레임: 목표 각도를 정하고 damp로 부드럽게 다가갑니다. 목표 = 보는 방향 + 흔들림(사인파) + 마우스 기울기.
  useFrame((state, delta) => {
    const target = group.current
    if (!target) return
    // 필요할 때만 그리는 장면에서 쉬었다 다시 그린 첫 프레임은 delta에 쉰 시간까지 들어 있어 한 프레임으로 칩니다.
    const dt = stepDelta(
      delta,
      state.frameloop !== 'always' && settledRef.current,
    )
    if (!paused) elapsed.current += dt
    // 저절로 흔들리는 연출은 움직임을 멈추면 쉬고, 마우스 기울기는 사용자가 움직일 때만 따라갑니다.
    // 저절로 흔들리는 연출은 움직임을 멈추면 쉬고, 마우스 기울기는 사용자가 움직일 때만 따라갑니다.
    const sway = paused ? 0 : Math.sin(elapsed.current * 0.5) * 0.16
    const pointer = pointerStore.get()
    const goalY =
      VIEW_ANGLE[view] + sway + (pointer.active ? pointer.x * 0.22 : 0)
    const goalX = -0.06 + (pointer.active ? -pointer.y * 0.1 : 0)
    target.rotation.y = damp(target.rotation.y, goalY, 4, dt)
    target.rotation.x = damp(target.rotation.x, goalX, 4, dt)
    // 다 돌 때까지는 다음 프레임을 부탁합니다. (늘 그리는 장면에서는 아무 일도 하지 않음)
    settledRef.current =
      Math.abs(target.rotation.y - goalY) <= 1e-4 &&
      Math.abs(target.rotation.x - goalX) <= 1e-4
    if (!settledRef.current) state.invalidate()
  })
  return <group ref={group}>{children}</group>
}

// 느린 기기 감지 상수: 처음 1초는 준비 시간이라 재지 않고, 이후 2초 평균 FPS가 20 미만이면 느린 기기로 봅니다.
/** 셰이더 준비 등으로 처음에 느린 시간(초)은 재지 않습니다. */
const WARMUP_S = 1
/** 이만큼(초) 잰 평균 FPS가 */
const MEASURE_S = 2
/** 이보다 낮으면 GPU가 없는(소프트웨어 렌더링) 등 아주 느린 기기로 봅니다. */
export const SLOW_FPS = 20
/** 이보다 긴 프레임 간격(초)은 탭을 숨기는 등 루프가 멈췄던 공백으로 보고 세지 않습니다. (느린 기기의 긴 프레임은 셈) */
const PAUSE_GAP_S = 1

/** 늘 그리는 동안 처음 몇 초의 FPS를 재서 아주 느리면 알립니다. 탭을 숨긴 사이 같은 긴 공백은 세지 않습니다. */
export function FrameBudget({ onSlow }: { onSlow: () => void }) {
  const stats = useRef({ time: 0, frames: 0, done: false })
  useFrame((_, delta) => {
    const current = stats.current
    if (current.done || delta > PAUSE_GAP_S) return
    current.time += delta
    if (current.time < WARMUP_S) return
    current.frames += 1
    const measured = current.time - WARMUP_S
    if (measured < MEASURE_S) return
    current.done = true
    if (current.frames / measured < SLOW_FPS) onSlow()
  })
  return null
}

/** 필요할 때만 그리는 동안에도 초침이 4Hz 무브먼트처럼 초당 8번 움직이게 다시 그립니다. */
function BeatTicker() {
  const invalidate = useThree((state) => state.invalidate)
  // setInterval로 일정 간격마다 invalidate()를 불러 한 프레임씩 그리게 합니다.
  useEffect(() => {
    const id = window.setInterval(() => invalidate(), 1000 / BEATS_PER_SECOND)
    return () => window.clearInterval(id)
  }, [invalidate])
  return null
}

// 무대가 받는 값: 보일 때만 그리기, 움직임 멈춤, DPR 상한, 준비 완료 콜백
export interface WatchStageProps {
  /** 화면에 보일 때만 그립니다. */
  active: boolean
  paused: boolean
  /** 디버그 패널의 DPR 상한 */
  maxDpr?: number
  /** 시계 모델(질감·재질)까지 준비되면 */
  onReady?: () => void
}

/**
 * Canvas 안에서 구성기 atom(조합·방향·크로노그래프·푸셔)을 읽어 시계를 그립니다.
 * R3F의 Canvas가 바깥 React 컨텍스트를 이어 주므로 페이지의 Jotai Provider와 같은 store를 씁니다.
 */
// Canvas 안의 시계: atom 값을 읽어 조명과 모델에 넘깁니다.
function ConfiguredWatch({
  paused,
  swayPaused,
  onReady,
}: {
  paused: boolean
  /** 흔들림을 쉬는지 (움직임 멈춤이거나 아주 느린 기기) */
  swayPaused: boolean
  onReady?: () => void
}) {
  // atom 읽기 전용 훅(useAtomValue): 값이 바뀌면 다시 그립니다.
  const config = useAtomValue(watchConfigAtom)
  const view = useAtomValue(watchViewAtom)
  // 누르기 전에는 시각의 초·분을 가리킵니다.
  const chrono = useAtomValue(chronoAtom) ?? undefined
  const pushers = useAtomValue(pushersAtom)
  return (
    <>
      <WatchLighting light={config.light} />
      <WatchRig view={view} paused={swayPaused}>
        <WatchModel
          config={config}
          time={paused ? SHOWCASE_TIME : 'live'}
          chrono={chrono}
          pushers={pushers}
          onReady={onReady}
        />
      </WatchRig>
    </>
  )
}

/**
 * 색·재질 구성기의 3D 무대 (three.js가 들어 있어 따로 받습니다)
 * - 움직임이 켜져 있으면 늘 그리고(흔들림·초침), 멈춤·동작 줄이기에서는 견본·방향·마우스가 바뀔 때만 그립니다.
 * - 처음 몇 초가 아주 느리면(GPU가 없는 소프트웨어 렌더링 등) 흔들림을 쉬고 초침 박자와 조작에 맞춰서만 그려
 *   페이지가 멈추지 않게 합니다.
 */
// 무대 본체. default export라서 React.lazy로 받을 수 있습니다.
export default function WatchStage({
  active,
  paused,
  maxDpr = 2,
  onReady,
}: WatchStageProps) {
  // 느린 기기로 판정되면 true: 흔들림을 쉬고 박자·조작에 맞춰서만 그립니다.
  const [lowPower, setLowPower] = useState(false)
  const chronoRunning = isChronoRunning(useAtomValue(chronoAtom), paused)
  // 늘 그릴지(continuous), 박자에 맞춰 그릴지(beat)를 정합니다.
  const continuous = active && !paused && !lowPower
  // 늘 그리지 않을 때도 지금 시각(움직임이 켜져 있을 때)이나 도는 크로노그래프 바늘은 박자에 맞춰 그립니다.
  const beat = active && !continuous && (!paused || chronoRunning)
  return (
    <Canvas
      dpr={[1, maxDpr]}
      frameloop={!active ? 'never' : continuous ? 'always' : 'demand'}
      camera={{ position: [0, 0, 10.5], fov: 30, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
    >
      {/* 느린 기기 감시와 초침 박자 타이머, 시계 */}
      {continuous ? <FrameBudget onSlow={() => setLowPower(true)} /> : null}
      {beat ? <BeatTicker /> : null}
      <ConfiguredWatch
        paused={paused}
        swayPaused={paused || lowPower}
        onReady={onReady}
      />
    </Canvas>
  )
}
