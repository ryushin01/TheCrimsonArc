// /editor/ 페이지: 프레임 애니메이션 편집기 소개(스크롤 연출)입니다. 뒤에 3D 무대(ArcStage)가 깔리고 앞에 섹션들이 스크롤됩니다.

import { Suspense, lazy, useEffect, useState } from 'react'
import { useMotion } from '@/shared/lib/motion'
import { pointerStore } from '@/shared/lib/pointer'
import {
  useHashLinks,
  useScrollRestoration,
  useSmoothScroll,
} from '@/shared/lib/scroll'
import { EDITOR_SECTIONS, ROUTES, sectionNav } from '@/shared/config'
import { ErrorBoundary } from '@/shared/ui/error-boundary'
import { SiteFooter } from '@/widgets/site-footer'
import { SiteHeader } from '@/widgets/site-header'
import { anchorStore } from '../model/anchors'
import { Atmosphere } from './effects/Atmosphere'
import { CursorRing } from './effects/CursorRing'
import { Grain } from './effects/Grain'
import { TuningPanel } from './effects/TuningPanel'
import styles from './EditorPage.module.css'
import { About } from './sections/About'
import { ExportShowcase } from './sections/ExportShowcase'
import { FramesShowcase } from './sections/FramesShowcase'
import { Hero } from './sections/Hero'
import { LayersShowcase } from './sections/LayersShowcase'
import { Launch } from './sections/Launch'
import { OpenShowcase } from './sections/OpenShowcase'
import { Process } from './sections/Process'
import { Specs } from './sections/Specs'

// lazy: 3D 무대(three.js)는 별도 파일로 쪼개 필요할 때 내려받습니다. 첫 화면 용량이 줄어듭니다.
const ArcStage = lazy(() => import('./stage/ArcStage'))

// 3D 무대는 첫 화면의 글자가 먼저 그려진 뒤에 받습니다.
/** 3D 무대는 첫 화면의 글자가 먼저 그려진 뒤에 받습니다. */
function useDeferredStage(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const start = () => setReady(true)
    // 브라우저가 한가할 때(requestIdleCallback) 시작합니다. 없는 브라우저(Safari)는 setTimeout으로 대신합니다.
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 1200 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(start, 300)
    return () => clearTimeout(id)
  }, [])
  return ready
}

// 페이지 조립: 부드러운 스크롤·#구간 이동·새로고침 시 위치 복원을 켭니다. '동작 줄이기'면 부드러운 효과를 끕니다.
export function EditorPage() {
  const { reduced } = useMotion()
  const stageReady = useDeferredStage()
  useSmoothScroll(!reduced)
  useHashLinks(!reduced)
  useScrollRestoration()
  // 포인터 위치 추적을 이 페이지가 쓰는 동안만 켭니다(retain이 끄는 함수를 돌려줌).
  useEffect(() => pointerStore.retain(), [])

  return (
    <>
      <SiteHeader
        page="editor"
        nav={sectionNav(EDITOR_SECTIONS)}
        cta={{ href: ROUTES.studio, label: 'Studio', title: '스튜디오' }}
        showMotionToggle
      />
      {/* 배경 효과와 3D 무대. 무대가 오류로 멈춰도 페이지는 계속 보이도록 ErrorBoundary로 감쌉니다. */}
      <Atmosphere />
      {stageReady ? (
        <ErrorBoundary onError={() => anchorStore.hideAll()}>
          <Suspense fallback={null}>
            <ArcStage />
          </Suspense>
        </ErrorBoundary>
      ) : null}
      {/* 본문 섹션들: 소개 → 과정 → 레이어 → 프레임 → 내보내기 → 열기 → 사양 → 시작 */}
      <main id="main" className={styles.main}>
        <Hero />
        <About />
        <Process />
        <LayersShowcase />
        <FramesShowcase />
        <ExportShowcase />
        <OpenShowcase />
        <Specs />
        <Launch />
      </main>
      <SiteFooter page="editor" />
      {/* 장식 효과: 필름 그레인, 마우스 따라다니는 링, ?debug 튜닝 패널 */}
      <Grain />
      <CursorRing />
      <TuningPanel />
    </>
  )
}
