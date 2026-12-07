// 스크롤 진행도로 이미지 시퀀스(시계 360도 회전·분해 프레임)를 캔버스에 그리는 플레이어입니다. 프레임이 아직 다 안 왔어도 받아 둔 가장 가까운 두 장으로 그려 끊김을 막습니다.

import { clamp, damp } from '@/shared/lib/math'

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
// 프레임은 아직 받지 못했으면 null입니다.
type Frame = CanvasImageSource | null

// 받아 둔 두 프레임의 위치와 그 사이 비율
export interface Bracket {
  lower: number
  upper: number
  /** lower에서 upper 쪽으로 얼마나 갔는지 0~1 */
  t: number
}

/** position을 사이에 둔, 받아 둔 프레임 두 장을 찾습니다. 하나도 없으면 null. */
export function bracketFrames(
  frames: readonly Frame[],
  position: number,
): Bracket | null {
  const last = frames.length - 1
  if (last < 0) return null
  // position을 범위 안으로 자른 뒤, 아래쪽·위쪽으로 가장 가까이 '받아 둔' 프레임까지 이동합니다.
  const at = clamp(position, 0, last)
  let lower = Math.floor(at)
  while (lower >= 0 && !frames[lower]) lower -= 1
  let upper = Math.ceil(at)
  while (upper <= last && !frames[upper]) upper += 1
  // 한쪽에만 프레임이 있으면 그것만 씁니다(비율 0).
  if (lower < 0 && upper > last) return null
  if (lower < 0) return { lower: upper, upper, t: 0 }
  if (upper > last) return { lower, upper: lower, t: 0 }
  const t = upper === lower ? 0 : (at - lower) / (upper - lower)
  return { lower, upper, t }
}

/**
 * 스크롤 진행도로 이미지 시퀀스를 그립니다.
 * 스크롤 위치(target)를 lerp로 따라가므로 휠을 툭툭 굴려도 프레임이 부드럽게 넘어가고,
 * 소수 위치에서는 이웃 프레임을 겹쳐 그려(crossfade) 각도 사이를 메웁니다.
 */
export class SequencePlayer {
  // position: 지금 화면에 보이는 위치(소수 프레임), target: 스크롤이 가리키는 목표 위치
  position = 0
  private target = 0
  // idle: 목표가 멈춰 있던 시간(초). 멈추면 가장 가까운 프레임에 내려앉습니다.
  private lastTarget = 0
  private idle = 0
  // 마지막으로 그린 그림의 열쇠(프레임·비율·크기). 같으면 다시 그리지 않습니다.
  private drawn = ''

  constructor(private readonly frames: readonly Frame[]) {}

  get frameCount(): number {
    return this.frames.length
  }

  // 진행도(0~1)를 프레임 위치로 바꿉니다.
  setProgress(progress: number): void {
    this.target = clamp(progress) * Math.max(0, this.frames.length - 1)
  }

  /**
   * speed는 초당 lambda입니다. snap이면 바로 목표로 갑니다. (동작 줄이기)
   * 스크롤이 멈추면 가장 가까운 받은 프레임에 내려앉아, 두 장을 겹친 흐릿한 그림으로 머물지 않게 합니다.
   */
  update(dt: number, speed: number, snap = false): void {
    // 목표가 0.15초 이상 그대로면 멈춘 것으로 보고 가까운 받은 프레임으로 목표를 바꿉니다.
    this.idle =
      Math.abs(this.target - this.lastTarget) < 1e-4 ? this.idle + dt : 0
    this.lastTarget = this.target
    const goal = this.idle > 0.15 ? this.nearestFrame(this.target) : this.target
    this.position = snap ? goal : damp(this.position, goal, speed, dt)
    // 거의 다 왔으면 딱 맞춰 떨림을 없앱니다.
    if (Math.abs(this.position - goal) < 0.002) this.position = goal
  }

  private nearestFrame(position: number): number {
    const bracket = bracketFrames(this.frames, position)
    if (!bracket) return position
    return bracket.t < 0.5 ? bracket.lower : bracket.upper
  }

  /** 다시 그려야 하면 그리고 true. 같은 그림이면 건너뜁니다. */
  draw(
    context: Context2D,
    width: number,
    height: number,
    { crossfade = true, size = Math.min(width, height), force = false } = {},
  ): boolean {
    // 그림의 열쇠를 만들어 직전과 같으면 그리지 않습니다(필요할 때만 그리기).
    const bracket = bracketFrames(this.frames, this.position)
    const key = bracket
      ? `${bracket.lower}:${bracket.upper}:${crossfade ? bracket.t.toFixed(3) : Math.round(bracket.t)}:${width}x${height}:${size}`
      : `none:${width}x${height}`
    if (!force && key === this.drawn) return false
    this.drawn = key
    context.clearRect(0, 0, width, height)
    if (!bracket) return true
    const x = (width - size) / 2
    const y = (height - size) / 2
    const { lower, upper, t } = bracket
    // crossfade가 꺼졌거나 같은 프레임이면 가까운 한 장만 그립니다.
    if (!crossfade || upper === lower) {
      const frame = this.frames[t < 0.5 ? lower : upper]
      if (frame) context.drawImage(frame, x, y, size, size)
      return true
    }
    // 아래 프레임을 그리고, 그 위에 위 프레임을 비율(t)만큼 투명하게 겹쳐 사이 각도를 메웁니다.
    const a = this.frames[lower]
    const b = this.frames[upper]
    if (a) context.drawImage(a, x, y, size, size)
    if (b && t > 0.01) {
      context.globalAlpha = t
      context.drawImage(b, x, y, size, size)
      context.globalAlpha = 1
    }
    return true
  }

  /** 다음 draw()가 꼭 다시 그리게 합니다. (새 프레임이 들어왔을 때) */
  invalidate(): void {
    this.drawn = ''
  }
}
