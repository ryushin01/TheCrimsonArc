// 구성기의 선택(문자판·케이스·스트랩·조명·방향)을 주소의 검색어로 읽고 쓰는 파일입니다. 주소를 복사하면 같은 조합을 다시 열 수 있습니다. 주소는 외부 입력이므로 허용된 값만 받고 나머지는 기본값으로 둡니다.

import {
  CASE_IDS,
  DEFAULT_CONFIG,
  DIAL_IDS,
  LIGHT_IDS,
  STRAP_IDS,
  type WatchConfig,
} from '@/entities/watch'

// 구성기에서 시계를 보는 방향
/** 구성기에서 시계를 보는 방향 */
export const VIEWS = ['front', 'side', 'back'] as const
export type WatchView = (typeof VIEWS)[number]
export const DEFAULT_VIEW: WatchView = 'front'

// 주소에 담는 조합 키 네 가지
const CONFIG_KEYS = ['dial', 'case', 'strap', 'light'] as const

// 주소 값이 허용 목록에 있을 때만 쓰고, 아니면 기본값입니다(외부 입력 검증, 타입 단언 없이).
function pick<T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.find((item) => item === value) ?? fallback
}

/**
 * 주소에 공유된 조합이 담겼는지. 기본 조합과 다른 문자판·케이스·스트랩·조명이나 방향이 있을 때만 그렇습니다.
 * (기본값은 주소에 쓰지 않으며, 모르는 값은 기본값으로 읽으므로 공유된 조합이 아닙니다.)
 */
export function hasSharedConfig(search: string): boolean {
  const { config, view } = readConfig(search)
  return (
    view !== DEFAULT_VIEW ||
    CONFIG_KEYS.some((key) => config[key] !== DEFAULT_CONFIG[key])
  )
}

/** 주소의 `?dial=…&case=…&strap=…&light=…&view=…`에서 조합을 읽습니다. 없거나 모르는 값은 기본값입니다. */
export function readConfig(search: string): {
  config: WatchConfig
  view: WatchView
} {
  const params = new URLSearchParams(search)
  return {
    config: {
      dial: pick(params.get('dial'), DIAL_IDS, DEFAULT_CONFIG.dial),
      case: pick(params.get('case'), CASE_IDS, DEFAULT_CONFIG.case),
      strap: pick(params.get('strap'), STRAP_IDS, DEFAULT_CONFIG.strap),
      light: pick(params.get('light'), LIGHT_IDS, DEFAULT_CONFIG.light),
    },
    view: pick(params.get('view'), VIEWS, DEFAULT_VIEW),
  }
}

/**
 * 조합을 담은 주소의 검색 부분(`?…`, 없으면 빈 문자열)을 만듭니다.
 * 기본값은 빼서 주소를 짧게 두고, 다른 매개변수(`?debug` 등)는 그대로 둡니다.
 */
export function writeConfig(
  search: string,
  config: WatchConfig,
  view: WatchView,
): string {
  // 기존 검색어를 복사해 시작하므로 `?debug` 같은 다른 매개변수는 그대로 남습니다.
  const params = new URLSearchParams(search)
  for (const key of CONFIG_KEYS) {
    if (config[key] === DEFAULT_CONFIG[key]) params.delete(key)
    else params.set(key, config[key])
  }
  if (view === DEFAULT_VIEW) params.delete('view')
  else params.set('view', view)
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** 이 조합으로 구성기(#colors)를 바로 여는 공유 주소 */
export function shareUrl(
  location: Pick<Location, 'origin' | 'pathname'>,
  config: WatchConfig,
  view: WatchView,
): string {
  return `${location.origin}${location.pathname}${writeConfig('', config, view)}#colors`
}
