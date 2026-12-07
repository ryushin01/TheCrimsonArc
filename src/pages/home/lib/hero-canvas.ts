// 첫 화면 히어로 캔버스(빛 덩어리·꼬리·제목)를 만들어 붙이는 메인 스레드 쪽 제어 코드입니다. 그리기 자체는 hero-renderer.ts가 하고, 여기서는 '어디서 그릴지'(Worker 또는 메인)를 정하고 크기·마우스·진행률·표시 여부 같은 이벤트를 전달합니다.
// 같은 메시지(HeroMessage)를 Worker와 메인 렌더러가 똑같이 처리하므로, Worker가 실패해도 메인 스레드로 바꿔 끼울 수 있습니다.

import {
  type CanvasSize,
  createFrameLoop,
  FpsMeter,
  getDpr,
  observeCanvasSize,
} from '@/shared/lib/canvas'
import { loadStore } from '../model/load-store'
import { tuning, tuningEvents } from '../model/tuning'
import {
  type HeroMessage,
  type HeroReply,
  HeroRenderer,
  applyHeroMessage,
  heroCenter,
  paintTitle,
} from './hero-renderer'

// 제목 글꼴: 대체 글꼴(Arial Narrow)까지 적어 글꼴이 늦어도 깨지지 않게 합니다.
const TITLE_FONT = '"Electrolize", "Arial Narrow", sans-serif'

// 첫 화면 캔버스를 어디서 그리는지와 그 FPS. 디버그 패널이 읽습니다.
/** 첫 화면 캔버스를 어디서 그리는지와 그 FPS. 디버그 패널이 읽습니다. */
export const heroRuntime = {
  mode: 'none' as 'worker' | 'main' | 'none',
  /** 화면 밖이라 그리기를 쉬는 중인지 */
  resting: false,
  fps: new FpsMeter(),
}

// Worker로 보내는 메시지(init은 따로 보내므로 제외)
type Outgoing = Exclude<HeroMessage, { type: 'init' }>

// 돌려주는 제어기: 움직임 멈춤 전달과 정리
export interface HeroCanvasController {
  setPaused(paused: boolean): void
  dispose(): void
}

// OffscreenCanvas와 Worker를 모두 쓸 수 있는 브라우저인지
function supportsOffscreen(canvas: HTMLCanvasElement): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof canvas.transferControlToOffscreen === 'function'
  )
}

// 렌더러로 메시지를 보내는 통로: Worker든 메인이든 같은 모양입니다.
interface Channel {
  send(message: Outgoing, transfer?: Transferable[]): void
  stop(): void
}

// 화면 장식이라 스크린 리더에서는 숨깁니다(aria-hidden).
function createCanvas(className: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.className = className
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}

/**
 * host 안에 첫 화면 캔버스를 만들고 그리기를 시작합니다.
 * OffscreenCanvas를 쓸 수 있으면 Worker로 넘기고, 아니면 같은 렌더러를 메인 스레드에서 돌립니다.
 * Worker가 뜨지 못하면(스크립트를 못 받거나 실행 오류) 새 캔버스를 만들어 메인 스레드로 넘어갑니다.
 * transferControlToOffscreen()은 캔버스마다 한 번만 부를 수 있으므로 캔버스를 여기서 새로 만듭니다.
 * (StrictMode가 effect를 두 번 실행해도 안전합니다)
 */
export function mountHeroCanvas(
  host: HTMLElement,
  className: string,
  { paused }: { paused: boolean },
): HeroCanvasController {
  // 캔버스는 여기서 직접 만들어 host 맨 앞에 붙입니다. 상태 변수들은 클로저로 함수들이 공유합니다.
  let canvas = createCanvas(className)
  host.prepend(canvas)
  let pausedNow = paused
  let visibleNow = true
  let disposed = false
  let channel: Channel | null = null

  // 처음 크기: 캔버스 요소의 지금 크기와 기기 배율(상한 적용)
  const rect = canvas.getBoundingClientRect()
  let size: CanvasSize = {
    width: Math.max(1, rect.width),
    height: Math.max(1, rect.height),
    dpr: getDpr(tuning.render.maxDpr),
  }
  const send = (message: Outgoing, transfer?: Transferable[]) =>
    channel?.send(message, transfer)

  // 메인 스레드에서 그리는 통로: 같은 HeroRenderer를 직접 돌립니다.
  const startMain = (target: HTMLCanvasElement): Channel | null => {
    const context = target.getContext('2d')
    if (!context) return null
    const renderer = new HeroRenderer(target, context, () =>
      document.createElement('canvas'),
    )
    renderer.setSettings(tuning.hero)
    renderer.setPaused(pausedNow)
    renderer.resize(size.width, size.height, size.dpr)
    const { progress, done } = loadStore.get()
    renderer.setProgress(progress, done)
    const loop = createFrameLoop((dt, now) => {
      renderer.frame(dt)
      heroRuntime.fps.tick(now)
    })
    // 화면 밖에서 시작하면(예: 스크롤한 뒤 Worker가 실패해 넘어온 경우) 보일 때까지 루프를 켜지 않습니다.
    if (visibleNow) loop.start()
    heroRuntime.mode = 'main'
    return {
      send(message) {
        if (message.type === 'visible') {
          if (message.visible) loop.start()
          else loop.stop()
          return
        }
        applyHeroMessage(renderer, message)
      },
      stop: () => loop.stop(),
    }
  }

  // Worker에서 그리는 통로: 캔버스 제어권을 OffscreenCanvas로 넘기고(transfer), 초기 설정을 init 메시지로 보냅니다.
  const startWorker = (target: HTMLCanvasElement): Channel => {
    const worker = new Worker(new URL('./hero.worker.ts', import.meta.url), {
      type: 'module',
    })
    // transferControlToOffscreen: 이 캔버스는 이제 Worker만 그릴 수 있고 메인에서는 못 건드립니다(캔버스마다 한 번만 가능).
    const offscreen = target.transferControlToOffscreen()
    const init: HeroMessage = {
      type: 'init',
      canvas: offscreen,
      ...size,
      settings: { ...tuning.hero },
      paused: pausedNow,
    }
    worker.postMessage(init, [offscreen])
    // Worker가 보낸 FPS를 디버그 패널용 측정기에 담습니다.
    worker.onmessage = (event: MessageEvent<HeroReply>) => {
      if (event.data.type === 'fps') {
        heroRuntime.fps.push(event.data.fps, event.data.worstMs)
      }
    }
    // Worker를 못 띄우거나 실행 오류가 나면 메인 스레드로 넘어갑니다.
    worker.onerror = (event) => {
      event.preventDefault()
      fallBackToMain()
    }
    heroRuntime.mode = 'worker'
    return {
      send: (message, transfer = []) => worker.postMessage(message, transfer),
      stop: () => worker.terminate(),
    }
  }

  // 큰 제목은 글꼴이 준비된 뒤 메인 스레드에서 그려 ImageBitmap으로 넘깁니다.
  let titleTimer = 0
  let titleToken = 0
  // 제목 이미지 만들기: 글꼴이 준비된 뒤 보조 캔버스에 그려 ImageBitmap으로 만들어 소유권째 넘깁니다. token은 크기가 연달아 바뀔 때 오래된 요청을 버리는 번호입니다.
  const makeTitle = async (target: CanvasSize, token: number) => {
    if (typeof createImageBitmap !== 'function') return
    try {
      await document.fonts?.load(`700 100px ${TITLE_FONT}`)
    } catch {
      // 글꼴을 못 받아도 대체 글꼴로 그립니다.
    }
    if (disposed || token !== titleToken) return
    const buffer = document.createElement('canvas')
    buffer.width = Math.max(1, Math.round(target.width * target.dpr))
    buffer.height = Math.max(1, Math.round(target.height * target.dpr))
    const context = buffer.getContext('2d')
    if (!context) return
    context.scale(target.dpr, target.dpr)
    paintTitle(context, target.width, target.height, TITLE_FONT)
    const bitmap = await createImageBitmap(buffer)
    if (disposed || token !== titleToken) {
      bitmap.close()
      return
    }
    send({ type: 'title', bitmap }, [bitmap])
  }
  // 크기가 바뀌는 동안은 120ms 기다렸다가(디바운스) 한 번만 다시 만듭니다.
  const scheduleTitle = (target: CanvasSize) => {
    window.clearTimeout(titleTimer)
    const token = ++titleToken
    titleTimer = window.setTimeout(() => void makeTitle(target, token), 120)
  }

  // 캔버스는 hero의 여백(padding)까지 덮으므로 hero가 아니라 캔버스 자신의 크기를 잽니다.
  // 캔버스는 hero의 여백(padding)까지 덮으므로 hero가 아니라 캔버스 자신의 크기를 잽니다.
  const watchSize = (target: HTMLCanvasElement) =>
    observeCanvasSize(
      target,
      (next) => {
        size = next
        send({ type: 'resize', ...next })
        scheduleTitle(next)
      },
      () => tuning.render.maxDpr,
    )

  // Worker를 쓸 수 있으면 Worker, 아니면 메인으로 시작합니다. 둘 다 안 되면(2D 컨텍스트 없음) 아무것도 하지 않는 제어기를 돌려줍니다.
  channel = supportsOffscreen(canvas) ? startWorker(canvas) : startMain(canvas)
  if (!channel) {
    canvas.remove()
    return { setPaused() {}, dispose() {} }
  }
  let stopResize = watchSize(canvas)

  function fallBackToMain() {
    if (disposed || heroRuntime.mode === 'main') return
    channel?.stop()
    // 넘겨준 캔버스는 다시 쓸 수 없으므로 새 캔버스로 바꿔 끼웁니다.
    const replacement = createCanvas(className)
    canvas.replaceWith(replacement)
    canvas = replacement
    stopResize()
    channel = startMain(replacement)
    stopResize = watchSize(replacement)
    scheduleTitle(size)
  }

  // 로딩 진행률 저장소를 구독해 렌더러에 전달합니다.
  const sendProgress = () => {
    const { progress, done } = loadStore.get()
    send({ type: 'progress', progress, done })
  }
  sendProgress()
  const stopLoad = loadStore.subscribe(sendProgress)

  // 디버그 패널에서 값이 바뀌면 렌더러 설정을 다시 보내고 크기를 다시 맞춥니다.
  const stopTuning = tuningEvents.subscribe(() => {
    send({ type: 'settings', settings: { ...tuning.hero } })
    stopResize.refresh()
  })

  // 빛이 아래쪽 본문 글자 뒤로 내려가 대비를 떨어뜨리지 않도록 높이를 제한합니다.
  const onPointerMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const { portrait } = heroCenter(box.width, box.height)
    const maxY = box.height * (portrait ? 0.56 : 0.64)
    send({
      type: 'pointer',
      x: event.clientX - box.left,
      y: Math.min(maxY, event.clientY - box.top),
      active: true,
    })
  }
  const onPointerLeave = () =>
    send({ type: 'pointer', x: 0, y: 0, active: false })
  // AbortController: 리스너를 한꺼번에 떼는 현대적 방식. passive: true는 스크롤을 막지 않겠다는 약속입니다.
  const listeners = new AbortController()
  const { signal } = listeners
  host.addEventListener('pointermove', onPointerMove, { passive: true, signal })
  host.addEventListener('pointerleave', onPointerLeave, { signal })
  host.addEventListener('pointercancel', onPointerLeave, { signal })

  // 화면에 보이는 동안만 그립니다(안 보이면 루프를 멈춰 배터리 절약).
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry) return
    visibleNow = entry.isIntersecting
    heroRuntime.resting = !entry.isIntersecting
    if (heroRuntime.resting) heroRuntime.fps.push(0)
    send({ type: 'visible', visible: entry.isIntersecting })
  })
  visibility.observe(host)

  // 돌려주는 제어기: 움직임 멈춤을 전달하고, 정리할 때는 모든 구독·리스너·Worker·캔버스를 치웁니다.
  return {
    setPaused(next) {
      pausedNow = next
      send({ type: 'paused', paused: next })
    },
    dispose() {
      disposed = true
      window.clearTimeout(titleTimer)
      stopResize()
      stopLoad()
      stopTuning()
      visibility.disconnect()
      listeners.abort()
      channel?.stop()
      canvas.remove()
      heroRuntime.mode = 'none'
    },
  }
}
