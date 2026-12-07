// '구성기(Colors)' 구간: 문자판·케이스·스트랩·조명·보는 방향을 골라 three.js 3D 시계의 색과 재질이 부드럽게 바뀌게 하는 화면입니다. 선택은 주소(?dial=…)와 Jotai atom에 담아 새로고침·링크 공유에도 같은 조합이 유지됩니다.

import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import {
  Suspense,
  ViewTransition,
  lazy,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  CASE_IDS,
  CASES,
  type CaseId,
  DIAL_IDS,
  DIALS,
  type DialId,
  LIGHT_IDS,
  LIGHTS,
  type LightId,
  STRAP_IDS,
  STRAPS,
  type StrapId,
  type WatchConfig,
} from '@/entities/watch'
import { useMotion } from '@/shared/lib/motion'
import { useInView } from '@/shared/lib/viewport'
import { ErrorBoundary } from '@/shared/ui/error-boundary'
import { type WatchView, shareUrl } from '../../model/config-url'
import {
  chronoAtom,
  chronoMessageAtom,
  isChronoRunning,
  normalizeConfigUrlAtom,
  pressPusherAtom,
  watchConfigAtom,
  watchViewAtom,
} from '../../model/configurator'
import { useMaxDpr } from '../../model/tuning'
import { SectionHead } from '../SectionHead'
import { ChronoControls } from './ChronoControls'
import styles from './Colors.module.css'
import { type Option, OptionGroup } from './OptionGroup'
import { ShareLink } from './ShareLink'

// lazy: 3D 시계(three.js)는 별도 파일로 쪼개 화면 가까이 왔을 때 내려받습니다. 첫 화면 용량이 줄어듭니다.
const WatchStage = lazy(() => import('./WatchStage'))

// 선택지 → 라디오 견본 데이터: id 목록에서 이름과 견본 색(두 색이면 반씩)을 만듭니다.
const DIAL_OPTIONS: readonly Option<DialId>[] = DIAL_IDS.map((id) => ({
  id,
  name: DIALS[id].name,
  swatch: [DIALS[id].base, DIALS[id].print],
}))

const CASE_OPTIONS: readonly Option<CaseId>[] = CASE_IDS.map((id) => ({
  id,
  name: CASES[id].name,
  swatch: [CASES[id].color],
}))

const STRAP_OPTIONS: readonly Option<StrapId>[] = STRAP_IDS.map((id) => ({
  id,
  name: STRAPS[id].name,
  swatch: [STRAPS[id].color],
}))

// 조명 견본 색(밝은 쪽·어두운 쪽)
const LIGHT_SWATCH: Record<LightId, readonly [string, string]> = {
  studio: ['#f4f1ea', '#8c8f96'],
  sunset: ['#ffb27a', '#b3203a'],
  night: ['#0d1420', '#9dffbf'],
}
const LIGHT_OPTIONS: readonly Option<LightId>[] = LIGHT_IDS.map((id) => ({
  id,
  name: LIGHTS[id].name,
  swatch: LIGHT_SWATCH[id],
}))

// 보는 방향 선택지(견본 색 없음)
const VIEW_OPTIONS: readonly Option<WatchView>[] = [
  { id: 'front', name: '앞면' },
  { id: 'side', name: '옆면' },
  { id: 'back', name: '뒷면' },
]

// 선택한 조합을 한 문장으로 설명합니다. 3D 캔버스의 이름과 화면 안내에 같은 글을 씁니다.
export function describeConfig(config: WatchConfig): string {
  return `${DIALS[config.dial].name} 문자판, ${CASES[config.case].name} 케이스, ${STRAPS[config.strap].name}, ${LIGHTS[config.light].name} 조명`
}

/** 팔레트를 고르면 3D 시계의 색·재질·조명이 lerp로 부드럽게 바뀝니다. */
// 구성기 구간 본체
export function Colors() {
  // 조합은 주소(?dial=…&view=…)에서 읽고, 고르면 주소에 담습니다. (새로고침하거나 주소를 복사해도 같은 조합, 기록은 늘리지 않음)
  // atom 읽기+쓰기 훅: useAtom은 [값, 쓰는 함수]를 돌려줍니다. 쓰면 주소가 바뀌고 모든 구독자가 다시 그려집니다.
  const [config, setConfig] = useAtom(watchConfigAtom)
  const [view, setView] = useAtom(watchViewAtom)
  const normalizeUrl = useSetAtom(normalizeConfigUrlAtom)
  const stageRef = useRef<HTMLDivElement>(null)
  // near: 3D 시계를 받기 시작할 시점(화면 600px 앞)에 한 번 true. visible: 지금 실제로 보이는지(안 보이면 3D 그리기를 멈춤).
  const near = useInView(stageRef, { rootMargin: '600px 0px', once: true })
  const visible = useInView(stageRef)
  const { paused } = useMotion()
  const maxDpr = useMaxDpr()
  // 3D 상태: 불러오는 중 → 준비됨 또는 오류(안내 문구 선택에 씀)
  const [stage, setStage] = useState<'loading' | 'ready' | 'error'>('loading')
  const summary = describeConfig(config)
  // 견본(라디오)은 바로 바뀌고, 설명 문구는 한 박자 뒤 낮은 우선순위로 바뀝니다.
  // useDeferredValue가 만든 갱신은 <ViewTransition>이 교차 페이드로 바꿔 줍니다.
  const shownSummary = useDeferredValue(summary)
  const lightHint = useDeferredValue(LIGHTS[config.light].description)
  const viewName = VIEW_OPTIONS.find((option) => option.id === view)?.name

  // 항목별 선택 함수를 만드는 도우미: set('dial')은 문자판 값을 받아 조합의 그 항목만 바꿉니다.
  const set =
    <K extends keyof WatchConfig>(key: K) =>
    (value: WatchConfig[K]) =>
      setConfig({ [key]: value })

  // 처음 열 때 기본값·모르는 값은 주소에서 뺍니다.
  useEffect(() => {
    normalizeUrl()
  }, [normalizeUrl])

  // 크로노그래프 상태는 Canvas 안의 시계와 같은 store에서 읽습니다.
  const chrono = useAtomValue(chronoAtom)
  const chronoMessage = useAtomValue(chronoMessageAtom)
  const pressPusher = useSetAtom(pressPusherAtom)
  const chronoRunning = isChronoRunning(chrono, paused)

  return (
    <section
      id="colors"
      className={styles.colors}
      data-theme="dark"
      aria-labelledby="colors-title"
    >
      <SectionHead
        id="colors-title"
        className={styles.head}
        eyebrow="03 · Colors"
        title="문자판부터 조명까지, 나만의 조합"
        lead="견본을 고르면 three.js로 그린 시계의 색·거칠기·야광이 바로 이어서 바뀝니다. 마우스를 움직이면 시계가 따라 기울어집니다."
      />
      {/* 3D 시계 무대와 안내 문구 */}
      <div className={styles.stageWrap}>
        {/* 3D 캔버스: role="img"와 이름으로 현재 조합을 글로 알립니다. data-light는 CSS가 무대 배경을 조명에 맞추는 데 씁니다. */}
        <div
          ref={stageRef}
          className={styles.stage}
          data-light={config.light}
          role="img"
          aria-label={`${summary}의 A-01 (${viewName})`}
        >
          {/* 가까이 왔을 때만 3D를 받고, 오류가 나도 페이지가 계속 보이도록 ErrorBoundary로 감쌉니다(Suspense는 내려받는 동안의 대기). */}
          {near ? (
            <ErrorBoundary fallback={null} onError={() => setStage('error')}>
              <Suspense fallback={null}>
                <WatchStage
                  active={visible}
                  paused={paused}
                  maxDpr={maxDpr}
                  onReady={() => setStage('ready')}
                />
              </Suspense>
            </ErrorBoundary>
          ) : null}
        </div>
        {/* role="img" 안의 글은 읽히지 않으므로 불러오는 중·실패 안내는 바깥의 상태 영역에 둡니다.
            (영역은 처음부터 두고 글만 바꿔야 화면 낭독기가 읽습니다) */}
        <p className={styles.stageNote} role="status">
          {!near || stage === 'ready'
            ? ''
            : stage === 'error'
              ? '이 브라우저에서는 3D 모델을 그리지 못했습니다. 아래 견본을 고르면 조합 설명은 그대로 바뀝니다.'
              : '3D 모델을 불러오는 중…'}
        </p>
      </div>
      {/* 선택 컨트롤들: 네이티브 라디오 묶음 다섯 개와 크로노그래프 푸셔, 설명 문구, 공유 링크 */}
      <div className={styles.controls}>
        <OptionGroup
          legend="문자판"
          name="dial"
          options={DIAL_OPTIONS}
          value={config.dial}
          onChange={set('dial')}
        />
        <OptionGroup
          legend="케이스"
          name="case"
          options={CASE_OPTIONS}
          value={config.case}
          onChange={set('case')}
        />
        <OptionGroup
          legend="스트랩"
          name="strap"
          options={STRAP_OPTIONS}
          value={config.strap}
          onChange={set('strap')}
        />
        <OptionGroup
          legend="조명"
          name="light"
          options={LIGHT_OPTIONS}
          value={config.light}
          onChange={set('light')}
        />
        <OptionGroup
          legend="보는 방향"
          name="view"
          options={VIEW_OPTIONS}
          value={view}
          onChange={setView}
        />
        {/* 6시 크로노그래프 푸셔 두 개(시작·정지, 초기화) */}
        <ChronoControls
          running={chronoRunning}
          onStartStop={() => pressPusher({ pusher: 'startStop', paused })}
          onReset={() => pressPusher({ pusher: 'reset', paused })}
          message={chronoMessage}
        />
        {/* ViewTransition: 설명 문구가 바뀔 때 교차 페이드로 부드럽게 전환합니다(React의 화면 전환 API). */}
        <ViewTransition>
          <p className={styles.summary} role="status">
            {shownSummary}
          </p>
        </ViewTransition>
        <ViewTransition>
          <p className={styles.hint}>{lightHint}</p>
        </ViewTransition>
        {/* 지금 조합을 여는 주소 복사 버튼 */}
        <ShareLink url={shareUrl(window.location, config, view)} />
      </div>
    </section>
  )
}
