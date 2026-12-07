// 첫 화면 인트로(조디악 다이얼)를 보여 줄지 정하는 규칙입니다. 판단은 순수 함수(shouldShowIntro)로 분리해 환경을 값으로 넣어 테스트합니다.

import { motionStore } from '@/shared/lib/motion'
import { navigationType } from '@/shared/lib/scroll'
import { hasSharedConfig } from '../model/config-url'

/** 이번 탭에서 인트로를 이미 봤는지 남기는 sessionStorage 키 */
export const INTRO_SEEN_KEY = 'crimson-arc:intro'

/** 인트로를 보여 줄지 정하는 데 쓰는 지금 상태 */
export interface IntroEnv {
  /** 주소의 ?intro 값. '1'이면 늘 보여 주고(확인·화면 찍기용), '0'이면 건너뜁니다. */
  force: string | null
  /** 주소의 #구간 */
  hash: string
  /** 주소에 구성기 조합(`?dial=…` 등)이 담겼는지. 주소창 주소를 그대로 공유하면 #구간 없이 옵니다. */
  shared: boolean
  /** 이 페이지에 어떻게 들어왔는지 (새로 열기, 새로고침, 뒤로·앞으로) */
  navigation: NavigationTimingType | 'unknown'
  /** 이번 탭에서 이미 봤는지 */
  seen: boolean
  /** 운영체제의 '동작 줄이기' */
  reduced: boolean
  /** 머리글의 '움직임 멈춤' */
  paused: boolean
}

/**
 * 첫 화면 인트로(조디악 다이얼)를 보여 줄지 정합니다.
 * - 회전·확대 연출이라 운영체제 '동작 줄이기'나 머리글의 '움직임 멈춤'이면 언제나 건너뜁니다.
 *   (멈춘 상태에서는 나타나기 연출이 시작 값인 투명에 멈춰 인트로가 보이지 않습니다.)
 * - ?intro=1이면 그 밖의 조건과 상관없이 보여 주고, ?intro=0이면 건너뜁니다.
 * - 구간 링크(#…)나 조합 공유 주소(?dial=… 등)로 온 경우, 새로고침·뒤로 가기, 이번 탭에서 이미 본 경우에도 건너뜁니다.
 *   (보러 온 구간·조합이나 보던 위치로 곧장 가야 하므로)
 */
// 순서가 우선순위입니다: 동작 줄임/멈춤 → ?intro 강제 → 구간·공유 주소 → 새로고침·뒤로 가기 → 이미 봄.
export function shouldShowIntro(env: IntroEnv): boolean {
  if (env.reduced || env.paused) return false
  if (env.force === '1') return true
  if (env.force === '0') return false
  if (env.hash || env.shared) return false
  if (env.navigation === 'reload' || env.navigation === 'back_forward') {
    return false
  }
  return !env.seen
}

// sessionStorage는 막힌 환경(비공개 창 등)에서 예외를 던질 수 있어 try로 감쌉니다.
function readSeen(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === 'seen'
  } catch {
    return false
  }
}

/** 브라우저에서 지금 상태를 읽습니다. */
export function readIntroEnv(): IntroEnv {
  const { reduced, paused } = motionStore.get()
  return {
    force: new URLSearchParams(window.location.search).get('intro'),
    hash: window.location.hash,
    shared: hasSharedConfig(window.location.search),
    navigation: navigationType(),
    seen: readSeen(),
    reduced,
    paused,
  }
}

/** 이번 탭에서는 인트로를 다시 보여 주지 않도록 남깁니다. */
export function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, 'seen')
  } catch {
    // 저장하지 못하면 다음에 들어올 때 다시 보여 줄 뿐입니다.
  }
}

/** 인트로가 쓰는 글꼴(fonts.css의 Zen Dots). 로딩 화면이 함께 기다리게 `showFontLoader`에 넘깁니다. */
const INTRO_FONTS = ['400 1em "Zen Dots"']

/** 이번 방문에 인트로가 뜨면 그 글꼴 목록, 건너뛰면 빈 목록(쓰지 않는 글꼴을 받지 않게) */
export function introFonts(): readonly string[] {
  return shouldShowIntro(readIntroEnv()) ? INTRO_FONTS : []
}
