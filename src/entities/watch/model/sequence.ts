// 스크롤 시퀀스(시계가 돌고 분해되는 이미지 192장)의 규칙입니다. 주소 만들기, 화면에 맞는 크기·형식 고르기, 장면별 각도를 계산합니다.
// 스크롤 위치 → 프레임 번호 → 그 프레임의 시계 각도·분해 정도로 이어집니다.

import { smoothstep } from '@/shared/lib/math'

/**
 * 스크롤 시퀀스: 앞 128장은 2.8125°씩 한 바퀴 돌고, 뒤 64장은 3/4 각도로 돌며 분해됩니다.
 * 프레임 간격이 촘촘할수록 스크롤이 부드럽지만 받을 용량도 늘어납니다.
 */
export const SEQUENCE_FRAMES = 192
export const TURN_FRAMES = 128
/** 분해가 시작되는 진행도(0~1) */
export const EXPLODE_START = TURN_FRAMES / (SEQUENCE_FRAMES - 1)

/** 화면에 그릴 크기와 기기 배율에 맞춰 고르는 프레임 한 변의 길이(px) */
export const SEQUENCE_SIZES = { sm: 540, lg: 960 } as const
// keyof typeof 객체: 객체의 키('sm' | 'lg')를 타입으로 씁니다.
export type SequenceSize = keyof typeof SEQUENCE_SIZES
export type SequenceFormat = 'avif' | 'webp'

/** i번째 프레임 파일 주소(public/sequence/{크기}/{번호}.{형식}) */
export function sequenceFrameUrl(
  index: number,
  size: SequenceSize,
  format: SequenceFormat,
  base: string = import.meta.env.BASE_URL,
): string {
  return `${base}sequence/${size}/${String(index).padStart(3, '0')}.${format}`
}

/** 화면에 그릴 길이(CSS px)와 기기 배율로 프레임 크기를 고릅니다. 배율은 2까지만 셉니다. */
export function pickSequenceSize(cssSize: number, dpr: number): SequenceSize {
  // 작은 프레임을 15%까지는 늘려 그려도 티가 덜 나므로 그 이상일 때만 큰 프레임을 받습니다.
  return cssSize * Math.min(dpr, 2) > SEQUENCE_SIZES.sm * 1.15 ? 'lg' : 'sm'
}

/** 받을 프레임 묶음을 고릅니다. 큰 프레임은 AVIF로만 만들어 두고, AVIF를 못 읽는 브라우저는 작은 WebP를 늘려 그립니다. */
export function sequenceSource(
  avif: boolean,
  cssSize: number,
  dpr: number,
): { size: SequenceSize; format: SequenceFormat } {
  if (!avif) return { size: 'sm', format: 'webp' }
  return { size: pickSequenceSize(cssSize, dpr), format: 'avif' }
}

// 프레임 하나의 시계 상태(기울기 2축과 분해 정도)
export interface FrameState {
  rotationX: number
  rotationY: number
  explode: number
}

// 프레임 번호 → 시계 상태. 앞부분은 한 바퀴 돌고, 뒷부분은 돌면서 분해됩니다.
export function frameState(
  index: number,
  total = SEQUENCE_FRAMES,
  turn = TURN_FRAMES,
): FrameState {
  if (index < turn) {
    return {
      rotationX: -0.12,
      rotationY: (index / turn) * Math.PI * 2,
      explode: 0,
    }
  }
  // 뒷부분 진행도 t(0~1)를 smoothstep으로 완만하게 해 분해가 갑자기 시작·멈추지 않게 합니다.
  const t = smoothstep(0, Math.max(1, total - turn - 1), index - turn)
  return {
    rotationX: -0.12 + t * 0.34,
    rotationY: -t * 0.95,
    explode: t,
  }
}
