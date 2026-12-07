// 시각을 시계 바늘 각도로 바꾸는 계산입니다. 3D 시계 모델이 매 프레임 부릅니다.

/** 4Hz(초당 8진동) 무브먼트처럼 초침을 1/8초씩 끊어서 움직입니다. */
export const BEATS_PER_SECOND = 8

// 바늘 각도 모음
export interface HandAngles {
  /** 12시에서 시계 방향으로 잰 라디안(한 바퀴 = 2π) */
  hour: number
  minute: number
  second: number
  /** 6시 크로노그래프 30분 적산계: 잰 분을 30분에 한 바퀴로 */
  counter: number
}

// TAU = 2π
const TAU = Math.PI * 2

// 시각 → 바늘 각도. 위 단위(시·분)에 아래 단위의 진행분을 더해 바늘이 숫자 사이를 부드럽게 지나가게 합니다.
export function handAngles(date: Date, beats = BEATS_PER_SECOND): HandAngles {
  const ms = date.getMilliseconds()
  // 밀리초를 박자 수로 내림해 초침이 1/8초씩 끊어 가게 합니다.
  const seconds = date.getSeconds() + Math.floor((ms / 1000) * beats) / beats
  const minutes = date.getMinutes() + seconds / 60
  // 24시간 시계를 12시간 시계로(% 12)
  const hours = (date.getHours() % 12) + minutes / 60
  return {
    hour: (hours / 12) * TAU,
    minute: (minutes / 60) * TAU,
    second: (seconds / 60) * TAU,
    counter: ((minutes % 30) / 30) * TAU,
  }
}

/** 제품 사진의 관례인 10시 10분 32초(바늘이 브랜드 이름을 가리지 않고 균형 잡혀 보임) */
export function showcaseTime(): Date {
  const date = new Date(2026, 10, 13, 10, 10, 32, 0)
  return date
}
