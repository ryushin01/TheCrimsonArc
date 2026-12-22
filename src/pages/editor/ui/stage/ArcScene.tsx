// 크림슨 호 3D 무대의 장면입니다. 모양(arc-geometry)을 조각 여러 장으로 겹쳐 놓고, 스크롤 진행도·마우스 위치에 따라 위치·회전·간격을 매 프레임 바꿉니다.
// 핵심 기법: ① 값은 전부 ref·저장소에서 읽어 React를 다시 그리지 않음 ② damp로 목표값에 부드럽게 접근 ③ 3D 점을 화면 좌표로 투영(project)해 소개 섹션의 지시선(앵커)에 알림

import { Environment, Grid, Lightformer, Sparkles } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  Color,
  type Group,
  type Mesh,
  MeshPhysicalMaterial,
  type ShaderMaterial,
  Vector3,
} from 'three'
import { bell, damp, lerp, smoothstep } from '@/shared/lib/math'
import { motionStore, useMotion } from '@/shared/lib/motion'
import { pointerStore } from '@/shared/lib/pointer'
import { scrollStore } from '@/shared/lib/scroll'
import { ANCHOR_COUNT, anchorStore } from '../../model/anchors'
import { chapterProgress } from '../../model/chapters'
import { tuningStore, useTuningValue } from '../../model/tuning'
import {
  ARC_OFFSET_Y,
  ARC_OUTER,
  SLICE_DEPTH,
  createArcSliceGeometry,
} from './arc-geometry'
import { createScratchTexture } from './scratch-texture'
import { Streaks, type StreaksHandle } from './Streaks'

// 부모에게 투명도를 알리는 콜백(무대가 스크롤로 사라질 때)
export interface ArcSceneProps {
  /** 무대 전체 불투명도 (스크롤로 사라질 때) */
  onFade: (opacity: number) => void
}

// 투영 계산에 되풀이 쓰는 벡터(매 프레임 새로 만들면 쓰레기 수집이 잦아집니다)
const projected = new Vector3()

/**
 * 크림슨 호 3D 무대
 * - 첫 화면: 오른쪽에서 천천히 흔들리며 마우스를 따라 기울어짐 (lerp)
 * - 소개: 가운데로 와서 조각(레이어)이 펼쳐지고 바닥 격자가 나타남, 지시선이 조각을 가리킴
 * - 작동 원리: 빛줄기 속으로 멀어지며 사라짐
 */
export function ArcScene({ onFade }: ArcSceneProps) {
  // 튜닝 패널의 값을 하나씩 구독합니다. 바뀔 때만 이 컴포넌트가 다시 그려집니다.
  const sliceCount = useTuningValue('sliceCount')
  const arcColor = useTuningValue('arcColor')
  const deepColor = useTuningValue('arcDeepColor')
  const metalness = useTuningValue('metalness')
  const roughness = useTuningValue('roughness')
  const clearcoat = useTuningValue('clearcoat')
  const scratch = useTuningValue('scratch')
  const sparkles = useTuningValue('sparkles')
  const sparkleCount = useTuningValue('sparkleCount')
  const { paused, reduced: reducedMotion } = useMotion()
  const size = useThree((state) => state.size)
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)

  // 움직임을 멈추면(동작 줄이기 포함) 무대는 바뀔 때만 그립니다(frameloop 'demand', ArcStage).
  // 그때 스크롤·마우스·조정값·멈춤 상태가 바뀌면 한 장 더 그리게 알리고, 감쇠가 다 따라갈 때까지는 useFrame이 이어 부릅니다.
  useEffect(() => {
    if (!paused) return
    invalidate()
    const unsubscribers = [
      scrollStore.subscribe(() => invalidate()),
      tuningStore.subscribe(() => invalidate()),
      motionStore.subscribe(() => invalidate()),
    ]
    const onPointer = () => invalidate()
    // 동작 줄이기면 마우스를 따라 기울지 않으므로(아래 useFrame) 포인터 이동으로 다시 그리지 않습니다.
    if (!reducedMotion)
      window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('resize', onPointer, { passive: true })
    return () => {
      for (const unsubscribe of unsubscribers) unsubscribe()
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', onPointer)
    }
  }, [paused, reducedMotion, invalidate])

  // three.js 객체들과 매 프레임 바뀌는 진행도는 ref에 둡니다(React 상태 갱신 없이 값을 읽고 쓰려고).
  const root = useRef<Group>(null)
  const spinner = useRef<Group>(null)
  const slices = useRef<Array<Mesh | null>>([])
  const grid = useRef<Mesh>(null)
  const streaks = useRef<StreaksHandle>(null)
  // 구간별 진행도(0~1)를 damp로 따라가는 현재 값, 마우스 따라가기 값, 흔들림 각도
  const motion = useRef({
    hero: 0,
    about: 0,
    process: 0,
    px: 0,
    py: 0,
    spin: 0,
  })

  // 모양과 질감은 한 번만 만듭니다(useMemo).
  const geometry = useMemo(() => createArcSliceGeometry(), [])
  const texture = useMemo(() => createScratchTexture(), [])
  // 조각 수만큼 재질을 만듭니다. 색·광택은 아래 효과가 칠합니다.
  const materials = useMemo(
    () =>
      Array.from(
        { length: sliceCount },
        () =>
          new MeshPhysicalMaterial({
            roughnessMap: texture,
            bumpMap: texture,
            clearcoatRoughness: 0.3,
          }),
      ),
    [sliceCount, texture],
  )

  // 조각마다 뒤쪽은 짙은 버건디, 앞쪽은 밝은 크림슨으로 칠합니다. lerp(t)로 두 색 사이를 조각 순서대로 섞습니다.
  // 조각마다 뒤쪽은 짙은 버건디, 앞쪽은 밝은 크림슨으로 칠합니다.
  useEffect(() => {
    const front = new Color(arcColor)
    const back = new Color(deepColor)
    materials.forEach((material, index) => {
      const t = materials.length === 1 ? 1 : index / (materials.length - 1)
      material.color.copy(back).lerp(front, t)
      material.metalness = metalness
      material.roughness = roughness
      material.clearcoat = clearcoat
      material.bumpScale = scratch * 2.2
      material.needsUpdate = true
    })
  }, [materials, arcColor, deepColor, metalness, roughness, clearcoat, scratch])

  // 컴포넌트가 사라지거나 재질이 바뀔 때 GPU 자원을 반환합니다.
  useEffect(
    () => () => {
      for (const material of materials) material.dispose()
    },
    [materials],
  )
  useEffect(
    () => () => {
      geometry.dispose()
      texture?.dispose()
    },
    [geometry, texture],
  )

  // 매 프레임: ① 진행도 갱신 ② 위치·크기·회전 ③ 조각 간격 ④ 바닥 격자 ⑤ 빛줄기 ⑥ 앵커 좌표 ⑦ 투명도 알림. dt는 0.1초로 제한해 탭이 멈췄다 돌아와도 튀지 않게 합니다.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    const tuning = tuningStore.get()
    const { paused: isPaused, reduced } = motionStore.get()
    const pointer = pointerStore.get()
    const m = motion.current

    // 첫 화면은 '떠나는 정도', 소개는 '고정되어 있는 동안', 과정은 '지나가는 정도'를 진행도로 씁니다.
    const target = {
      hero: chapterProgress('hero', 'leaving'),
      about: chapterProgress('about', 'pinned'),
      process: chapterProgress('process', 'through'),
    }
    m.hero = damp(m.hero, target.hero, 7, dt)
    m.about = damp(m.about, target.about, 7, dt)
    m.process = damp(m.process, target.process, 7, dt)
    // 마우스를 바로 따라가지 않고 lerp로 부드럽게 다가갑니다.
    // 동작 줄이기면 상호작용으로 생기는 움직임도 끕니다(WCAG 2.3.3): 마우스를 따라 기울지 않고 가운데(0)에 둡니다.
    const pointerX = reduced ? 0 : pointer.x
    const pointerY = reduced ? 0 : pointer.y
    m.px = damp(m.px, pointerX, tuning.pointerLerp, dt)
    m.py = damp(m.py, pointerY, tuning.pointerLerp, dt)
    if (!isPaused) m.spin += dt * tuning.spinSpeed

    // smoothstep(a, b, x): x가 a~b 사이에서 0→1로 부드럽게 변하는 곡선입니다. 구간 진입(enter)·조각 펼침(explode)·날아감(fly)에 씁니다.
    const wide = size.width >= 900
    const enter = smoothstep(0, 1, m.hero)
    const explode =
      smoothstep(0.06, 0.42, m.about) * (1 - smoothstep(0.86, 1, m.about))
    const fly = smoothstep(0.02, 0.3, m.process)
    const tilt = tuning.tilt * (reduced ? 0.5 : 1)

    const rootGroup = root.current
    const spin = spinner.current
    if (!rootGroup || !spin) return
    // 넓은 화면은 호를 오른쪽에, 좁은 화면은 위쪽 가운데에 놓습니다. 지나가며(fly) 멀리 날아갑니다(z를 -30).
    rootGroup.position.set(
      lerp(wide ? 1.85 : 0, wide ? 0.95 : 0, enter),
      lerp(wide ? 0.32 : 0.95, wide ? 0 : 0.85, enter) + fly * 2.2,
      -fly * 30,
    )
    rootGroup.visible = fly < 0.98
    rootGroup.scale.setScalar(lerp(wide ? 1.2 : 0.78, wide ? 1 : 0.7, enter))
    // 기본 흔들림(사인파) + 마우스 기울기 + 소개에서 펼칠 때의 회전
    spin.rotation.y =
      Math.sin(m.spin) * 0.36 + m.px * 0.42 * tilt - explode * 0.8
    spin.rotation.x = -m.py * 0.26 * tilt + 0.05 + explode * 0.38
    spin.rotation.z = Math.sin(m.spin * 0.7) * 0.035

    // 조각들을 z축으로 나란히 놓고, 펼칠수록(explode) 간격을 벌립니다.
    const count = slices.current.length
    slices.current.forEach((mesh, index) => {
      if (!mesh) return
      const gap = SLICE_DEPTH + 0.018 + explode * 0.6 + tuning.extraGap
      mesh.position.z = (index - (count - 1) / 2) * gap
    })

    // drei Grid의 셰이더 값(fadeDistance)을 바꿔 격자가 보였다 사라지게 합니다. bell은 올라갔다 내려오는 종 모양 곡선입니다.
    const gridMaterial = grid.current?.material as ShaderMaterial | undefined
    if (gridMaterial?.uniforms?.fadeDistance) {
      const visible = tuning.grid ? bell(m.about, 0.02, 0.3, 0.82, 1) : 0
      gridMaterial.uniforms.fadeDistance.value = Math.max(0.001, visible * 26)
      if (grid.current) grid.current.visible = visible > 0.001
    }

    // 빛줄기(Streaks)를 갱신합니다.
    streaks.current?.update(dt, bell(m.process, 0.04, 0.24, 0.6, 0.8), isPaused)

    // 소개 섹션의 지시선이 가리킬 화면 좌표: 앞쪽 조각 4장의 바깥 테두리
    rootGroup.updateMatrixWorld(true)
    const showAnchors = m.about > 0.04 && m.about < 0.96
    for (let i = 0; i < ANCHOR_COUNT; i += 1) {
      const mesh = slices.current[Math.max(0, count - 1 - i)]
      if (!mesh) {
        anchorStore.set(i, 0, 0, false)
        continue
      }
      // 호의 바깥 가장자리 위의 점(각도 순서대로 네 개)
      const angle = Math.PI * (0.84 - i * 0.22)
      projected.set(
        Math.cos(angle) * ARC_OUTER,
        Math.sin(angle) * ARC_OUTER + ARC_OFFSET_Y,
        SLICE_DEPTH / 2,
      )
      // localToWorld로 월드 좌표로, project(camera)로 -1~1 화면 좌표로 바꿉니다.
      mesh.localToWorld(projected).project(camera)
      // -1~1을 CSS 픽셀로 바꿉니다(y는 위아래가 반대라 부호를 뒤집음). z가 1보다 크면 카메라 뒤라 숨깁니다.
      anchorStore.set(
        i,
        (projected.x * 0.5 + 0.5) * size.width,
        (-projected.y * 0.5 + 0.5) * size.height,
        showAnchors && projected.z < 1,
      )
    }

    // 스크롤이 과정 구간 끝에 다가가면 무대 전체를 서서히 지웁니다.
    onFade(1 - smoothstep(0.66, 0.82, m.process))

    // 멈춘 동안(demand)은 감쇠가 목표에 거의 닿을 때까지만 다음 장을 부탁합니다. 다 닿으면 그리기를 쉽니다.
    if (isPaused) {
      const gap =
        Math.abs(m.hero - target.hero) +
        Math.abs(m.about - target.about) +
        Math.abs(m.process - target.process) +
        Math.abs(m.px - pointerX) +
        Math.abs(m.py - pointerY)
      if (gap > 0.0005) invalidate()
    }
  })

  return (
    <>
      {/* 조명: 은은한 주변광과 방향광 두 개(밝은 흰색, 붉은 보조광) */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 5, 6]} intensity={2.4} color="#fff1ea" />
      <directionalLight
        position={[-6, -2, 3]}
        intensity={1.2}
        color="#ff8a74"
      />
      {/* 금속 반사용 환경: 외부 파일 없이 라이트포머(빛 평면)로 직접 만듭니다. */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#fff6f0"
          position={[0, 3, 6]}
          scale={[10, 2.5, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#ffb7a6"
          position={[-6, 0, 3]}
          rotation-y={Math.PI / 2.5}
          scale={[6, 5, 1]}
        />
        <Lightformer
          form="ring"
          intensity={3.2}
          color="#ff4d6a"
          position={[5, 1, -3]}
          scale={3}
        />
      </Environment>

      {/* 조각 묶음: 바깥 그룹(위치·크기)과 안쪽 그룹(회전)을 나눠 두 변환이 섞이지 않게 합니다. key는 재질의 uuid입니다. */}
      <group ref={root}>
        <group ref={spinner}>
          {materials.map((material, index) => (
            <mesh
              key={material.uuid}
              ref={(mesh) => {
                slices.current[index] = mesh
              }}
              geometry={geometry}
              material={material}
            />
          ))}
        </group>
      </group>

      {/* 반짝이 입자: 튜닝 패널에서 켜고 끄며, '움직임 멈춤'이면 속도 0 */}
      {sparkles ? (
        <Sparkles
          count={sparkleCount}
          scale={[11, 6, 4]}
          size={3.4}
          speed={paused ? 0 : 0.35}
          opacity={0.85}
          color="#fff4ec"
        />
      ) : null}

      {/* 바닥 격자: 소개 구간에서만 나타납니다(셰이더 fadeDistance로 조절). */}
      <Grid
        ref={grid}
        position={[0, -1.3, 0]}
        args={[44, 44]}
        cellSize={0.5}
        cellThickness={0.7}
        cellColor="#a58d89"
        sectionSize={2.5}
        sectionThickness={1.2}
        sectionColor="#b3203a"
        fadeDistance={0.001}
        fadeStrength={1.3}
      />

      {/* 작동 원리 구간의 빛줄기 */}
      <Streaks ref={streaks} />
    </>
  )
}
