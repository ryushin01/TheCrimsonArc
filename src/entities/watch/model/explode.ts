// 분해 장면(스크롤하면 시계가 부품으로 펼쳐짐)에서 부품마다 얼마나 떨어질지 정하는 표입니다.

import { smoothstep } from '@/shared/lib/math'

/** 분해할 수 있는 부품 이름. 문자열 리터럴 유니온이라 오타를 내면 타입 오류가 납니다. */
export type WatchPart =
  | 'crystal'
  | 'bezel'
  | 'hands'
  | 'dial'
  | 'chapter'
  | 'bridges'
  | 'arcBridge'
  | 'gears'
  | 'balance'
  | 'plate'
  | 'rotor'
  | 'case'
  | 'crown'
  | 'caseback'
  | 'strap'

// 앞쪽 부품은 크리스털 방향(+Z)으로, 무브먼트는 케이스 뒤(-Z)로 차례로 빠져나옵니다. 값은 mm이고 explode=1일 때의 이동 거리입니다.
// `{ x?: number; … }`: 축마다 선택 값이라 적지 않은 축은 0으로 읽습니다.
export const EXPLODE_OFFSETS: Record<
  WatchPart,
  { x?: number; y?: number; z?: number }
> = {
  crystal: { z: 30 },
  bezel: { z: 22 },
  hands: { z: 16 },
  chapter: { z: 11 },
  dial: { z: 9 },
  plate: { z: -21.6 },
  gears: { z: -28.7 },
  bridges: { z: -34.1 },
  arcBridge: { z: -39.4 },
  balance: { z: -38.8, x: 5 },
  rotor: { z: -41.8 },
  case: {},
  crown: { x: 10 },
  caseback: { z: -48 },
  strap: { z: -4 },
}

/** 분해할 때 줄이 위·아래로 벌어지는 거리(mm) */
export const STRAP_SPREAD = 9

/** 완전히 분해했을 때 앞뒤 부품 묶음의 가운데가 원점에 오도록 미는 거리(mm) */
export const EXPLODE_CENTER_SHIFT = 13

/** 부드럽게 들어갔다 나오는 분해 곡선(smoothstep)을 적용한 부품 위치 */
export function explodeOffset(
  part: WatchPart,
  explode: number,
): { x: number; y: number; z: number } {
  // explode(0~1)를 그대로 곱하면 시작·끝이 딱딱하므로 smoothstep으로 완만하게 만듭니다.
  const eased = smoothstep(0, 1, explode)
  const offset = EXPLODE_OFFSETS[part]
  return {
    // `??`: 그 축 값을 적지 않았으면 0
    x: (offset.x ?? 0) * eased,
    y: (offset.y ?? 0) * eased,
    z: (offset.z ?? 0) * eased,
  }
}
