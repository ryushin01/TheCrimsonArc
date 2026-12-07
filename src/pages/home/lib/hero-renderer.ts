// 첫 화면 히어로 캔버스를 실제로 그리는 렌더러입니다. DOM에 의존하지 않아 메인 스레드와 Web Worker(OffscreenCanvas)에서 같은 코드로 돕니다. 두 장면: ① 자료를 받는 동안 로딩 링 ② 다 받으면 큰 제목 안을 흐르는 빛.

import { fitCanvas } from '@/shared/lib/canvas'
import { clamp, damp } from '@/shared/lib/math'

// 메인의 <canvas>와 Worker의 OffscreenCanvas를 모두 받으려고 합쳐 부르는 타입 별칭
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas
type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Drawable = ImageBitmap | HTMLCanvasElement | OffscreenCanvas

// 디버그 패널로 바꾸는 렌더 설정 세 가지
export interface HeroSettings {
  /** 빛 덩어리가 마우스를 따라가는 빠르기 (초당 lambda) */
  follow: number
  /** 꼬리가 앞 점을 따라가는 빠르기. 작을수록 끈적하게 늘어집니다. */
  viscosity: number
  /** 빛 번짐 세기 */
  glow: number
}

/** 메인 스레드와 Worker가 주고받는 메시지 */
export type HeroMessage =
  | {
      type: 'init'
      canvas: OffscreenCanvas
      width: number
      height: number
      dpr: number
      settings: HeroSettings
      paused: boolean
    }
  | { type: 'resize'; width: number; height: number; dpr: number }
  | { type: 'progress'; progress: number; done: boolean }
  | { type: 'pointer'; x: number; y: number; active: boolean }
  | { type: 'title'; bitmap: ImageBitmap }
  | { type: 'paused'; paused: boolean }
  | { type: 'visible'; visible: boolean }
  | { type: 'settings'; settings: HeroSettings }

// Worker가 메인에 돌려주는 메시지: FPS 측정값
export type HeroReply = { type: 'fps'; fps: number; worstMs: number }

// 빛 꼬리의 점 개수와 색(공백으로 구분한 rgb 값, CSS의 `rgb(r g b / 알파)` 문법에 끼워 씁니다)
const TRAIL = 16
const CRIMSON = '210 51 80'
const EMBER = '255 122 144'

/** 로딩 링과 큰 제목이 놓이는 가운데 */
export function heroCenter(width: number, height: number) {
  const portrait = height > width * 1.1
  return { x: width / 2, y: height * (portrait ? 0.36 : 0.42), portrait }
}

/** 큰 제목 줄과 글자 크기. 넓은 화면은 한 줄, 좁은 화면은 두 줄로 놓습니다. */
export function titleLayout(width: number, height: number) {
  const { y, portrait } = heroCenter(width, height)
  const lines = portrait ? ['CRIMSON', 'ARC'] : ['CRIMSON ARC']
  // Electrolize 대문자의 평균 너비는 글자 크기의 약 0.66배입니다.
  const longest = Math.max(...lines.map((line) => line.length))
  const byWidth = (width * (portrait ? 0.86 : 0.9)) / (longest * 0.66)
  const fontSize = Math.min(byWidth, height * (portrait ? 0.2 : 0.3))
  const lineHeight = fontSize * 0.92
  return { lines, fontSize, lineHeight, centerY: y }
}

// 7세그먼트 숫자: 위(a), 오른쪽 위(b), 오른쪽 아래(c), 아래(d), 왼쪽 아래(e), 왼쪽 위(f), 가운데(g)
// 숫자 0~9마다 켜지는 막대 목록
const DIGIT_SEGMENTS = [
  'abcdef',
  'bc',
  'abged',
  'abgcd',
  'fgbc',
  'afgcd',
  'afgedc',
  'abc',
  'abcdefg',
  'abcdfg',
] as const

/** 진행률(0~1)을 화면에 쓸 백분율 숫자로 바꿉니다. 100%는 모두 받았을 때만 보입니다. */
export function percentLabel(progress: number, done: boolean): string {
  const value = done ? 100 : Math.min(99, Math.floor(clamp(progress) * 100))
  return String(value).padStart(2, '0')
}

// 완화(easing) 곡선: easeOut은 빠르게 시작해 천천히 끝나고, easeInOut은 양끝이 느립니다. 입력 t는 0~1입니다.
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2

/**
 * 첫 화면 캔버스. 메인 스레드에서도, OffscreenCanvas를 넘겨받은 Worker에서도 같은 코드로 돕니다.
 * 1. 자료를 받는 동안: 회전 베젤처럼 눈금 60개와 크림슨 호가 차오르고 7세그먼트 숫자로 %를 보여 줍니다.
 * 2. 다 받으면: 링이 퍼지며 사라지고, 마우스를 lerp로 따라가는 빛 덩어리가 큰 제목 글자 안을 유체처럼 흐릅니다.
 */
export class HeroRenderer {
  // 상태: 목표 진행률(target)과 화면에 보이는 진행률(shown, 부드럽게 따라감), 인트로 진행도(intro), 흐른 시간
  settings: HeroSettings = { follow: 7, viscosity: 11, glow: 1 }
  private width = 1
  private height = 1
  private target = 0
  private shown = 0
  private done = false
  private intro = 0
  private time = 0
  private paused = false
  private sized = false
  // 큰 제목 이미지, 마우스 위치, 빛 꼬리의 점들
  private title: Drawable | null = null
  private readonly pointer = { x: 0, y: 0, active: false }
  private readonly trail = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0 }))
  // fluid: 빛 덩어리를 따로 그려 두는 보조 캔버스(제목 모양으로 오려 낼 때 씁니다)
  private readonly fluid: AnyCanvas
  private readonly fluidContext: Context2D | null
  // 화면이 멈춘 채 지난 프레임 수(쉬어도 되는지 판단)
  private still = 0

  // 캔버스와 컨텍스트를 받고, 보조 캔버스는 환경에 맞게 만드는 함수를 받습니다(메인: document, Worker: OffscreenCanvas).
  constructor(
    private readonly canvas: AnyCanvas,
    private readonly context: Context2D,
    createBuffer: () => AnyCanvas,
  ) {
    this.fluid = createBuffer()
    this.fluidContext = this.fluid.getContext('2d') as Context2D | null
  }

  // 크기와 기기 배율을 바꿉니다. 캔버스 픽셀 수를 CSS 크기 × 배율로 맞추고, 처음에는 빛 꼬리를 한가운데에 모읍니다.
  resize(width: number, height: number, dpr: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    fitCanvas(this.canvas, this.context, {
      width: this.width,
      height: this.height,
      dpr,
    })
    if (this.fluidContext) {
      fitCanvas(this.fluid, this.fluidContext, {
        width: this.width,
        height: this.height,
        dpr,
      })
    }
    if (!this.sized) {
      const { x, y } = heroCenter(this.width, this.height)
      for (const point of this.trail) {
        point.x = x
        point.y = y
      }
      this.sized = true
    }
    this.still = 0
  }

  // 아래 set 함수들은 바깥에서 온 값을 저장하고 still을 0으로 돌려 '다시 그려야 함'을 알립니다.
  setProgress(progress: number, done: boolean): void {
    this.target = clamp(progress)
    this.done = done
    this.still = 0
  }

  setPointer(x: number, y: number, active: boolean): void {
    this.pointer.x = x
    this.pointer.y = y
    this.pointer.active = active
    this.still = 0
  }

  setPaused(paused: boolean): void {
    this.paused = paused
    this.still = 0
  }

  setSettings(settings: HeroSettings): void {
    this.settings = { ...settings }
    this.still = 0
  }

  // 제목 비트맵을 바꿉니다. 이전 것은 close()로 메모리를 돌려줍니다.
  setTitle(title: Drawable): void {
    if (this.title && 'close' in this.title) this.title.close()
    this.title = title
    this.still = 0
  }

  /** 한 프레임 나아가 그립니다. 움직임을 멈춘 채 화면이 변하지 않으면 그리지 않고 넘어갑니다. */
  frame(dt: number): void {
    // 움직임 멈춤이면 시간이 흐르지 않습니다. damp는 목표값으로 일정 비율씩 다가가는 감쇠 보간입니다.
    this.time += this.paused ? 0 : dt
    this.shown = this.done
      ? damp(this.shown, 1, 5, dt)
      : damp(this.shown, this.target, 4, dt)
    // 다 받았고 링이 거의 차면 인트로(링이 퍼지며 사라지고 제목이 나타남)를 진행합니다.
    if (this.done && this.shown > 0.985) {
      this.intro = clamp(this.intro + dt / (this.paused ? 0.01 : 1.1))
    }
    const moving = this.moveTrail(dt)
    const settled = this.intro >= 1 && !moving
    this.still = settled ? this.still + 1 : 0
    // 다 그린 정지 화면은 두 번 더 그린 뒤로는 쉬어 배터리를 아낍니다.
    if (this.still > 2) return
    this.draw()
  }

  // 빛 꼬리를 한 프레임 움직입니다. 머리는 마우스(없으면 제목 위 8자 궤도)를 따라가고, 나머지는 앞 점을 따라가 끈적한 꼬리가 됩니다. 움직임이 있었는지 돌려줍니다.
  private moveTrail(dt: number): boolean {
    const { x: cx, y: cy } = heroCenter(this.width, this.height)
    let tx = cx
    let ty = cy
    if (this.pointer.active) {
      tx = this.pointer.x
      ty = this.pointer.y
    } else if (!this.paused) {
      // 마우스가 없으면 제목 위를 8자로 천천히 떠돕니다.
      const t = this.time
      tx =
        cx +
        Math.cos(t * 0.42) * this.width * 0.3 +
        Math.sin(t * 1.1) * this.width * 0.04
      ty = cy + Math.sin(t * 0.84) * this.height * 0.12
    }
    let moved = 0
    const head = this.trail[0]!
    const nx = damp(head.x, tx, this.settings.follow, dt)
    const ny = damp(head.y, ty, this.settings.follow, dt)
    moved += Math.abs(nx - head.x) + Math.abs(ny - head.y)
    head.x = nx
    head.y = ny
    for (let i = 1; i < this.trail.length; i += 1) {
      const point = this.trail[i]!
      const previous = this.trail[i - 1]!
      const px = damp(point.x, previous.x, this.settings.viscosity, dt)
      const py = damp(point.y, previous.y, this.settings.viscosity, dt)
      moved += Math.abs(px - point.x) + Math.abs(py - point.y)
      point.x = px
      point.y = py
    }
    return moved > 0.05
  }

  // 그리기: 로딩 링은 사라지는 중이면(intro<1) 투명도와 크기를 바꿔 그리고, 제목은 나타나는 중이면(intro>0) 그립니다.
  private draw(): void {
    const { context: ctx, width, height } = this
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, width, height)
    if (this.intro < 1)
      this.drawLoader(1 - easeOut(this.intro), 1 + easeOut(this.intro) * 0.35)
    if (this.intro > 0) this.drawTitle(easeInOut(this.intro))
  }

  // 로딩 링: 눈금 60개 + 크림슨 호 + 7세그먼트 %
  private drawLoader(alpha: number, scale: number): void {
    const { context: ctx, width, height } = this
    const { x, y, portrait } = heroCenter(width, height)
    const radius = Math.min(width, height) * (portrait ? 0.34 : 0.27) * scale
    const progress = this.shown
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y)

    // 눈금 60개: 진행률만큼 밝힙니다. 5분마다 굵고 깁니다.
    for (let i = 0; i < 60; i += 1) {
      const angle = -Math.PI / 2 + (i / 60) * Math.PI * 2
      const major = i % 5 === 0
      const lit = i / 60 < progress
      const inner = radius * (major ? 0.86 : 0.9)
      ctx.strokeStyle = lit
        ? 'rgb(244 233 236 / 92%)'
        : 'rgb(255 255 255 / 16%)'
      ctx.lineWidth = major ? 2.4 : 1.2
      ctx.beginPath()
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
      ctx.lineTo(
        Math.cos(angle) * radius * 0.96,
        Math.sin(angle) * radius * 0.96,
      )
      ctx.stroke()
    }

    // 크림슨 호: 12시에서 시계 방향으로 차오릅니다.
    ctx.lineCap = 'round'
    ctx.lineWidth = Math.max(3, radius * 0.035)
    ctx.strokeStyle = 'rgb(255 255 255 / 8%)'
    ctx.beginPath()
    ctx.arc(0, 0, radius * 1.06, 0, Math.PI * 2)
    ctx.stroke()
    if (progress > 0.002) {
      ctx.shadowColor = `rgb(${CRIMSON} / 90%)`
      ctx.shadowBlur = 24 * this.settings.glow
      ctx.strokeStyle = `rgb(${CRIMSON})`
      ctx.beginPath()
      ctx.arc(
        0,
        0,
        radius * 1.06,
        -Math.PI / 2,
        -Math.PI / 2 + progress * Math.PI * 2,
      )
      ctx.stroke()
      ctx.shadowBlur = 0
    }

    // 가운데 7세그먼트 숫자와 라벨
    const label = percentLabel(progress, this.done && progress > 0.985)
    const digitHeight = radius * 0.46
    const digitWidth = digitHeight * 0.54
    const gap = digitWidth * 0.32
    const total = label.length * digitWidth + (label.length - 1) * gap
    let left = -total / 2
    for (const char of label) {
      this.drawDigit(
        Number(char),
        left,
        -digitHeight * 0.62,
        digitWidth,
        digitHeight,
      )
      left += digitWidth + gap
    }
    ctx.fillStyle = 'rgb(244 233 236 / 72%)'
    ctx.font = `600 ${Math.max(10, radius * 0.07)}px ui-monospace, Menlo, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('LOADING  ·  %', 0, digitHeight * 0.62)
    ctx.restore()
  }

  // 7세그먼트 숫자 한 자리: 켜진 막대는 밝게 빛나고 꺼진 막대는 희미하게 보입니다.
  private drawDigit(
    digit: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const ctx = this.context
    const t = Math.max(2, w * 0.17)
    const half = h / 2
    const lit = DIGIT_SEGMENTS[digit] ?? ''
    // 막대 일곱 개의 위치·크기 [x, y, 가로, 세로]
    const bars: Record<string, [number, number, number, number]> = {
      a: [x + t * 0.6, y, w - t * 1.2, t],
      b: [x + w - t, y + t * 0.6, t, half - t * 0.9],
      c: [x + w - t, y + half + t * 0.3, t, half - t * 0.9],
      d: [x + t * 0.6, y + h - t, w - t * 1.2, t],
      e: [x, y + half + t * 0.3, t, half - t * 0.9],
      f: [x, y + t * 0.6, t, half - t * 0.9],
      g: [x + t * 0.6, y + half - t / 2, w - t * 1.2, t],
    }
    for (const [name, [bx, by, bw, bh]] of Object.entries(bars)) {
      const on = lit.includes(name)
      ctx.fillStyle = on ? `rgb(${EMBER})` : 'rgb(255 255 255 / 6%)'
      ctx.shadowColor = on ? `rgb(${CRIMSON} / 80%)` : 'transparent'
      ctx.shadowBlur = on ? 14 * this.settings.glow : 0
      ctx.fillRect(bx, by, bw, bh)
    }
    ctx.shadowBlur = 0
  }

  // 큰 제목 장면: ① 글자 밖 번짐 ② 어두운 제목 ③ 제목 모양으로 오려 낸 빛
  private drawTitle(alpha: number): void {
    const { context: ctx, width, height } = this
    const blob = Math.min(width, height) * 0.17
    const glow = this.settings.glow

    // 1. 글자 밖에도 은은하게 번지는 빛
    ctx.globalCompositeOperation = 'lighter'
    // 'lighter' 합성: 겹칠수록 밝아지는 가산 혼합이라 빛이 쌓입니다.
    for (let i = 0; i < this.trail.length; i += 3) {
      const point = this.trail[i]!
      const radius = blob * 2.2
      const gradient = ctx.createRadialGradient(
        point.x,
        point.y,
        0,
        point.x,
        point.y,
        radius,
      )
      gradient.addColorStop(0, `rgb(${CRIMSON} / ${0.16 * glow * alpha})`)
      gradient.addColorStop(1, `rgb(${CRIMSON} / 0)`)
      ctx.fillStyle = gradient
      ctx.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2)
    }

    if (!this.title) return
    // 2. 어둡게 깔린 제목
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = alpha * 0.14
    ctx.drawImage(this.title, 0, 0, width, height)
    ctx.globalAlpha = 1

    // 3. 빛 덩어리를 따로 그린 뒤 제목 글자 모양으로 오려 냅니다(destination-in).
    // destination-in 합성: 이미 그려진 것 중 새로 그리는 모양(제목 글자)과 겹치는 부분만 남깁니다. 빛 덩어리가 글자 안에서만 보이게 됩니다.
    const fluid = this.fluidContext
    if (!fluid) return
    fluid.globalCompositeOperation = 'source-over'
    fluid.clearRect(0, 0, width, height)
    fluid.globalCompositeOperation = 'lighter'
    this.trail.forEach((point, index) => {
      const fade = 1 - index / this.trail.length
      const radius = blob * (0.55 + fade * 0.6)
      const gradient = fluid.createRadialGradient(
        point.x,
        point.y,
        0,
        point.x,
        point.y,
        radius,
      )
      const hot = index < 2
      gradient.addColorStop(
        0,
        hot
          ? `rgb(255 240 242 / ${0.9 * glow})`
          : `rgb(${EMBER} / ${0.5 * fade * glow})`,
      )
      gradient.addColorStop(0.45, `rgb(${CRIMSON} / ${0.55 * fade * glow})`)
      gradient.addColorStop(1, `rgb(${CRIMSON} / 0)`)
      fluid.fillStyle = gradient
      fluid.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2)
    })
    fluid.globalCompositeOperation = 'destination-in'
    fluid.drawImage(this.title, 0, 0, width, height)

    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = alpha
    // fluid 버퍼는 기기 픽셀 크기이므로 CSS 크기로 줄여 그립니다.
    ctx.drawImage(
      this.fluid,
      0,
      0,
      this.fluid.width,
      this.fluid.height,
      0,
      0,
      width,
      height,
    )
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

/** Worker와 메인 스레드가 같은 방식으로 메시지를 렌더러에 적용합니다. */
export function applyHeroMessage(
  renderer: HeroRenderer,
  message: Exclude<HeroMessage, { type: 'init' } | { type: 'visible' }>,
): void {
  switch (message.type) {
    case 'resize':
      renderer.resize(message.width, message.height, message.dpr)
      break
    case 'progress':
      renderer.setProgress(message.progress, message.done)
      break
    case 'pointer':
      renderer.setPointer(message.x, message.y, message.active)
      break
    case 'title':
      renderer.setTitle(message.bitmap)
      break
    case 'paused':
      renderer.setPaused(message.paused)
      break
    case 'settings':
      renderer.setSettings(message.settings)
      break
  }
}

/** 큰 제목을 메인 스레드에서 글꼴로 그립니다. (Worker는 페이지 글꼴을 바로 쓰지 못합니다) */
export function paintTitle(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  fontFamily: string,
): void {
  const { lines, fontSize, lineHeight, centerY } = titleLayout(width, height)
  context.clearRect(0, 0, width, height)
  context.fillStyle = '#ffffff'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `700 ${fontSize}px ${fontFamily}`
  // 여러 줄이면 가운데를 기준으로 줄 간격만큼 나눠 놓습니다. 마지막 인자는 글자가 너무 넓어질 때 폭을 줄이는 최대 폭입니다.
  const top = centerY - ((lines.length - 1) * lineHeight) / 2
  lines.forEach((line, index) => {
    context.fillText(line, width / 2, top + index * lineHeight, width * 0.94)
  })
}
