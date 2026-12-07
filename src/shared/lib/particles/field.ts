// 입자 여러 개를 묶어 다루는 '입자장'입니다. 첫 화면 히어로와 Details 섹션이 씁니다.

import { Particle, type ParticleForces, type PointerLike } from './particle'
import { pickTargets } from './sample'

/** 입자 여러 개를 한꺼번에 움직이고 그립니다. 모양(목표점 묶음)을 바꾸면 입자들이 그쪽으로 모여듭니다. */
export class ParticleField {
  readonly particles: Particle[] = []
  // 지금 모양의 점 목록 [x0, y0, x1, y1, …]
  private shape: Float32Array = new Float32Array(0)
  private width: number
  private height: number

  constructor(count: number, width: number, height: number) {
    this.width = width
    this.height = height
    this.setCount(count)
  }

  // getter: field.count로 입자 수를 읽습니다.
  get count(): number {
    return this.particles.length
  }

  // 화면 크기가 바뀌면 새 입자가 나타날 범위만 바꿉니다(이미 있는 입자는 그대로).
  resize(width: number, height: number): void {
    this.width = width
    this.height = height
  }

  /** 입자 수를 바꿉니다. 새 입자는 화면 아무 곳에서 나타나 모양으로 날아갑니다. */
  setCount(count: number): void {
    const next = Math.max(0, Math.floor(count))
    // 배열의 length를 줄이면 뒤쪽 항목이 잘려 나갑니다.
    if (next < this.particles.length) this.particles.length = next
    while (this.particles.length < next) {
      this.particles.push(
        new Particle(Math.random() * this.width, Math.random() * this.height),
      )
    }
    // 수가 바뀌면 목표점을 다시 나눠 줍니다.
    if (this.shape.length) this.applyShape()
  }

  /** 모양을 [x0, y0, x1, y1, …] 점 목록으로 정합니다. 객체 배열 대신 숫자 배열 하나라 메모리가 작고 빠릅니다. */
  setShape(points: Float32Array): void {
    this.shape = points
    this.applyShape()
  }

  /** 모양을 바꿀 때 입자를 무작위 방향으로 살짝 튕겨 흩어 날아가는 느낌을 줍니다. */
  burst(strength = 6): void {
    for (const particle of this.particles) {
      // 0~2π(한 바퀴) 사이의 무작위 각도
      const angle = Math.random() * Math.PI * 2
      const speed = strength * (0.3 + Math.random())
      particle.vx += Math.cos(angle) * speed
      particle.vy += Math.sin(angle) * speed
    }
  }

  // 모든 입자를 한 걸음 움직입니다.
  update(pointer: PointerLike, forces: ParticleForces, step = 1): void {
    for (const particle of this.particles)
      particle.update(pointer, forces, step)
  }

  /**
   * 색마다 경로 하나에 사각형을 모아 한 번에 채웁니다. 입자마다 fillRect를 부르는 것보다 훨씬 빠릅니다.
   * palette의 앞쪽 색일수록 많이 쓰입니다(seed²는 작은 값이 많아서).
   */
  draw(
    context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    palette: readonly string[],
    size = 1.6,
  ): void {
    palette.forEach((color, colorIndex) => {
      // 이 색을 쓰는 입자들의 사각형을 경로 하나에 모읍니다.
      context.beginPath()
      for (const particle of this.particles) {
        const pick = Math.min(
          palette.length - 1,
          Math.floor(particle.seed * particle.seed * palette.length),
        )
        if (pick !== colorIndex) continue
        // 입자마다 크기를 0.7~1.5배로 다르게 해 자연스럽게 보이게 합니다.
        const s = size * (0.7 + particle.seed * 0.8)
        context.rect(particle.x - s / 2, particle.y - s / 2, s, s)
      }
      context.fillStyle = color
      context.fill()
    })
  }

  // 점 목록에서 입자 수만큼 목표점을 골라 하나씩 나눠 줍니다.
  private applyShape(): void {
    const targets = pickTargets(this.shape, this.particles.length)
    this.particles.forEach((particle, index) => {
      particle.setTarget(targets[index * 2]!, targets[index * 2 + 1]!)
    })
  }
}
