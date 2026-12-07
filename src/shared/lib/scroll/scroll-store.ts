// 페이지 스크롤 위치와 속도를 담아 두는 작은 저장소입니다.
// 캔버스·3D 연출은 매 프레임 이 값을 읽고, 스크롤 이벤트를 각자 듣지 않습니다.

// 저장소가 들고 있는 값
export interface ScrollState {
  /** 지금 스크롤 위치(px) */
  y: number
  /** 프레임당 이동량. 부드러운 스크롤일 때는 lenis가 계산한 값 */
  velocity: number
}

// 값이 바뀔 때 부를 함수의 타입
type Listener = (state: ScrollState) => void

// 모듈 안에 하나만 있는 상태(싱글턴). 같은 객체를 고쳐 쓰므로 매번 새 객체를 만들지 않습니다.
const state: ScrollState = { y: 0, velocity: 0 }
const listeners = new Set<Listener>()

/** 페이지 스크롤 위치를 한곳에 모아 둡니다. 3D 무대와 섹션 연출이 매 프레임 읽습니다. */
export const scrollStore = {
  get(): Readonly<ScrollState> {
    return state
  },
  // Partial<T>: T의 모든 속성을 선택(?)으로 만든 타입. 일부만 넘겨 바꿀 수 있습니다.
  set(next: Partial<ScrollState>): void {
    // Object.assign으로 넘긴 속성만 덮어씁니다.
    Object.assign(state, next)
    for (const listener of listeners) listener(state)
  },
  // 구독하고, 구독을 끊는 함수를 돌려받습니다.
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
