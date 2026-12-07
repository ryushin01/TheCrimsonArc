// 마우스 위치를 모으는 공용 저장소입니다. 여러 캔버스가 각자 pointermove를 듣지 않고 리스너 하나를 함께 씁니다.
// React 상태가 아니라 평범한 객체라, 매 프레임 읽어도 다시 렌더링이 일어나지 않습니다.

// 마우스 위치. 화면 가운데를 0으로 둔 값(-1~1)과 화면 좌표(px)를 함께 둡니다.
export interface PointerState {
  /** 화면 가운데가 0, 왼쪽 -1, 오른쪽 1 */
  x: number
  /** 화면 가운데가 0, 아래 -1, 위 1(three.js 좌표와 같은 방향) */
  y: number
  clientX: number
  clientY: number
  /** 마우스·펜이 한 번이라도 움직였는지 */
  active: boolean
}

const state: PointerState = {
  x: 0,
  y: 0,
  clientX: 0,
  clientY: 0,
  active: false,
}
// 지금 이 저장소를 쓰는 곳의 수(참조 카운트)
let users = 0

function onMove(event: PointerEvent) {
  // 손가락(터치)은 화면을 누를 때만 위치가 생기므로 '따라오는 효과'에 쓰지 않습니다.
  if (event.pointerType === 'touch') return
  state.clientX = event.clientX
  state.clientY = event.clientY
  // 0~1 비율을 -1~1로 바꿉니다(× 2 - 1).
  state.x = (event.clientX / window.innerWidth) * 2 - 1
  // 화면 좌표는 아래로 갈수록 커지지만 three.js는 위가 +이므로 부호를 뒤집습니다.
  state.y = -((event.clientY / window.innerHeight) * 2 - 1)
  state.active = true
}

/**
 * 마우스 위치의 '목표값'만 모읍니다. 쓰는 쪽은 매 프레임 damp(lerp)로 이 값을 부드럽게 따라갑니다.
 * 처음 쓰는 쪽이 생길 때 이벤트를 걸고, 모두 그만 쓰면 뗍니다(쓰는 곳이 없으면 비용 0).
 */
export const pointerStore = {
  // Readonly: 읽기만 하라는 표시. 값은 이 파일만 바꿉니다.
  get(): Readonly<PointerState> {
    return state
  },
  // 쓰기 시작할 때 부르고, 돌려받은 함수를 그만 쓸 때 부릅니다.
  retain(): () => void {
    users += 1
    // 첫 사용자가 생길 때만 리스너를 붙입니다. passive: true는 기본 동작을 막지 않겠다는 약속이라 스크롤이 매끄럽습니다.
    if (users === 1) {
      window.addEventListener('pointermove', onMove, { passive: true })
    }
    // 같은 정리 함수를 두 번 불러도 수가 두 번 줄지 않게 막습니다.
    let released = false
    return () => {
      if (released) return
      released = true
      users -= 1
      if (users === 0) window.removeEventListener('pointermove', onMove)
    }
  },
}
