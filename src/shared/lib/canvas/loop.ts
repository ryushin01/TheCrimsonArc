// 매 프레임 무언가를 그리는 '프레임 루프'를 만드는 파일입니다.
// 브라우저는 화면을 새로 그리기 직전에 requestAnimationFrame(rAF)으로 맡긴 함수를 불러 줍니다(보통 초당 60번).
// 여러 캔버스가 같은 규칙(멈추면 예약 취소, 탭 복귀 때 dt 자르기)을 따르도록 이 루프 하나를 함께 씁니다.

/**
 * 프레임을 예약·취소하는 방법을 바꿔 끼울 수 있게 한 인터페이스입니다.
 * rAF가 없는 곳(일부 Web Worker)이나 테스트에서 가짜 시계를 넣을 때 씁니다.
 */
export interface FrameScheduler {
  // callback을 다음 프레임에 부르도록 예약하고, 취소할 때 쓸 번호를 돌려줍니다.
  request(callback: (now: number) => void): number
  // 예약해 둔 프레임을 취소합니다.
  cancel(id: number): void
}

// createFrameLoop가 돌려주는 조종기. readonly는 밖에서 값을 바꿀 수 없다는 뜻입니다.
export interface FrameLoop {
  start(): void
  stop(): void
  readonly running: boolean
}

/** 창(window)과 Worker 모두에서 쓰는 기본 스케줄러입니다. */
export function defaultScheduler(): FrameScheduler {
  // globalThis는 창에서는 window, Worker에서는 self를 가리키는 공통 이름입니다.
  // `&`(교차 타입)로 '있을 수도 있는' rAF 함수 타입을 덧붙여, 없는 환경도 타입으로 다룰 수 있게 합니다.
  const scope = globalThis as typeof globalThis & {
    requestAnimationFrame?: (callback: FrameRequestCallback) => number
    cancelAnimationFrame?: (id: number) => void
  }
  // typeof로 함수가 실제로 있는지 확인한 뒤에만 씁니다(기능 감지).
  if (typeof scope.requestAnimationFrame === 'function') {
    return {
      // `!`(non-null 단언)는 바로 위에서 함수가 있음을 확인했으므로 undefined가 아니라고 TypeScript에 알려 줍니다.
      request: (callback) => scope.requestAnimationFrame!(callback),
      // `?.`(옵셔널 체이닝)는 함수가 없으면 부르지 않고 넘어갑니다.
      cancel: (id) => scope.cancelAnimationFrame?.(id),
    }
  }
  // rAF가 없으면 16ms(약 60fps) 타이머로 대신합니다.
  return {
    request: (callback) =>
      // setTimeout의 반환 타입이 환경(Node·브라우저)마다 달라 number로 맞춥니다.
      setTimeout(() => callback(performance.now()), 16) as unknown as number,
    cancel: (id) => clearTimeout(id),
  }
}

/**
 * 매 프레임 tick(dt초, 지금 시각ms)을 부르는 루프를 만듭니다.
 * - stop()은 cancelAnimationFrame으로 예약된 프레임까지 지워, 컴포넌트가 사라진 뒤 빈 캔버스에 그리지 않게 합니다.
 * - 탭을 오래 숨겼다 돌아오면 dt가 수십 초로 커져 움직임이 튀므로 0.1초로 자릅니다.
 */
export function createFrameLoop(
  tick: (dt: number, now: number) => void,
  // 기본값 매개변수: 넘기지 않으면 defaultScheduler()를 씁니다.
  scheduler: FrameScheduler = defaultScheduler(),
): FrameLoop {
  // 지금 예약된 프레임 번호(취소할 때 씀)
  let id = 0
  // 지난 프레임 시각. 0이면 아직 첫 프레임 전입니다.
  let last = 0
  let running = false

  // 이 함수는 바깥 변수(id, last, running)를 기억하는 클로저입니다. 루프마다 따로 상태를 가집니다.
  const frame = (now: number) => {
    if (!running) return
    // 첫 프레임은 지난 시각이 없으니 한 프레임(1/60초)으로 칩니다. 음수(시계 되감김)도 0으로 막습니다.
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 1 / 60
    last = now
    /** 다음 프레임을 먼저 예약해 두면 tick 안에서 stop()을 불러도 방금 예약한 것까지 취소되어 올바르게 멈춥니다. */
    id = scheduler.request(frame)
    tick(dt, now)
  }

  return {
    // 이미 돌고 있으면 두 번 예약하지 않습니다(중복 루프 방지).
    start() {
      if (running) return
      running = true
      // 다시 시작할 때는 멈춰 있던 시간이 dt에 들어가지 않게 지난 시각을 비웁니다.
      last = 0
      id = scheduler.request(frame)
    },
    stop() {
      if (!running) return
      running = false
      scheduler.cancel(id)
      id = 0
    },
    // getter: loop.running처럼 속성으로 읽지만 실제로는 지금의 running 값을 돌려주는 함수입니다.
    get running() {
      return running
    },
  }
}
