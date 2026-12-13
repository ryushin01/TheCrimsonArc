// 모델 폴더에서 불러온 glTF 시계를 장면에 놓는 컴포넌트입니다(WatchModel이 모델이 있을 때만 씀).
// 색 설정·분해·푸셔는 기본 시계 전용이라 여기서는 쓰지 않고, 이름이 바늘인 노드만 시각에 맞춰 돌립니다.

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useEffectEvent, useMemo } from 'react'
import type { Group } from 'three'
import { type ChronoState, chronoAngles, chronoElapsed } from '../model/chrono'
import { handAngles } from '../model/time'
import { findCustomHands } from '../lib/load-custom-model'

const HAND_KINDS = ['hour', 'minute', 'second'] as const

export interface CustomWatchModelProps {
  /** loadCustomModel이 돌려준 원본(여러 장면이 함께 쓰므로 여기서 복제합니다) */
  model: Group
  /** 기본 시계 배율(mm → 장면 단위)과 같은 값 */
  scale: number
  time?: 'live' | Date
  chrono?: ChronoState
  onReady?: () => void
}

export function CustomWatchModel({
  model,
  scale,
  time = 'live',
  chrono,
  onReady,
}: CustomWatchModelProps) {
  // 같은 원본을 구성기·렌더가 함께 쓰므로 장면마다 복제합니다(지오메트리·재질은 공유).
  const scene = useMemo(() => model.clone(true), [model])
  // 바늘 노드와 모델에 원래 있던 z 회전(기준 각도)
  const hands = useMemo(() => {
    const found = findCustomHands(scene)
    return HAND_KINDS.flatMap((kind) => {
      const node = found[kind]
      return node ? [{ kind, node, base: node.rotation.z }] : []
    })
  }, [scene])
  const notifyReady = useEffectEvent(() => onReady?.())
  useEffect(() => {
    notifyReady()
  }, [scene])

  // 필요할 때만 그리는 장면에서도 시각이 바뀌면 다시 그립니다.
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    invalidate()
  }, [invalidate, scene, time, chrono])

  // 매 프레임 바늘 각도: 기본 시계처럼 시·분은 시각, 초는 크로노그래프가 있으면 잰 시간
  useFrame(() => {
    if (hands.length === 0) return
    const angles = handAngles(time === 'live' ? new Date() : time)
    const second = chrono
      ? chronoAngles(chronoElapsed(chrono, performance.now())).second
      : angles.second
    const target = { hour: angles.hour, minute: angles.minute, second }
    for (const { kind, node, base } of hands) {
      // 문자판이 +z를 보므로 시계 방향은 z축 음의 회전입니다.
      node.rotation.z = base - target[kind]
    }
  })

  return (
    <group scale={scale}>
      <primitive object={scene} />
    </group>
  )
}
