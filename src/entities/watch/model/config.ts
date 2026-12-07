// 시계 구성기의 선택지(문자판·케이스·스트랩·조명)를 정의하는 파일입니다. 화면의 견본, 공유 주소, 3D 재질이 모두 여기 값을 읽습니다.

/**
 * 선택지 id를 견본에 보여 줄 차례대로 적은 목록. `as const`로 글자 그대로의 읽기 전용 튜플로 만들고, 타입도 이 목록에서 뽑습니다.
 * (Object.keys(...) as 타입[]로 단언하는 대신 목록을 한 번만 적어 타입과 값이 어긋나지 않게 합니다.)
 */
export const DIAL_IDS = ['black', 'crimson', 'navy', 'snow'] as const
export const CASE_IDS = ['steel', 'titanium', 'dlc'] as const
export const STRAP_IDS = ['leather', 'crimson', 'bracelet'] as const
export const LIGHT_IDS = ['studio', 'sunset', 'night'] as const

// `(typeof DIAL_IDS)[number]`: 배열 값들의 유니온 타입('black' | 'crimson' | …)을 만듭니다.
export type DialId = (typeof DIAL_IDS)[number]
export type CaseId = (typeof CASE_IDS)[number]
export type StrapId = (typeof STRAP_IDS)[number]
export type LightId = (typeof LIGHT_IDS)[number]

// 구성기가 들고 있는 조합: 네 가지 선택
export interface WatchConfig {
  dial: DialId
  case: CaseId
  strap: StrapId
  light: LightId
}

// 처음 보이는 조합. Readonly로 실수로 고치지 못하게 합니다.
export const DEFAULT_CONFIG: Readonly<WatchConfig> = {
  dial: 'black',
  case: 'steel',
  strap: 'leather',
  light: 'studio',
}

// 문자판 하나의 정의(이름, 바탕색, 인쇄색)
export interface DialOption {
  name: string
  /** 다이얼 바탕 */
  base: string
  /** 숫자·눈금 인쇄 */
  print: string
  /**
   * 크림슨 인쇄(문구·6시 상징·초침)를 이 문자판에서만 다른 색으로 그릴 때.
   * 바탕이 같은 빨강이라 ARC_COLOR가 묻히는 문자판에만 둡니다.
   */
  ink?: string
}

export const DIALS: Record<DialId, DialOption> = {
  black: {
    name: '매트 블랙',
    base: '#101012',
    print: '#f1efe8',
  },
  crimson: {
    name: '크림슨 래커',
    base: '#6d0d1f',
    print: '#fff3ec',
    ink: '#fff3ec',
  },
  navy: {
    name: '딥 네이비',
    base: '#0f1a2e',
    print: '#eef1f6',
  },
  snow: {
    name: '스노우 화이트',
    base: '#e8e5dd',
    print: '#17171a',
  },
}

export interface CaseOption {
  name: string
  color: string
  roughness: number
}

export const CASES: Record<CaseId, CaseOption> = {
  steel: { name: '비드블라스트 스틸', color: '#c3c7cc', roughness: 0.42 },
  titanium: { name: '그레이드 5 티타늄', color: '#8d9197', roughness: 0.34 },
  dlc: { name: '블랙 DLC', color: '#2a2b2f', roughness: 0.36 },
}

export interface StrapOption {
  name: string
  color: string
  roughness: number
}

/** 파일럿 워치처럼 기본은 리벳을 박은 가죽 스트랩입니다. */
export const STRAPS: Record<StrapId, StrapOption> = {
  leather: { name: '블랙 가죽', color: '#151518', roughness: 0.72 },
  crimson: { name: '크림슨 가죽', color: '#5e0d1c', roughness: 0.68 },
  bracelet: { name: 'H-링크 브레이슬릿', color: '#c3c7cc', roughness: 0.42 },
}

export interface LightOption {
  name: string
  description: string
}

// 조명 id → 이름과 설명. Record<LightId, …>는 모든 id에 값이 있어야 한다고 TypeScript가 검사합니다.
export const LIGHTS: Record<LightId, LightOption> = {
  studio: {
    name: '스튜디오',
    description: '흰 소프트박스로 금속의 결을 드러냅니다.',
  },
  sunset: { name: '노을', description: '따뜻한 주광과 크림슨 역광' },
  night: { name: '야광', description: '불을 끄면 핸즈와 인덱스가 빛납니다.' },
}

/** 베젤의 크림슨 호: 비행 구간 시간을 재는 처음 15분 */
export const CRIMSON_ARC_MINUTES = 15

/** 시계의 크림슨 호(베젤 15분 구간, 문자판 상징, 무브먼트 브리지)가 함께 쓰는 색(#8B0000) */
export const ARC_COLOR = '#8b0000'
