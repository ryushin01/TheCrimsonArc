// 입자 하나의 물리(밀어내기·복원력·마찰)입니다. 수천 개를 매 프레임 움직이므로 계산은 단순한 덧셈·곱셈만 씁니다.

/** 입자에 작용하는 힘. 모두 60fps 한 프레임 기준 값입니다. */
export interface ParticleForces {
  /** 마우스가 밀어내는 반경(px) */
  radius: number
  /** 반경 가운데에서 밀어내는 세기 */
  repulsion: number
  /** 제자리(목표점)로 당기는 복원력 비율(용수철 상수처럼) */
  spring: number
  /** 프레임마다 남기는 속도 비율(작을수록 빨리 멈춤) */
  friction: number
}

// 기본 힘. Readonly로 감싸 실수로 고치지 못하게 하고, 바꿀 때는 복사본을 만듭니다.
export const DEFAULT_FORCES: Readonly<ParticleForces> = {
  radius: 90,
  repulsion: 5,
  spring: 0.055,
  friction: 0.84,
}

// x·y·active만 있으면 무엇이든 마우스처럼 쓸 수 있게 한 최소 모양(구조적 타이핑)
export interface PointerLike {
  x: number
  y: number
  active: boolean
}

/** 목표점을 향해 돌아가면서 마우스를 피하는 입자 하나 */
export class Particle {
  // 지금 위치, 속도(vx·vy), 목표점(tx·ty)
  x: number
  y: number
  vx = 0
  vy = 0
  tx: number
  ty: number
  /** 0~1 사이 고정 난수: 크기와 색을 고르는 데 씁니다(입자마다 늘 같은 모양). */
  readonly seed: number

  // seed를 넘길 수 있게 해 테스트에서 결과를 고정합니다.
  constructor(x: number, y: number, seed = Math.random()) {
    this.x = x
    this.y = y
    this.tx = x
    this.ty = y
    this.seed = seed
  }

  setTarget(x: number, y: number): void {
    this.tx = x
    this.ty = y
  }

  /**
   * 입자를 한 걸음 움직입니다. step은 60fps 한 프레임을 1로 둔 경과 시간(dt × 60)입니다.
   * 1. 마우스와의 거리가 반경보다 가까우면 가까울수록 세게 바깥으로 밉니다.
   * 2. 목표점과의 차이에 비례하는 복원력으로 당깁니다(용수철).
   * 3. 마찰로 속도를 줄여 출렁임이 가라앉게 합니다.
   */
  update(pointer: PointerLike, forces: ParticleForces, step = 1): void {
    if (pointer.active) {
      const dx = this.x - pointer.x
      const dy = this.y - pointer.y
      // 제곱근(sqrt)은 비싸므로 먼저 '거리의 제곱'끼리 비교하고, 반경 안일 때만 실제 거리를 구합니다.
      const distanceSq = dx * dx + dy * dy
      // 1e-6보다 가까우면(거의 같은 자리) 0으로 나누지 않게 건너뜁니다.
      if (distanceSq < forces.radius * forces.radius && distanceSq > 1e-6) {
        const distance = Math.sqrt(distanceSq)
        // 반경 가장자리에서 0, 가운데에서 repulsion인 세기
        const strength = (1 - distance / forces.radius) * forces.repulsion
        // dx/distance는 마우스에서 입자로 향하는 길이 1짜리 방향입니다.
        this.vx += (dx / distance) * strength * step
        this.vy += (dy / distance) * strength * step
      }
    }
    this.vx += (this.tx - this.x) * forces.spring * step
    this.vy += (this.ty - this.y) * forces.spring * step
    // 마찰을 step제곱으로 걸어야 프레임 간격이 달라도 1초 동안 줄어드는 정도가 같습니다.
    const damping = Math.pow(forces.friction, step)
    this.vx *= damping
    this.vy *= damping
    this.x += this.vx * step
    this.y += this.vy * step
  }
}
