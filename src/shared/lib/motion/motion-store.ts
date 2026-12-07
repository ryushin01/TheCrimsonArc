// 움직임 설정을 한곳에서 관리하는 작은 '외부 저장소(external store)'입니다.
// - reduced: 운영체제의 '동작 줄이기'(prefers-reduced-motion) 설정
// - paused: 머리글의 '움직임 멈춤' 버튼으로 자동 연출을 멈췄는지(접근성 WCAG 2.2.2: 5초 넘게 움직이는 것은 멈출 수 있어야 함)
// React 바깥(캔버스 루프, CSS)에서도 읽어야 해서 React 상태 대신 모듈 변수에 두고, useSyncExternalStore로 React와 잇습니다.

import { useSyncExternalStore } from 'react'

// 저장소가 들고 있는 값의 모양
export interface MotionState {
  /** 운영체제의 '동작 줄이기' 설정 */
  reduced: boolean
  /** 자동으로 움직이는 연출(회전, 흐르는 글자 등)을 멈췄는지 */
  paused: boolean
}

// 브라우저 저장소 키. 같은 주소(ryushin01.github.io)를 다른 프로젝트와 함께 쓰므로 'crimson-arc:'로 시작해 겹치지 않게 합니다.
const STORAGE_KEY = 'crimson-arc:motion'
const QUERY = '(prefers-reduced-motion: reduce)'

// 값이 바뀔 때 알릴 함수들. Set은 같은 함수를 두 번 넣지 않습니다.
type Listener = () => void
const listeners = new Set<Listener>()
// 처음 읽을 때 만들어 둡니다(null이면 아직 만들기 전).
let state: MotionState | null = null
// 사용자가 직접 고른 값. 고른 적이 없으면(null) 운영체제 설정을 따릅니다.
let storedChoice: 'paused' | 'playing' | null = null

// 저장해 둔 선택을 읽습니다. 사생활 보호 모드 등에서는 localStorage가 오류를 낼 수 있어 try로 감쌉니다.
function readStored(): 'paused' | 'playing' | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    // 저장값은 바깥 입력이므로 아는 값('paused'·'playing')인지 확인하고 씁니다.
    return value === 'paused' || value === 'playing' ? value : null
  } catch {
    return null
  }
}

// 새 상태를 적용합니다: 저장하고, html의 data-motion 속성(CSS가 읽음)을 바꾸고, 듣는 쪽에 알립니다.
function apply(next: MotionState) {
  state = next
  if (typeof document !== 'undefined') {
    // base.css의 [data-motion='paused'] 규칙이 CSS 애니메이션을 멈춥니다.
    document.documentElement.dataset.motion = next.paused ? 'paused' : 'playing'
    document.documentElement.dataset.reducedMotion = String(next.reduced)
  }
  for (const listener of listeners) listener()
}

// 상태가 없으면 처음 한 번 만듭니다(지연 초기화). 모듈을 불러오기만 해서는 아무 일도 일어나지 않게 하려는 것입니다.
function ensureState(): MotionState {
  if (state) return state
  // 서버·테스트처럼 window가 없으면 기본값을 돌려줍니다.
  if (typeof window === 'undefined') return { reduced: false, paused: false }
  const media = window.matchMedia(QUERY)
  storedChoice = readStored()
  const initial: MotionState = {
    reduced: media.matches,
    // 직접 고른 값이 있으면 그것을, 없으면 '동작 줄이기'를 켠 사람에게는 처음부터 멈춘 상태로 보여 줍니다.
    paused: storedChoice ? storedChoice === 'paused' : media.matches,
  }
  apply(initial)
  // 운영체제 설정이 바뀌면(페이지를 연 채로 설정을 바꿈) 바로 따라갑니다.
  media.addEventListener('change', (event) => {
    const current = ensureState()
    apply({
      reduced: event.matches,
      // 직접 고른 적이 없으면 운영체제 설정을 따라갑니다.
      paused: storedChoice ? current.paused : event.matches,
    })
  })
  return initial
}

// 바깥에서 쓰는 저장소: 지금 값 읽기(get), 바뀜 구독(subscribe), 멈춤 바꾸기(setPaused)
export const motionStore = {
  get: ensureState,
  // 구독 함수는 '구독을 끊는 함수'를 돌려줍니다(useSyncExternalStore의 약속).
  subscribe(listener: Listener): () => void {
    ensureState()
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  setPaused(paused: boolean): void {
    storedChoice = paused ? 'paused' : 'playing'
    try {
      window.localStorage.setItem(STORAGE_KEY, storedChoice)
    } catch {
      // 저장하지 못해도 이번 방문 동안은 적용됩니다.
    }
    // 객체 전개로 지금 상태를 복사하고 paused만 바꾼 새 객체를 만듭니다(불변 갱신). 같은 객체를 고치면 React가 바뀐 줄 모릅니다.
    apply({ ...ensureState(), paused })
  },
}

// 서버 렌더링용 고정값. 렌더마다 새 객체를 만들면 useSyncExternalStore가 '계속 바뀐다'고 보고 무한 렌더에 빠지므로 밖에 하나만 둡니다.
const serverState: MotionState = { reduced: false, paused: false }

// React 컴포넌트에서 움직임 상태를 읽는 훅. 값이 바뀌면 이 훅을 쓴 컴포넌트만 다시 그립니다.
// 반환 타입 `MotionState & {...}`는 상태에 setPaused 함수를 더한 모양입니다.
export function useMotion(): MotionState & {
  setPaused: (paused: boolean) => void
} {
  // useSyncExternalStore(구독, 지금 값, 서버 값): React 바깥 저장소를 안전하게 읽는 React 공식 방법입니다.
  // 동시성 렌더링에서도 한 화면 안의 컴포넌트들이 서로 다른 값을 보지 않게(tearing 방지) 해 줍니다.
  const current = useSyncExternalStore(
    motionStore.subscribe,
    motionStore.get,
    () => serverState,
  )
  return { ...current, setPaused: motionStore.setPaused }
}
