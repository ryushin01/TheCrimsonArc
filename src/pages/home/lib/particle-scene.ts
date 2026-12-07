// '핵심 기능(Details)' 구간의 입자 무대 로직: 입자들이 단계마다 다른 모양(글자·시계 실루엣)으로 모였다가 마우스를 피하고 제자리로 돌아옵니다. 모양은 캔버스에 그린 뒤 밝은 픽셀을 점으로 뽑아(shapePoints) 입자의 목표점으로 씁니다.

import { ParticleField, shapePoints } from '@/shared/lib/particles'
import type { DetailStep } from '../model/content'
import { tuning } from '../model/tuning'

// 메인 캔버스와 OffscreenCanvas를 모두 받는 컨텍스트 타입
type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** 은빛이 대부분이고 크림슨이 열에 두 개꼴로 섞이도록 앞쪽 색을 더 자주 씁니다. (seed² 분포) */
export const PARTICLE_PALETTE = [
  '#f4f1ea',
  '#e4dfd8',
  '#cfc9c2',
  '#b8b2ac',
  '#ff5470',
  '#a3183a',
] as const

// 입자 글자에 쓰는 글꼴(대체 글꼴 포함)
const FONT = '"Electrolize", "Arial Narrow", sans-serif'

/** 시계 정면 프레임에서 밝은 부분(케이스·브레이슬릿·인덱스·핸즈)만 점으로 고릅니다. */
export function silhouettePoints(
  image: CanvasImageSource,
  width: number,
  height: number,
  step: number,
): Float32Array {
  return shapePoints(
    width,
    height,
    (context, w, h) => {
      // 이미지를 가운데에 정사각형으로 맞춰 그린 뒤 밝기 기준으로 점을 뽑습니다. step은 점 사이 간격(px)입니다.
      const size = Math.min(h * 1.05, w * 1.15)
      context.drawImage(image, (w - size) / 2, (h - size) / 2, size, size)
    },
    { step, threshold: 140, minLuminance: 118 },
  )
}

/** 프레임을 아직 받지 못했을 때 쓰는 간단한 시계 윤곽 */
export function fallbackWatchPoints(
  width: number,
  height: number,
  step: number,
): Float32Array {
  return shapePoints(
    width,
    height,
    (context, w, h) => {
      // 케이스 둘레 원, 위아래 러그 두 개, 12시 방향 표시 12개를 그립니다.
      const r = Math.min(w, h) * 0.3
      const cx = w / 2
      const cy = h / 2
      context.fillStyle = '#fff'
      context.strokeStyle = '#fff'
      context.fillRect(cx - r * 0.55, cy - r * 1.7, r * 1.1, r * 0.9)
      context.fillRect(cx - r * 0.55, cy + r * 0.8, r * 1.1, r * 0.9)
      context.lineWidth = r * 0.22
      context.beginPath()
      context.arc(cx, cy, r, 0, Math.PI * 2)
      context.stroke()
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2
        context.fillRect(
          cx + Math.cos(a) * r * 0.7 - 4,
          cy + Math.sin(a) * r * 0.7 - 4,
          8,
          8,
        )
      }
    },
    { step },
  )
}

/** 글자를 화면 폭에 맞춰 그려 점으로 바꿉니다. */
export function glyphPoints(
  glyphs: string,
  width: number,
  height: number,
  step: number,
): Float32Array {
  return shapePoints(
    width,
    height,
    (context, w, h) => {
      // 먼저 큰 글자로 폭을 재고, 화면 폭의 88%를 넘으면 비율로 줄여 다시 설정합니다.
      let size = h * 0.42
      context.font = `700 ${size}px ${FONT}`
      const measured = context.measureText(glyphs).width || size
      size = Math.min(size, (size * w * 0.88) / measured)
      context.font = `700 ${size}px ${FONT}`
      context.fillStyle = '#fff'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(glyphs, w / 2, h / 2)
    },
    { step },
  )
}

/**
 * 핵심 기능 구간의 입자 무대. 단계마다 모양(목표점)을 바꾸고, 마우스를 피했다가 복원력으로 돌아옵니다.
 * 좌표·속도는 Particle 객체에 두고 React 상태로 올리지 않습니다.
 */
export class ParticleScene {
  // 마우스 위치: 부모가 갱신하고 입자 갱신이 읽습니다.
  readonly pointer = { x: 0, y: 0, active: false }
  private readonly field: ParticleField
  /** 단계별 목표점. 지금 단계를 보여 줄 때 처음 만들고, 크기·글꼴·실루엣이 바뀌면 비웁니다. */
  private shapes: (Float32Array | undefined)[] = []
  private index = 0
  private width = 1
  private height = 1
  private silhouette: CanvasImageSource | null = null

  // 단계 목록을 받고, 입자 수는 디버그 패널 값(좁은 화면은 더 적음)을 씁니다. private readonly 매개변수는 선언과 대입을 한 번에 합니다.
  constructor(private readonly steps: readonly DetailStep[]) {
    this.field = new ParticleField(tuning.particles.count, 1, 1)
  }

  get count(): number {
    return this.field.count
  }

  // 크기가 바뀌면 입자장도 맞추고 모양을 다시 뽑습니다. 같은 크기면 건너뜁니다.
  resize(width: number, height: number): void {
    const w = Math.max(1, width)
    const h = Math.max(1, height)
    if (w === this.width && h === this.height && this.shapes.length) return
    this.width = w
    this.height = h
    this.field.resize(w, h)
    this.refreshShapes()
  }

  // 시계 실루엣 이미지가 준비되면 실루엣 단계의 모양을 지우고(다음에 다시 뽑음), 지금 단계라면 바로 적용합니다.
  setSilhouette(image: CanvasImageSource | null): void {
    if (!image || image === this.silhouette) return
    this.silhouette = image
    this.steps.forEach((step, index) => {
      if (step.shape === 'silhouette') this.shapes[index] = undefined
    })
    if (this.steps[this.index]?.shape === 'silhouette') this.applyShape()
  }

  /** 글꼴이 준비되는 등 모양을 다시 그려야 할 때 부릅니다. */
  refreshShapes(): void {
    this.shapes = this.steps.map(() => undefined)
    this.applyShape()
  }

  // 단계를 바꿉니다. 동작 줄이기에서는 날아가지 않고 바로 자리를 잡습니다.
  /** 단계를 바꿉니다. 동작 줄이기에서는 날아가지 않고 바로 자리를 잡습니다. */
  show(index: number, { animate = true } = {}): void {
    this.index = Math.max(0, Math.min(this.steps.length - 1, index))
    this.applyShape()
    // burst: 입자를 사방으로 튕겨 새 모양으로 모이는 연출을 줍니다.
    if (animate) this.field.burst(5)
    else this.snap()
  }

  // 매 프레임: 디버그 패널의 입자 수를 반영하고, 물리 계산과 그리기를 합니다. dt*60은 60fps 기준 배수이고 최대 3배로 제한해 탭 전환 뒤에도 튀지 않습니다.
  frame(context: Context2D, dt: number): void {
    const { particles } = tuning
    if (this.field.count !== particles.count)
      this.field.setCount(particles.count)
    this.field.update(this.pointer, particles, Math.min(3, dt * 60))
    context.clearRect(0, 0, this.width, this.height)
    this.field.draw(context, PARTICLE_PALETTE, particles.size)
  }

  // 애니메이션 없이 입자를 목표점에 바로 놓고 속도를 0으로 만듭니다.
  private snap(): void {
    for (const particle of this.field.particles) {
      particle.x = particle.tx
      particle.y = particle.ty
      particle.vx = 0
      particle.vy = 0
    }
  }

  // 단계 모양(목표점) 캐시: 처음 보일 때 한 번만 계산합니다.
  private shapeFor(index: number): Float32Array | undefined {
    const cached = this.shapes[index]
    if (cached) return cached
    const step = this.steps[index]
    if (!step) return undefined
    // 좁은 화면은 점 간격을 줄여(2px) 촘촘하게 뽑습니다.
    const gap = this.width < 520 ? 2 : 3
    const shape =
      step.shape === 'text'
        ? glyphPoints(step.glyphs ?? '', this.width, this.height, gap)
        : this.silhouette
          ? silhouettePoints(this.silhouette, this.width, this.height, gap)
          : fallbackWatchPoints(this.width, this.height, gap)
    this.shapes[index] = shape
    return shape
  }

  private applyShape(): void {
    const shape = this.shapeFor(this.index)
    if (shape) this.field.setShape(shape)
  }
}
