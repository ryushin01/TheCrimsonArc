// 캔버스를 화면 크기와 기기 배율(DPR)에 맞추는 도구 모음입니다.
// 캔버스는 CSS 크기(보이는 크기)와 실제 픽셀 수(canvas.width/height)가 따로 있습니다.
// 레티나 화면(DPR 2)에서 픽셀 수를 CSS 크기와 같게 두면 한 픽셀이 두 배로 늘어나 흐릿해지므로, 픽셀 수 = CSS 크기 × DPR로 맞춥니다.

/** 캔버스를 그릴 CSS 크기(px)와 기기 배율(DPR) */
export interface CanvasSize {
  width: number
  height: number
  dpr: number
}

// HTMLCanvasElement(화면의 캔버스)와 OffscreenCanvas(Worker에서 쓰는 캔버스)를 함께 받기 위한 유니온 타입
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas
type AnyContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** 기기 배율(DPR). 3배 화면도 2배로 자르는 까닭: 픽셀 수만 2.25배 늘고 눈에 띄는 차이는 작아서입니다. */
export function getDpr(max = 2): number {
  // 서버(SSR)·Worker처럼 window가 없는 곳에서는 1로 봅니다. `|| 1`은 0·undefined를 막습니다.
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  return Math.min(max, Math.max(1, dpr))
}

/**
 * 캔버스의 실제 픽셀 수를 CSS 크기 × 배율로 맞추고, 그리기 좌표는 CSS px로 쓰도록 ctx.scale을 겁니다.
 * 크기가 바뀔 때마다 scale만 다시 부르면 배율이 곱해져(2 → 4 → 8) 그림이 커지므로 setTransform으로 먼저 되돌립니다.
 */
export function fitCanvas(
  canvas: AnyCanvas,
  context: AnyContext2D,
  // 매개변수 자리의 구조 분해: 객체에서 width·height·dpr만 꺼내 바로 변수로 씁니다.
  { width, height, dpr }: CanvasSize,
): void {
  // 최소 1픽셀: 0이면 캔버스를 만들 수 없고 그리기 함수가 오류를 냅니다.
  const pixelWidth = Math.max(1, Math.round(width * dpr))
  const pixelHeight = Math.max(1, Math.round(height * dpr))
  // canvas.width는 같은 값을 다시 넣어도 그림이 지워지므로 달라졌을 때만 바꿉니다.
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight
  // 변환 행렬을 기본값(배율 1, 이동 0)으로 되돌린 뒤 배율을 겁니다.
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.scale(dpr, dpr)
}

/**
 * observeCanvasSize가 돌려주는 정리 함수. 부르면 관찰을 멈추고, refresh()는 배율 상한이 바뀌었을 때 다시 알립니다.
 * 함수에 속성을 붙인 모양이라 `&`(교차 타입)로 '함수이면서 refresh를 가진 것'을 적습니다.
 */
export type CanvasSizeObserver = (() => void) & { refresh(): void }

/**
 * 요소의 CSS 크기와 기기 배율이 바뀔 때마다 onResize로 알려 줍니다. 같은 크기·배율이면 다시 알리지 않습니다.
 * 창을 다른 배율의 모니터로 옮기면 크기는 그대로여도 배율이 바뀌므로 resolution 미디어 쿼리도 함께 지켜봅니다.
 */
export function observeCanvasSize(
  element: Element,
  onResize: (size: CanvasSize) => void,
  // maxDpr은 숫자나 '그때그때 읽는 함수'를 받습니다. (디버그 패널에서 배율 상한을 바꾸면 함수로 새 값을 읽음)
  maxDpr: number | (() => number) = 2,
): CanvasSizeObserver {
  let width = 0
  let height = 0
  // 지난번에 알린 '크기@배율'. 같은 값이면 알리지 않아 쓸데없는 다시 그리기를 막습니다.
  let lastKey = ''
  // 정리한 뒤 늦게 도착한 알림을 무시하기 위한 깃발
  let disposed = false
  const readMax = () => (typeof maxDpr === 'function' ? maxDpr() : maxDpr)
  const emit = () => {
    // 아직 크기가 0이면(숨겨진 요소) 알리지 않습니다.
    if (disposed || width === 0 || height === 0) return
    const dpr = getDpr(readMax())
    const key = `${width}x${height}@${dpr}`
    if (key === lastKey) return
    lastKey = key
    onResize({ width, height, dpr })
  }

  // ResizeObserver: 요소 크기가 바뀔 때 알려 주는 브라우저 API. 창 resize 이벤트와 달리 요소 하나만 봅니다.
  // `([entry])`는 배열 구조 분해로 첫 항목만 꺼냅니다.
  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    width = entry.contentRect.width
    height = entry.contentRect.height
    emit()
  })
  observer.observe(element)
  // ResizeObserver의 첫 알림을 기다리지 않고 지금 크기로 한 번 바로 알려 첫 프레임부터 맞는 크기로 그립니다.
  const rect = element.getBoundingClientRect()
  width = rect.width
  height = rect.height
  emit()

  // 지금 배율에 딱 맞는 미디어 쿼리 하나를 지켜보다가, 배율이 바뀌면(쿼리가 더는 맞지 않으면) 새 배율로 다시 겁니다.
  let media: MediaQueryList | null = null
  const onDprChange = () => {
    // 지난 배율의 쿼리는 떼고 새 배율로 다시 겁니다.
    media?.removeEventListener('change', onDprChange)
    watchDpr()
    emit()
  }
  const watchDpr = () => {
    // matchMedia가 없는 환경(일부 테스트)에서는 배율 변화를 보지 않습니다.
    if (disposed || typeof window.matchMedia !== 'function') return
    media = window.matchMedia(
      `(resolution: ${window.devicePixelRatio || 1}dppx)`,
    )
    media.addEventListener('change', onDprChange)
  }
  watchDpr()

  const dispose = () => {
    disposed = true
    observer.disconnect()
    media?.removeEventListener('change', onDprChange)
  }
  // Object.assign으로 정리 함수에 refresh 속성을 붙여 돌려줍니다.
  return Object.assign(dispose, { refresh: emit })
}
