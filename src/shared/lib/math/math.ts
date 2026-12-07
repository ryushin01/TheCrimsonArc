// 애니메이션·캔버스에서 자주 쓰는 수학 함수 모음입니다.
// 모두 입력만으로 결과가 정해지는 순수 함수라 테스트하기 쉽고(math.test.ts), 어디서 불러도 부작용이 없습니다.

/** 값을 [min, max] 범위 안으로 자릅니다. 기본값을 주면(min = 0) 인자를 빼고 불러도 됩니다. */
export function clamp(value: number, min = 0, max = 1): number {
  // 먼저 min보다 작지 않게(Math.max) 올린 뒤, max보다 크지 않게(Math.min) 내립니다.
  return Math.min(max, Math.max(min, value))
}

/**
 * 선형 보간(Lerp, Linear interpolation): a에서 b로 t(0~1)만큼 나아간 값.
 * t가 0이면 a, 1이면 b, 0.5면 정확히 가운데입니다.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** lerp의 반대: value가 a~b 사이 어디쯤인지 0~1로 돌려줍니다. */
export function inverseLerp(a: number, b: number, value: number): number {
  // a와 b가 같으면 0으로 나누게 되므로(Infinity·NaN) 미리 0을 돌려줍니다.
  return a === b ? 0 : (value - a) / (b - a)
}

/**
 * 한 범위의 값을 다른 범위로 옮깁니다. 예: 스크롤 200~800px을 투명도 0~1로.
 * 기본으로 결과를 출력 범위 안으로 자릅니다(clampResult = true).
 */
export function mapRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  clampResult = true,
): number {
  const t = inverseLerp(inMin, inMax, value)
  return lerp(outMin, outMax, clampResult ? clamp(t) : t)
}

/**
 * 프레임 간격(dt, 초)과 상관없이 같은 빠르기로 목표값을 따라가는 lerp입니다.
 * 그냥 lerp(current, target, 0.1)을 매 프레임 부르면 120Hz 화면에서는 60Hz보다 두 배 빨리 따라갑니다.
 * 1 - e^(-λ·dt)(지수 감쇠)를 쓰면 화면 주사율이 달라도 1초 뒤의 위치가 같습니다. lambda가 클수록 빨리 따라갑니다.
 */
export function damp(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt))
}

/** edge0~edge1 사이를 부드럽게 0→1로 잇는 곡선(처음과 끝이 완만한 S자)입니다. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp(inverseLerp(edge0, edge1, x))
  // 3t² - 2t³: 양 끝에서 기울기가 0이라 움직임이 갑자기 시작하거나 멈추지 않습니다.
  return t * t * (3 - 2 * t)
}

/**
 * 0→1→0으로 올라갔다 내려오는 종 모양 구간 값입니다.
 * in 구간(inStart~inEnd)에서 차오르고 out 구간(outStart~outEnd)에서 사라집니다. 스크롤에 따라 문구를 띄웠다 지울 때 씁니다.
 */
export function bell(
  x: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  return smoothstep(inStart, inEnd, x) * (1 - smoothstep(outStart, outEnd, x))
}

/**
 * 움직임에 쓸 프레임 간격(초)을 정합니다.
 * - 필요할 때만 그리는 장면(frameloop="demand")에서 쉬었다 다시 그린 첫 프레임(resumed)은 쉰 시간까지 delta에 들어 있습니다.
 * 그대로 쓰면 움직임이 한 번에 튀므로 한 프레임(1/60초)으로 칩니다.
 * - 이어서 움직이는 동안에는 느린 기기에서도 실제 시간을 따르도록 0.1초까지 그대로 씁니다.
 */
export function stepDelta(delta: number, resumed = false): number {
  return resumed ? 1 / 60 : Math.min(delta, 0.1)
}
