import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMotion } from '@/shared/lib/motion'
import { scrollStore } from '@/shared/lib/scroll'
import { chapterBottom } from '../../model/chapters'
import { ArcScene } from './ArcScene'
import styles from './ArcStage.module.css'

/**
 * 페이지 뒤에 고정된 3D 캔버스. three.js가 커서 첫 화면 뒤에 따로 받습니다. (React.lazy)
 * 작동 원리 섹션을 지나면 렌더를 멈춰 배터리와 GPU를 아낍니다.
 */
// 기본 내보내기(default)인 이유: React.lazy가 default export만 받기 때문입니다.
export default function ArcStage() {
  // 화면에 보이는지: 보이지 않는 구간에서는 렌더를 멈춥니다.
  const container = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(true)
  // 렌더 해상도 배율(dpr) 상한. 프레임이 떨어지면 낮춥니다.
  const [dpr, setDpr] = useState(1.75)
  // 움직임을 멈추면(동작 줄이기 포함) 자동 연출이 없으므로 바뀔 때만 그립니다. 소프트웨어 GPU에서는 매 프레임 그리기가 클릭 뒤 화면 표시를 1초 넘게 늦췄습니다.
  const { paused } = useMotion()

  // 스크롤 위치가 '과정' 구간 끝을 넘으면 3D 렌더를 멈춥니다. 같은 값이면 이전 값을 돌려줘 불필요한 렌더를 피합니다.
  useEffect(() => {
    const check = (y: number) => {
      const bottom = chapterBottom('process')
      const next = bottom === null || y < bottom
      setActive((previous) => (previous === next ? previous : next))
    }
    check(scrollStore.get().y)
    return scrollStore.subscribe((state) => check(state.y))
  }, [])

  // ArcScene이 알려 주는 투명도를 DOM에 직접 적용합니다(React 상태 갱신 없이).
  const onFade = useCallback((opacity: number) => {
    if (container.current) container.current.style.opacity = opacity.toFixed(3)
  }, [])

  return (
    <div
      ref={container}
      className={styles.stage}
      data-active={active}
      aria-hidden="true"
    >
      {/* frameloop 'never'면 그리기를 완전히 멈추고, 'demand'는 바뀔 때만(ArcScene이 invalidate), 'always'는 매 프레임 그립니다. */}
      <Canvas
        dpr={[1, dpr]}
        camera={{ position: [0, 0, 9], fov: 35, near: 0.1, far: 80 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        frameloop={active ? (paused ? 'demand' : 'always') : 'never'}
      >
        {/* 프레임이 떨어지면 해상도를 낮추고, 여유가 생기면 되돌립니다. */}
        <PerformanceMonitor
          onDecline={() => setDpr(1)}
          onIncline={() => setDpr(1.75)}
        />
        <ArcScene onFade={onFade} />
      </Canvas>
    </div>
  )
}
