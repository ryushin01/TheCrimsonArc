// 3D 시계 한 개를 React Three Fiber(R3F) 요소로 조립하는 컴포넌트입니다. R3F는 three.js 객체를 JSX(<mesh>, <group>)로 선언하는 라이브러리입니다.
// 구성: ① 지오메트리(모양, 한 번만 만들어 공유) ② 텍스처·재질(설정이 바뀌면 색만 부드럽게 전환) ③ 부품 묶음(Part)을 분해 거리에 따라 움직임 ④ 매 프레임 시·분·초침·푸셔 회전

import { useFrame, useThree } from '@react-three/fiber'
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { BufferGeometry, Group } from 'three'
import { CUSTOM_MODEL } from '../model/custom-model-files'
import { loadCustomModel } from '../lib/load-custom-model'
import { CustomWatchModel } from './CustomWatchModel'
import { useFontsReady } from '@/shared/lib/fonts'
import { stepDelta } from '@/shared/lib/math'
import type { WatchConfig } from '../model/config'
import { STRAP_SPREAD, type WatchPart, explodeOffset } from '../model/explode'
import { type ChronoState, chronoAngles, chronoElapsed } from '../model/chrono'
import { handAngles } from '../model/time'
import * as shapes from '../lib/geometry'
import {
  type WatchMaterials,
  createWatchMaterials,
  disposeWatchMaterials,
  materialsSettled,
  stepMaterials,
  targetsFor,
} from '../lib/materials'
import {
  DATE_WINDOW,
  createWatchTextures,
  disposeWatchTextures,
} from '../lib/textures'

// 모델은 mm 단위라 0.05배로 줄여 장면에 놓습니다. (지름 41mm → 약 2)
/** 모델은 mm 단위라 0.05배로 줄여 장면에 놓습니다. (지름 41mm → 약 2) */
export const WATCH_SCALE = 0.05

// 지오메트리 캐시: 모듈 변수라 모든 장면(구성기·인트로·분해)이 같은 모양을 나눠 씁니다.
let geometryCache: ReturnType<typeof buildGeometries> | null = null

// 부품 이름별로 지오메트리를 만듭니다. 숫자는 mm 치수입니다(예: createHandGeometry(길이, 너비)).
function buildGeometries() {
  return {
    case: shapes.createCaseGeometry(),
    bezel: shapes.createBezelGeometry(),
    bezelInsert: shapes.createBezelInsertGeometry(),
    dial: shapes.createDialGeometry(),
    chapter: shapes.createChapterRingGeometry(),
    crystal: shapes.createCrystalGeometry(),
    crown: shapes.createCrownGeometry(),
    rivet: shapes.createRivetGeometry(),
    crownTube: shapes.createCrownTubeGeometry(),
    pusher: shapes.createPusherGeometry(),
    counter: shapes.createHandGeometry(2.75, 0.55),
    caseback: shapes.createCasebackGeometry(),
    hour: shapes.createHandGeometry(9.8, 2.5),
    hourLume: shapes.createHandLumeGeometry(9.8, 2.5),
    minute: shapes.createHandGeometry(14.8, 2.1),
    minuteLume: shapes.createHandLumeGeometry(14.8, 2.1),
    seconds: shapes.createSecondsGeometry(),
    pinion: shapes.createPinionGeometry(),
    arcBridge: shapes.createArcBridgeGeometry(),
    mainBridge: shapes.createMainBridgeGeometry(),
    plate: shapes.createPlateGeometry(),
    gearLarge: shapes.createGearGeometry(64, 5.2),
    gearMedium: shapes.createGearGeometry(48, 3.6),
    gearSmall: shapes.createGearGeometry(30, 2.4),
    balanceRim: shapes.createBalanceRimGeometry(),
    hairspring: shapes.createHairspringGeometry(),
    rotor: shapes.createRotorGeometry(),
    jewel: shapes.createJewelGeometry(),
    screw: shapes.createScrewGeometry(),
    centerLink: shapes.createLinkGeometry(9.2, 6.9),
    sideLink: shapes.createLinkGeometry(5.3, 6.9),
    endLink: shapes.createLinkGeometry(20.4, 4.4),
    strap: shapes.createStrapGeometry(),
  }
}

/** 형상은 바뀌지 않으므로 처음 한 번만 만들어 여러 장면이 함께 씁니다. */
// 처음 부를 때만 만듭니다. `??=`는 값이 비어 있을 때만 대입합니다.
export function getWatchGeometries() {
  geometryCache ??= buildGeometries()
  return geometryCache
}

// 컴포넌트가 받는 값들. 모두 선택이라 구성기·미리보기·스토리가 필요한 것만 줍니다.
export interface WatchModelProps {
  config: WatchConfig
  /** 0이면 조립, 1이면 완전히 분해 */
  explode?: number
  /** 'live'면 지금 시각을 가리키고, Date를 주면 그 시각에 멈춥니다. */
  time?: 'live' | Date
  /** 색을 바꿀 때 lerp로 넘어갈지 (false면 바로 바뀜) */
  smooth?: boolean
  /** 렌더할 준비(글꼴·텍스처)가 끝나면 부릅니다. */
  onReady?: () => void
  /** 크로노그래프 상태. 주면 가운데 초침과 6시 적산계가 이 상태를 따릅니다. (없으면 time의 초·분) */
  chrono?: ChronoState
  /** 푸셔를 마지막으로 누른 시각(performance.now ms). 바뀌면 그 푸셔가 잠깐 눌렸다 돌아옵니다. */
  pushers?: PusherPresses
}

export interface PusherPresses {
  /** 2시 시작·정지 */
  startStop: number
  /** 4시 초기화 */
  reset: number
}

/** 푸셔 자리(mm): 케이스 오른쪽 2시·4시 */
const PUSHER_X = 20.4
const PUSHER_Y = 9.2
/** 눌렸다 돌아오는 시간(초)과 깊이(mm) */
const PRESS_S = 0.18
const PRESS_DEPTH = 0.7

// 누른 지 t초 뒤 푸셔가 들어간 깊이: 사인 곡선 한 번(0→최대→0)으로 눌렸다 돌아옵니다.
/** 누른 지 t초 뒤 푸셔가 들어간 깊이 */
function pressDepth(pressedAt: number, now: number): number {
  if (!pressedAt) return 0
  const t = (now - pressedAt) / 1000
  return t >= 0 && t < PRESS_S
    ? Math.sin((t / PRESS_S) * Math.PI) * PRESS_DEPTH
    : 0
}

// 분해 도면의 부품 한 묶음. 등록 함수로 그룹을 부모에게 알려, 프레임마다 분해 위치를 직접 옮길 수 있게 합니다(React 상태 갱신 없이).
function Part({
  part,
  explode,
  children,
  register,
}: {
  part: WatchPart
  explode: number
  children: ReactNode
  register: (part: WatchPart, group: Group | null) => void
}) {
  const offset = explodeOffset(part, explode)
  return (
    <group
      ref={(group) => register(part, group)}
      position={[offset.x, offset.y, offset.z]}
    >
      {children}
    </group>
  )
}

/**
 * 3D 시계. 모델 폴더(models)에 glTF가 있으면 그 모델을,
 * 없거나 불러오지 못하면 코드로 만든 기본 시계를 그립니다.
 */
export function WatchModel(props: WatchModelProps) {
  // undefined: 불러오는 중, null: 모델 없음·실패(기본 시계)
  const [custom, setCustom] = useState<Group | null | undefined>(
    CUSTOM_MODEL ? undefined : null,
  )
  useEffect(() => {
    if (!CUSTOM_MODEL) return
    const source = CUSTOM_MODEL
    let alive = true
    loadCustomModel(source).then(
      (model) => {
        if (alive) setCustom(model)
      },
      (error: unknown) => {
        // 망가진 모델·빠진 자료는 알리고 기본 시계로 돌아갑니다.
        console.warn(
          `[watch] ${source.name}을 불러오지 못해 기본 시계를 씁니다.`,
          error,
        )
        if (alive) setCustom(null)
      },
    )
    return () => {
      alive = false
    }
  }, [])
  // 불러오는 동안은 그리지 않습니다(기본 시계가 잠깐 보였다 바뀌거나, 렌더가 기본 시계를 찍지 않도록).
  if (custom === undefined) return null
  if (custom === null) return <ProceduralWatchModel {...props} />
  return (
    <CustomWatchModel
      model={custom}
      scale={WATCH_SCALE}
      time={props.time}
      chrono={props.chrono}
      onReady={props.onReady}
    />
  )
}

// 가상의 기계식 파일럿 워치 The Crimson Arc.
/**
 * 가상의 기계식 파일럿 워치 The Crimson Arc.
 * 41mm 비드블라스트 케이스, 3시 양파 크라운과 2·4시 푸셔, 첫 15분이 크림슨인 회전 베젤,
 * 12시 삼각형의 Type A 문자판, 6시 크로노그래프 적산계(윗선에 크림슨 호), 야광 소드 핸즈.
 */
function ProceduralWatchModel({
  config,
  explode = 0,
  time = 'live',
  smooth = true,
  onReady,
  chrono,
  pushers,
}: WatchModelProps) {
  // Electrolize 글꼴이 준비돼야 텍스처를 그립니다(글꼴이 늦으면 인쇄가 다른 글꼴로 박히기 때문).
  const fontsReady = useFontsReady([
    '600 32px "Electrolize"',
    '700 32px "Electrolize"',
  ])
  const geometries = getWatchGeometries()
  // useMemo: 글꼴이 준비되면 텍스처를 한 번만 만듭니다.
  const textures = useMemo(
    () => (fontsReady ? createWatchTextures() : null),
    [fontsReady],
  )
  // 재질도 처음 한 번만 만들고, 이후 색은 stepMaterials가 목표색으로 옮깁니다.
  const materials = useMemo<WatchMaterials | null>(
    () => (textures ? createWatchMaterials(textures, config) : null),
    // 색은 아래에서 lerp로 바꾸므로 처음 구성만 씁니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textures],
  )
  const targets = useMemo(() => targetsFor(config), [config])
  // 부품 묶음 그룹 모음(분해 위치 갱신용)과 움직이는 바늘·푸셔 그룹의 ref
  const parts = useRef(new Map<WatchPart, Group>())
  const hour = useRef<Group>(null)
  const minute = useRef<Group>(null)
  const second = useRef<Group>(null)
  const counter = useRef<Group>(null)
  const startPusher = useRef<Group>(null)
  const resetPusher = useRef<Group>(null)
  /** 지난 프레임에서 색 전환이 끝나 있었는지 (필요할 때만 그리는 장면에서 쉬었다 다시 그린 첫 프레임 가리기) */
  const settledRef = useRef(true)
  // onReady가 렌더마다 새 함수여도 재질·질감을 버렸다 다시 만들지 않도록 이펙트 이벤트로 부릅니다.
  const notifyReady = useEffectEvent(() => onReady?.())

  // 준비되면 알리고, 사라질 때 GPU 자원(재질·텍스처)을 반환합니다.
  useEffect(() => {
    if (!textures || !materials) return
    notifyReady()
    return () => {
      disposeWatchMaterials(materials)
      disposeWatchTextures(textures)
    }
  }, [textures, materials])

  // 부드러운 전환을 끈 경우(smooth=false) 목표색으로 바로 바꿉니다.
  useEffect(() => {
    if (materials && !smooth) stepMaterials(materials, targets, 1)
  }, [materials, targets, smooth])

  // 필요할 때만 그리는 장면(frameloop="demand")에서도 재질·시각이 바뀌면 다시 그립니다.
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    invalidate()
  }, [invalidate, materials, targets, time, chrono, pushers])

  // 매 프레임: ① 색 전환 ② 바늘 각도 ③ 푸셔 누름 ④ 분해 위치 갱신
  useFrame((state, delta) => {
    if (!materials) return
    if (smooth) {
      // 필요할 때만 그리는 장면에서 쉬었다 다시 그린 첫 프레임은 delta에 쉰 시간까지 들어 있어 한 프레임으로 칩니다.
      const resumed = state.frameloop !== 'always' && settledRef.current
      stepMaterials(
        materials,
        targets,
        1 - Math.exp(-7 * stepDelta(delta, resumed)),
      )
      // 전환이 끝날 때까지는 다음 프레임을 부탁합니다. (늘 그리는 장면에서는 아무 일도 하지 않음)
      settledRef.current = materialsSettled(materials, targets)
      if (!settledRef.current) state.invalidate()
    }
    const angles = handAngles(time === 'live' ? new Date() : time)
    // 크로노그래프를 주면 가운데 초침과 적산계는 잰 시간을 가리킵니다. (단조 시계 performance.now 기준)
    const monotonic = performance.now()
    const timing = chrono
      ? chronoAngles(chronoElapsed(chrono, monotonic))
      : angles
    if (hour.current) hour.current.rotation.z = -angles.hour
    if (minute.current) minute.current.rotation.z = -angles.minute
    if (second.current) second.current.rotation.z = -timing.second
    if (counter.current) counter.current.rotation.z = -timing.counter
    // 누른 푸셔는 케이스 안쪽(-x)으로 잠깐 들어갔다 돌아옵니다.
    const startDepth = pressDepth(pushers?.startStop ?? 0, monotonic)
    const resetDepth = pressDepth(pushers?.reset ?? 0, monotonic)
    if (startPusher.current)
      startPusher.current.position.x = PUSHER_X - startDepth
    if (resetPusher.current)
      resetPusher.current.position.x = PUSHER_X - resetDepth
    if (startDepth || resetDepth) state.invalidate()
    for (const [part, group] of parts.current) {
      const offset = explodeOffset(part, explode)
      group.position.set(offset.x, offset.y, offset.z)
    }
  })

  // 재질이 준비되기 전에는 아무것도 그리지 않습니다.
  if (!materials) return null
  const m = materials
  const g = geometries
  // Part가 그룹을 등록·해제하는 함수
  const register = (part: WatchPart, group: Group | null) => {
    if (group) parts.current.set(part, group)
    else parts.current.delete(part)
  }
  const isBracelet = config.strap === 'bracelet'
  const dateX = Math.sin(DATE_WINDOW.angle) * DATE_WINDOW.radius
  const dateY = Math.cos(DATE_WINDOW.angle) * DATE_WINDOW.radius

  // 메시 한 개를 만드는 도우미: 그림자를 드리우고 받도록 기본 설정합니다.
  const mesh = (
    geometry: BufferGeometry,
    material: WatchMaterials[keyof WatchMaterials],
    props = {},
    key?: string,
  ) => (
    <mesh
      key={key}
      geometry={geometry}
      material={material}
      castShadow
      receiveShadow
      {...props}
    />
  )

  return (
    <group scale={WATCH_SCALE}>
      {/* 케이스 본체 */}
      <Part part="case" explode={explode} register={register}>
        {mesh(g.case, m.case)}
      </Part>

      {/* 크라운(용두)과 푸셔 */}
      <Part part="crown" explode={explode} register={register}>
        {mesh(g.crownTube, m.polished, { position: [21.5, 0, -2.6] })}
        {mesh(g.crown, m.case, { position: [22.4, 0, -2.6] })}
        {/* 크로노그래프 푸셔: 2시(시작·정지)와 4시(초기화). 누르면 안쪽으로 잠깐 들어갑니다. */}
        <group ref={startPusher} position={[PUSHER_X, PUSHER_Y, -2.6]}>
          {mesh(g.pusher, m.case)}
        </group>
        <group ref={resetPusher} position={[PUSHER_X, -PUSHER_Y, -2.6]}>
          {mesh(g.pusher, m.case)}
        </group>
      </Part>

      {/* 회전 베젤과 인서트·눈금 */}
      <Part part="bezel" explode={explode} register={register}>
        {mesh(g.bezel, m.case)}
        <mesh
          geometry={g.bezelInsert}
          material={m.bezelInsert}
          position={[0, 0, 5.96]}
        />
        <mesh
          geometry={g.bezelInsert}
          material={m.bezelArc}
          position={[0, 0, 5.97]}
        />
        <mesh
          geometry={g.bezelInsert}
          material={m.bezelPrint}
          position={[0, 0, 5.98]}
        />
        <mesh
          geometry={g.bezelInsert}
          material={m.bezelLume}
          position={[0, 0, 5.99]}
        />
      </Part>

      {/* 크리스털(유리) */}
      <Part part="crystal" explode={explode} register={register}>
        <mesh geometry={g.crystal} material={m.crystal} renderOrder={10} />
      </Part>

      {/* 문자판 가장자리 챕터 링 */}
      <Part part="chapter" explode={explode} register={register}>
        {mesh(g.chapter, m.polished)}
      </Part>

      {/* 문자판: 바탕·인쇄·야광·날짜 원판 */}
      <Part part="dial" explode={explode} register={register}>
        <mesh
          geometry={g.dial}
          material={m.dialBase}
          position={[0, 0, shapes.DIAL_Z]}
          receiveShadow
        />
        <mesh
          position={[dateX, dateY, shapes.DIAL_Z + 0.004]}
          material={m.date}
        >
          <planeGeometry args={[DATE_WINDOW.width, DATE_WINDOW.height]} />
        </mesh>
        <mesh
          geometry={g.dial}
          material={m.dialPrint}
          position={[0, 0, shapes.DIAL_Z + 0.01]}
        />
        <mesh
          geometry={g.dial}
          material={m.dialAccent}
          position={[0, 0, shapes.DIAL_Z + 0.012]}
        />
        <mesh
          geometry={g.dial}
          material={m.dialArc}
          position={[0, 0, shapes.DIAL_Z + 0.013]}
        />
        <mesh
          geometry={g.dial}
          material={m.dialLume}
          position={[0, 0, shapes.DIAL_Z + 0.015]}
        />
      </Part>

      {/* 바늘: 시침·분침·초침·적산계 바늘. 각 그룹을 ref로 잡아 프레임마다 돌립니다. */}
      <Part part="hands" explode={explode} register={register}>
        <group ref={hour} position={[0, 0, shapes.DIAL_Z + 0.3]}>
          {mesh(g.hour, m.handFrame)}
          <mesh geometry={g.hourLume} material={m.handLume} />
        </group>
        <group ref={minute} position={[0, 0, shapes.DIAL_Z + 0.8]}>
          {mesh(g.minute, m.handFrame)}
          <mesh geometry={g.minuteLume} material={m.handLume} />
        </group>
        <group ref={second} position={[0, 0, shapes.DIAL_Z + 1.3]}>
          {mesh(g.seconds, m.seconds)}
        </group>
        {/* 6시 크로노그래프 30분 적산계 바늘: 시·분침 아래로 지나가도록 얇게 */}
        <group
          ref={counter}
          position={[0, shapes.SUBDIAL_Y, shapes.DIAL_Z + 0.05]}
          scale={[1, 1, 0.5]}
        >
          {mesh(g.counter, m.handFrame)}
        </group>
        {mesh(g.pinion, m.polished, {
          position: [0, shapes.SUBDIAL_Y, shapes.DIAL_Z + 0.2],
          scale: [0.55, 0.55, 0.3],
        })}
        {mesh(g.pinion, m.polished, { position: [0, 0, shapes.DIAL_Z + 1.1] })}
      </Part>

      {/* 크림슨 호가 있는 브리지(무브먼트 윗부분) */}
      <Part part="arcBridge" explode={explode} register={register}>
        {mesh(g.arcBridge, m.arcBridge, { position: [0, 0, -1.6] })}
        {[0.3, Math.PI / 2, Math.PI - 0.3].map((angle) =>
          mesh(
            g.jewel,
            m.jewel,
            { position: [Math.cos(angle) * 9.9, Math.sin(angle) * 9.9, -0.45] },
            `jewel-${angle}`,
          ),
        )}
      </Part>

      {/* 메인 브리지와 나사 */}
      <Part part="bridges" explode={explode} register={register}>
        {mesh(g.mainBridge, m.bridge, { position: [0, 0, -1.9] })}
        {[
          [-6.4, -8.4],
          [6.4, -8.4],
          [0, -11.4],
        ].map(([x, y]) =>
          mesh(g.screw, m.screw, { position: [x, y, -0.9] }, `screw-${x}-${y}`),
        )}
      </Part>

      {/* 톱니바퀴 열차 */}
      <Part part="gears" explode={explode} register={register}>
        {mesh(g.gearLarge, m.gold, { position: [-4.2, -4.6, -2.3] })}
        {mesh(g.gearMedium, m.gold, {
          position: [3.9, -3.2, -2.3],
          rotation: [0, 0, 0.3],
        })}
        {mesh(g.gearSmall, m.gold, {
          position: [0.2, 2.4, -2.3],
          rotation: [0, 0, 0.6],
        })}
        {mesh(g.gearSmall, m.gold, {
          position: [6.6, 2.6, -2.3],
          rotation: [0, 0, 1.1],
        })}
      </Part>

      {/* 밸런스 휠(진동하는 부품)과 헤어스프링 */}
      <Part part="balance" explode={explode} register={register}>
        <group position={[-6.2, 5.6, -1.2]}>
          {mesh(g.balanceRim, m.gold)}
          {mesh(g.hairspring, m.polished)}
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle) => (
            <mesh
              key={angle}
              material={m.gold}
              rotation={[0, 0, angle]}
              position={[0, 0, 0]}
            >
              <boxGeometry args={[0.36, 6.4, 0.3]} />
            </mesh>
          ))}
          {mesh(g.jewel, m.jewel, { position: [0, 0, 0.35] })}
        </group>
      </Part>

      {/* 메인 플레이트(무브먼트 바닥판) */}
      <Part part="plate" explode={explode} register={register}>
        {mesh(g.plate, m.plate, { position: [0, 0, -3.4] })}
      </Part>

      {/* 자동 와인딩 로터 */}
      <Part part="rotor" explode={explode} register={register}>
        {mesh(g.rotor, m.rotor, {
          position: [0, 0, -6.2],
          rotation: [0, 0, 0.5],
        })}
      </Part>

      {/* 케이스백(뒷면) */}
      <Part part="caseback" explode={explode} register={register}>
        <mesh
          geometry={g.caseback}
          material={[m.case, m.case, m.caseback]}
          position={[0, 0, shapes.CASE_BOTTOM - 0.7]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        />
      </Part>

      {/* 스트랩: 양쪽(side 1, -1)에 가죽 또는 브레이슬릿 링크를 놓습니다. */}
      <Part part="strap" explode={explode} register={register}>
        {[1, -1].map((side) => (
          <group
            key={side}
            position={[
              0,
              (side * STRAP_SPREAD * explodeOffset('strap', explode).z) / -4,
              0,
            ]}
            scale={[1, side, 1]}
          >
            {isBracelet ? (
              <>
                {mesh(g.endLink, m.case, {
                  position: [0, shapes.STRAP_START_Y + 1.4, shapes.STRAP_Z],
                })}
                {Array.from({ length: 6 }, (_, index) => {
                  // 가운데 링크와 옆 링크를 반 칸씩 엇갈려 놓아 틈 없이 이어지게 합니다.
                  const center = shapes.strapPoint(6.2 + index * 6.4)
                  const side = shapes.strapPoint(3 + index * 6.4)
                  return (
                    <group key={index}>
                      <group
                        position={[0, center.y, center.z]}
                        rotation={[center.tilt, 0, 0]}
                      >
                        {mesh(g.centerLink, m.case)}
                      </group>
                      <group
                        position={[0, side.y, side.z]}
                        rotation={[side.tilt, 0, 0]}
                      >
                        {mesh(g.sideLink, m.case, { position: [-7.6, 0, 0] })}
                        {mesh(g.sideLink, m.case, { position: [7.6, 0, 0] })}
                      </group>
                    </group>
                  )
                })}
              </>
            ) : (
              <>
                {mesh(g.strap, m.strap)}
                {/* 파일럿 워치 가죽 스트랩처럼 러그 가까이에 리벳 두 개씩 */}
                {[-5.2, 5.2].map((x) => {
                  const at = shapes.strapPoint(4.6)
                  const lift = shapes.STRAP_THICKNESS / 2
                  return (
                    <group
                      key={x}
                      position={[
                        x,
                        at.y + Math.sin(at.tilt) * lift,
                        at.z + Math.cos(at.tilt) * lift,
                      ]}
                      rotation={[-at.tilt, 0, 0]}
                    >
                      {mesh(g.rivet, m.polished)}
                    </group>
                  )
                })}
              </>
            )}
          </group>
        ))}
      </Part>
    </group>
  )
}
