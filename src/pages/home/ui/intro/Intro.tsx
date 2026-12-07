// 첫 화면 진입 인트로(조디악 다이얼) 컴포넌트입니다. 네이티브 <dialog>를 showModal()로 열어 뒤 페이지를 비활성화(inert)하고, 열두 가지 시계 조합이 궤도를 돌다가 '입장하기'·스크롤·누르기로 다가오며 열립니다.
// 단계(phase): waiting(글꼴 로딩 뒤에서 대기) → open(다이얼이 돌며 대기) → entering(들어가는 연출) → 닫힘(onDone).

import {
  type CSSProperties,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  LINEUP,
  LINEUP_IMAGE_SIZE,
  lineupImageUrl,
  lineupLabel,
} from '@/entities/watch'
import { whenFontsSettled } from '@/shared/lib/fonts'
import { Button } from '@/shared/ui/button'
import { markIntroSeen } from '../../lib/intro'
import styles from './Intro.module.css'
import { DialOrbit, DialRing, DialSky } from './ZodiacDial'

/**
 * 들어가기 연출(다이얼이 돌며 다가오고 가운데가 열려 첫 화면이 드러남)이 끝나 인트로를 닫기까지의 시간(ms).
 * Intro.module.css의 intro-stage-out·intro-open과 맞춥니다.
 */
export const INTRO_ENTER_MS = 1500
/** 이만큼(px) 아래로 휠을 굴리거나 화면을 위로 밀면 들어갑니다. */
// 이 값들은 입력 감도와 트랙패드 관성 입력을 막는 시간입니다.
const SWIPE_PX = 36
/** 닫힌 뒤 이어지던 입력이 이만큼(ms) 끊기면 다시 스크롤할 수 있습니다. */
const TRAILING_QUIET_MS = 250
/** 입력이 계속 이어져도 이 시간(ms)이 지나면 놓아줍니다. */
const TRAILING_MAX_MS = 1200
// 스크롤 동작을 일으키는 키 목록(관성 입력 막기에서 반복 입력만 걸러 냅니다)
const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  ' ',
  'Home',
  'End',
])

/** waiting: 글꼴 로딩 화면 뒤에서 기다림, open: 다이얼이 돌며 기다림, entering: 들어가는 중 */
type Phase = 'waiting' | 'open' | 'entering'

// 이미지가 다 받아졌을 때 data-loaded를 켜 CSS가 서서히 나타나게 합니다.
function showLoaded(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.dataset.loaded = 'true'
}

/**
 * 인트로가 닫힌 뒤에도 이어지는 트랙패드 관성 휠과 누르고 있던 키의 반복 입력이 첫 화면을 내리지 않게,
 * 입력이 잠깐 끊길 때까지(최대 1.2초) 막습니다. 새로 누른 키와 Ctrl+휠(확대)은 막지 않습니다.
 * 컴포넌트가 사라진 뒤에도 잠깐 남아야 하므로 window에 직접 붙였다가 스스로 뗍니다. 한 번에 하나만 둡니다.
 */
/** 지금 붙어 있는 '남은 입력 막기'를 떼는 함수 (없으면 null) */
let releaseTrailingInput: (() => void) | null = null

// 관성 입력 막기: window에 캡처 단계로 붙여 lenis보다 먼저 가로채고, 입력이 250ms 끊기거나 1.2초가 지나면 스스로 떼어 놓습니다.
function absorbTrailingInput(): void {
  releaseTrailingInput?.()
  let quiet = 0
  let limit = 0
  const listeners = new AbortController()
  const stop = () => {
    window.clearTimeout(quiet)
    window.clearTimeout(limit)
    listeners.abort()
    if (releaseTrailingInput === stop) releaseTrailingInput = null
  }
  const extend = () => {
    window.clearTimeout(quiet)
    quiet = window.setTimeout(stop, TRAILING_QUIET_MS)
  }
  // 부드러운 스크롤(lenis)도 window에서 듣기 때문에, 캡처 단계에서 전파까지 멈춥니다.
  const block = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    extend()
  }
  function onWheel(event: WheelEvent) {
    if (!event.ctrlKey) block(event)
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.repeat && SCROLL_KEYS.has(event.key)) block(event)
  }
  window.addEventListener('wheel', onWheel, {
    capture: true,
    passive: false,
    signal: listeners.signal,
  })
  window.addEventListener('keydown', onKeyDown, {
    capture: true,
    signal: listeners.signal,
  })
  limit = window.setTimeout(stop, TRAILING_MAX_MS)
  releaseTrailingInput = stop
  extend()
}

export interface IntroProps {
  /** 인트로가 닫힌 뒤(들어가기를 마쳤거나 Esc로 건너뜀) 부릅니다. */
  onDone: () => void
}

/**
 * 첫 화면 인트로: 조디악 다이얼 궤도에서 A-01 열두 조합이 공전하다가,
 * '입장하기'·스크롤·화면 누르기로 다이얼이 돌며 다가오고 가운데가 원형으로 열리며 첫 화면이 드러납니다.
 * 네이티브 <dialog>의 showModal()로 열어 뒤 페이지는 비활성이고, Esc로 바로 건너뜁니다.
 * 닫히면 초점은 문서 처음으로 돌아가 다음 Tab이 '본문 바로가기'부터 시작합니다.
 */
// 인트로 컴포넌트
export function Intro({ onDone }: IntroProps) {
  // dialog 요소와 단계 상태. phaseRef는 이벤트 리스너(오래 사는 함수)가 최신 단계를 읽도록 같은 값을 ref에도 둡니다.
  const ref = useRef<HTMLDialogElement>(null)
  const [phase, setPhase] = useState<Phase>('waiting')
  const phaseRef = useRef<Phase>('waiting')
  // useId: 제목·설명 id를 만들어 dialog의 aria-labelledby·aria-describedby로 연결합니다.
  const titleId = useId()
  const leadId = useId()

  // 단계를 바꿉니다(state와 ref를 함께).
  const moveTo = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  // 닫히면(들어가기를 마쳤거나 Esc로 건너뜀, 또는 열 수 없을 때) 한 번만 첫 화면을 돌려줍니다.
  const doneRef = useRef(false)
  // useEffectEvent: 최신 onDone을 부르되 이펙트를 다시 실행시키지 않습니다. 닫히는 신호가 여러 경로(Esc·연출 끝·열기 실패)로 와도 한 번만 처리합니다.
  const done = useEffectEvent(() => {
    if (doneRef.current) return
    doneRef.current = true
    delete document.documentElement.dataset.intro
    absorbTrailingInput()
    onDone()
  })

  // 글꼴 로딩 화면이 사라지는 바로 그 작업 안에서 열어, 사이에 첫 화면이 비치지 않게 합니다.
  // (whenFontsSettled는 로딩 화면을 없애는 작업의 마이크로태스크에서 끝납니다.)
  // useLayoutEffect: 화면이 그려지기 전에 실행됩니다. 글꼴 로딩 화면이 사라지는 순간 같은 작업 안에서 dialog를 열어 사이에 첫 화면이 비치지 않게 합니다.
  useLayoutEffect(() => {
    // 새로 열리는 인트로에는 지난번 닫힐 때 붙인 '남은 입력 막기'가 필요 없습니다.
    releaseTrailingInput?.()
    const root = document.documentElement
    root.dataset.intro = 'pending'
    let active = true
    // 글꼴이 준비되면 열고, 첫 입력 칸([data-autofocus] = 입장 버튼)으로 초점을 옮깁니다.
    void whenFontsSettled().then(() => {
      const dialog = ref.current
      if (!active || !dialog) return
      if (!dialog.open) {
        try {
          dialog.showModal()
        } catch {
          // <dialog>를 열 수 없는 브라우저(showModal이 없음)에서는 인트로 없이 첫 화면을 돌려줍니다.
          done()
          return
        }
      }
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
      root.dataset.intro = 'open'
      markIntroSeen()
      moveTo('open')
    })
    return () => {
      active = false
      delete root.dataset.intro
    }
  }, [moveTo])

  // 들어가기: 열린 상태일 때만 시작합니다(중복 호출 방지).
  const enter = useCallback(() => {
    if (phaseRef.current === 'open') moveTo('entering')
  }, [moveTo])

  // 들어가기 연출이 끝나면 닫습니다.
  useEffect(() => {
    if (phase !== 'entering') return
    const timer = window.setTimeout(() => ref.current?.close(), INTRO_ENTER_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  // 브라우저는 닫는 즉시 open 속성을 빼지만 close 이벤트는 다음 렌더링 뒤에야 보내서,
  // 렌더링이 느린 기기에서는 그동안(수 초) 스크롤이 잠겨 있었습니다. 그래서 open 속성이 빠지는 순간을 지켜보고,
  // 뒤늦게 온 close 이벤트는 done이 한 번만 처리합니다.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const onClosed = () => {
      if (!dialog.open) done()
    }
    const observer = new MutationObserver(onClosed)
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] })
    const controller = new AbortController()
    dialog.addEventListener('close', onClosed, { signal: controller.signal })
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [])

  // 입장 입력들: 휠(Ctrl+휠은 확대라 제외), 위로 밀기(터치), 아래 화살표·Page Down, 화면 누르기. 모두 AbortController 하나로 정리합니다.
  // 버튼 말고도 휠을 아래로 굴리거나, 화면을 위로 밀거나, 아래 화살표·Page Down을 누르거나, 화면을 눌러도 들어갑니다.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    let wheel = 0
    let touchY: number | null = null
    // 핀치로 확대한 상태인지(visualViewport 배율). 확대한 채 옮기는 손짓은 입장으로 보지 않습니다.
    const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01
    const onWheel = (event: WheelEvent) => {
      // Ctrl+휠·트랙패드 핀치는 확대이므로 막지도, 들어가기로 보지도 않습니다.
      if (event.ctrlKey) return
      event.preventDefault()
      wheel = Math.max(0, wheel + event.deltaY)
      if (wheel > SWIPE_PX) enter()
    }
    // 두 손가락(핀치 확대)이나 확대한 화면을 옮기는 손짓은 위로 밀기로 보지 않습니다.
    const onTouchStart = (event: TouchEvent) => {
      const touch =
        event.touches.length === 1 && !zoomed() ? event.touches[0] : undefined
      touchY = touch?.clientY ?? null
    }
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches.length === 1 ? event.touches[0] : undefined
      if (touchY === null || !touch) {
        touchY = null
        return
      }
      if (touchY - touch.clientY > SWIPE_PX) enter()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault()
        enter()
      }
    }
    const controller = new AbortController()
    const { signal } = controller
    dialog.addEventListener('wheel', onWheel, { passive: false, signal })
    dialog.addEventListener('touchstart', onTouchStart, {
      passive: true,
      signal,
    })
    dialog.addEventListener('touchmove', onTouchMove, { passive: true, signal })
    dialog.addEventListener('keydown', onKeyDown, { signal })
    dialog.addEventListener('click', enter, { signal })
    return () => controller.abort()
  }, [enter])

  // 글꼴(약 1MB)을 받는 동안에는 시계 이미지를 받지 않아 대역폭을 나눠 쓰지 않습니다.
  // 글꼴(약 1MB)을 받는 동안에는 시계 이미지를 받지 않아 대역폭을 나눠 쓰지 않습니다.
  const ready = phase !== 'waiting'
  // @property(CSS.registerProperty)를 모르는 브라우저는 하늘에 원형 구멍을 낼 수 없어 페이드로 걷어 냅니다.
  // @property(CSS.registerProperty)를 모르는 브라우저는 하늘에 원형 구멍을 낼 수 없어 페이드로 걷어 냅니다.
  const skyFades = typeof CSS === 'undefined' || !('registerProperty' in CSS)

  // dialog: aria-modal과 이름·설명을 달아 보조기기가 모달로 읽게 합니다. showModal()이 초점 가두기와 Esc 닫기를 브라우저가 해 줍니다.
  return (
    <dialog
      ref={ref}
      className={styles.intro}
      data-phase={phase}
      data-sky={skyFades ? 'fade' : undefined}
      data-theme="dark"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={leadId}
    >
      {/* 하늘(별) 배경: 장식이라 스크린 리더에서 숨깁니다. */}
      <div className={styles.sky} aria-hidden="true" />
      {/* 소개 글과 '입장하기' 버튼(처음 초점이 놓이는 곳) */}
      <div className={styles.copy}>
        <p className={styles.eyebrow} lang="en">
          Twelve faces · One Ash Core
        </p>
        <h2 id={titleId} className={styles.title} lang="en">
          The Crimson Arc
        </h2>
        <p id={leadId} className={styles.lead}>
          세계 최초의 특수합금 무브먼트{' '}
          <span className={styles.nowrap}>
            애쉬 코어(<span lang="en">Ash Core</span>)를
          </span>{' '}
          품은 A-01의 열두 가지 얼굴
        </p>
        <Button
          variant="crimson"
          icon="chevron-down"
          data-autofocus
          onClick={enter}
        >
          입장하기
        </Button>
      </div>
      {/* 다이얼 무대: 하늘·링·궤도 위를 도는 열두 개의 시계 이미지 */}
      <div className={styles.stage}>
        <div className={styles.dial}>
          <DialSky className={styles.heavens} />
          <DialRing className={styles.ring} />
          <div className={styles.orbit}>
            <DialOrbit className={styles.track} />
            {/* 열두 조합 목록: <picture>로 AVIF를 우선 받고 안 되면 WebP를 씁니다. 대체 텍스트는 조합 이름입니다. */}
            <ol className={styles.watches} aria-label="A-01 열두 가지 조합">
              {LINEUP.map((entry, index) => (
                <li
                  key={`${entry.dial}-${entry.case}`}
                  className={styles.watch}
                  style={{ '--i': index } as CSSProperties}
                >
                  <picture className={styles.upright}>
                    <source
                      type="image/avif"
                      srcSet={ready ? lineupImageUrl(index, 'avif') : undefined}
                    />
                    <img
                      className={styles.image}
                      src={ready ? lineupImageUrl(index, 'webp') : undefined}
                      alt={lineupLabel(entry)}
                      width={LINEUP_IMAGE_SIZE}
                      height={LINEUP_IMAGE_SIZE}
                      decoding="async"
                      fetchPriority="high"
                      onLoad={showLoaded}
                    />
                  </picture>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      {/* 입장 방법 안내 문구 */}
      <p className={styles.hint}>스크롤하거나 화면을 눌러도 들어갑니다</p>
    </dialog>
  )
}
