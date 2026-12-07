// 초당 프레임 수(FPS)를 재고 작은 그래프로 그리는 도구입니다. 디버그 패널(?debug)과 성능 비교 페이지가 씁니다.

/**
 * 프레임마다 tick(now)을 불러 평균 FPS와 프레임 시간을 잽니다.
 * 평균은 interval(ms)마다 새로 계산하고, 최근 값은 history에 '돌려 담아'(링 버퍼) 그래프로 그립니다.
 */
export class FpsMeter {
  // Float32Array: 숫자만 담는 고정 길이 배열. 일반 배열보다 메모리가 작고 매 프레임 새로 만들지 않아 가비지가 생기지 않습니다.
  readonly history: Float32Array
  // 마지막으로 잰 평균 FPS
  fps = 0
  /** 가장 느렸던 프레임 시간(ms, 최근 구간). 평균은 좋아도 한 번씩 끊기는 것을 잡아냅니다. */
  worstMs = 0
  // private: 클래스 밖에서는 읽거나 바꿀 수 없는 필드(TypeScript 문법)
  // 다음에 쓸 history 칸 번호(링 버퍼의 끝)
  private cursor = 0
  // history에 실제로 찬 칸 수
  private filled = 0
  // 이번 구간에서 센 프레임 수
  private frames = 0
  // 이번 구간을 시작한 시각(-1이면 아직 시작 전)
  private windowStart = -1
  // 지난 프레임 시각
  private last = -1
  private worstInWindow = 0
  private readonly interval: number

  // `{ samples = 60, interval = 500 } = {}`: 객체를 받아 구조 분해하고, 아무것도 넘기지 않아도 되게 빈 객체를 기본값으로 둡니다.
  constructor({ samples = 60, interval = 500 } = {}) {
    this.history = new Float32Array(samples)
    this.interval = interval
  }

  tick(now: number): void {
    // 처음이거나, 루프가 멈췄다 다시 돌아 1초 넘게 비었으면 그 공백은 재지 않고 새로 시작합니다.
    if (this.windowStart < 0 || now - this.last > 1000) {
      this.windowStart = now
      this.last = now
      this.frames = 0
      this.worstInWindow = 0
      return
    }
    // 지난 프레임에서 지금까지 걸린 시간 중 가장 긴 것을 기억합니다.
    this.worstInWindow = Math.max(this.worstInWindow, now - this.last)
    this.last = now
    this.frames += 1
    const elapsed = now - this.windowStart
    // 구간(interval)이 다 차기 전에는 평균을 내지 않습니다.
    if (elapsed < this.interval) return
    // FPS = 프레임 수 ÷ 걸린 초. ms 단위라 1000을 곱합니다.
    this.push((this.frames * 1000) / elapsed, this.worstInWindow)
    this.frames = 0
    this.worstInWindow = 0
    this.windowStart = now
  }

  /** 다른 곳(Worker 등)에서 잰 값을 그대로 넣습니다. */
  push(fps: number, worstMs = 0): void {
    this.fps = fps
    this.worstMs = worstMs
    this.history[this.cursor] = fps
    // 나머지 연산(%)으로 끝에 닿으면 0번 칸으로 돌아갑니다(링 버퍼). 오래된 값부터 덮어씁니다.
    this.cursor = (this.cursor + 1) % this.history.length
    this.filled = Math.min(this.history.length, this.filled + 1)
  }

  /** 기록을 오래된 것부터 순서대로 꺼냅니다(그래프의 왼쪽이 가장 오래된 값). */
  values(): number[] {
    const out: number[] = []
    // 아직 다 차지 않았으면 0번부터, 다 찼으면 가장 오래된 칸(cursor)부터 읽습니다.
    const start = this.filled < this.history.length ? 0 : this.cursor
    for (let i = 0; i < this.filled; i += 1) {
      // `!`(non-null 단언): 범위 안의 칸만 읽으므로 undefined가 아님을 적어 둔 것입니다.
      out.push(this.history[(start + i) % this.history.length]!)
    }
    return out
  }

  // 처음 상태로 되돌립니다.
  reset(): void {
    this.history.fill(0)
    this.cursor = 0
    this.filled = 0
    this.frames = 0
    this.windowStart = -1
    this.fps = 0
    this.worstMs = 0
  }
}

// FPS 그래프의 색과 글꼴
export interface FpsGraphStyle {
  line: string
  fill: string
  guide: string
  text: string
  font: string
}

const DEFAULT_STYLE: FpsGraphStyle = {
  line: '#ff7a90',
  fill: 'rgb(255 122 144 / 18%)',
  guide: 'rgb(255 255 255 / 22%)',
  text: '#f4e9ec',
  font: '11px ui-monospace, monospace',
}

/** FPS 기록을 꺾은선으로 그립니다. 60fps 기준선(점선)을 함께 긋습니다. */
export function drawFpsGraph(
  context: CanvasRenderingContext2D,
  values: readonly number[],
  width: number,
  height: number,
  // 두 번째 객체 인자도 구조 분해 + 기본값입니다. 넘기지 않은 항목만 기본값을 씁니다.
  { max = 72, label = '', style = DEFAULT_STYLE } = {},
): void {
  // 지난 그래프를 지우고 새로 그립니다.
  context.clearRect(0, 0, width, height)
  // FPS를 y좌표로 바꿉니다. 캔버스는 위가 0이므로 높을수록 위로 가도록 height에서 뺍니다. 위아래 2px 여백.
  const y = (fps: number) =>
    height - (Math.min(fps, max) / max) * (height - 4) - 2
  context.strokeStyle = style.guide
  context.lineWidth = 1
  // setLineDash([3, 3]): 3px 선, 3px 빈칸의 점선. 다 그린 뒤 []로 되돌려 다음 선에 번지지 않게 합니다.
  context.setLineDash([3, 3])
  context.beginPath()
  context.moveTo(0, y(60))
  context.lineTo(width, y(60))
  context.stroke()
  context.setLineDash([])
  if (values.length > 1) {
    // 점 사이 가로 간격
    const step = width / (values.length - 1)
    context.beginPath()
    values.forEach((fps, index) => {
      const x = index * step
      if (index === 0) context.moveTo(x, y(fps))
      else context.lineTo(x, y(fps))
    })
    context.strokeStyle = style.line
    context.lineWidth = 1.5
    context.stroke()
    // 꺾은선 아래를 바닥까지 닫아 옅은 색으로 채웁니다.
    context.lineTo(width, height)
    context.lineTo(0, height)
    context.closePath()
    context.fillStyle = style.fill
    context.fill()
  }
  if (label) {
    context.fillStyle = style.text
    context.font = style.font
    // textBaseline = 'top': 글자의 윗변을 y좌표에 맞춥니다(기본은 글자 바닥선).
    context.textBaseline = 'top'
    context.fillText(label, 4, 3)
  }
}
