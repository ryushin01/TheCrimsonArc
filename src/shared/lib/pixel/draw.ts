// 픽셀 아트의 그리기 도구(붓, 선, 채우기) 알고리즘입니다. 화면이 아니라 버퍼(배열)에 그리므로 테스트로 결과를 바로 확인할 수 있습니다.

import { type PixelBuffer, type Rgba, inBounds, setPixel } from './buffer'

/**
 * size×size 정사각 붓을 (x, y)에 찍습니다.
 * 홀수 크기는 가운데를, 짝수 크기는 오른쪽 아래로 한 칸 치우친 곳을 채웁니다.
 */
export function stamp(
  buffer: PixelBuffer,
  x: number,
  y: number,
  size: number,
  color: Rgba,
): void {
  // 붓의 왼쪽 위 모서리가 (x, y)에서 얼마나 떨어져 있는지
  const half = Math.floor((size - 1) / 2)
  const x0 = x - half
  const y0 = y - half
  for (let dy = 0; dy < size; dy += 1) {
    for (let dx = 0; dx < size; dx += 1) {
      setPixel(buffer, x0 + dx, y0 + dy, color)
    }
  }
}

/**
 * 두 점을 브레젠험(Bresenham) 알고리즘으로 잇고, 지나는 픽셀마다 붓을 찍습니다.
 * 마우스를 빨리 움직이면 pointermove 사이에 칸이 비므로, 지난 점과 지금 점을 선으로 이어 끊기지 않게 합니다.
 */
export function line(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: Rgba,
): void {
  // 브레젠험: 나눗셈·소수 없이 정수 덧셈만으로 '직선에 가장 가까운 칸'을 한 칸씩 고릅니다.
  // dx는 양수, dy는 음수로 두어 오차(err) 하나로 x·y 어느 쪽으로 갈지 정합니다.
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  // 나아갈 방향(+1 또는 -1)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx + dy
  let x = x0
  let y = y0
  for (;;) {
    stamp(buffer, x, y, size, color)
    if (x === x1 && y === y1) break
    // 오차를 보고 x로 한 칸, y로 한 칸, 또는 둘 다(대각선) 움직입니다.
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
}

/**
 * (x, y)와 같은 색으로 상하좌우가 이어진 영역을 color로 채웁니다(페인트 통, 스캔라인 방식).
 * 완전히 투명한 픽셀은 RGB 값과 상관없이 같은 색으로 봅니다. 바뀐 픽셀이 있으면 true를 돌려줍니다.
 */
export function floodFill(
  buffer: PixelBuffer,
  x: number,
  y: number,
  color: Rgba,
): boolean {
  if (!inBounds(buffer, x, y)) return false
  const { width, height, data } = buffer
  const start = (y * width + x) * 4
  // 처음 누른 자리의 색(target)
  const tr = data[start]
  const tg = data[start + 1]
  const tb = data[start + 2]
  const ta = data[start + 3]

  const targetIsTransparent = ta === 0
  // 같은 색으로 칠하면 바뀌는 것이 없으므로 바로 끝냅니다(무한 반복도 막음).
  if (targetIsTransparent && color[3] === 0) return false
  if (
    !targetIsTransparent &&
    tr === color[0] &&
    tg === color[1] &&
    tb === color[2] &&
    ta === color[3]
  ) {
    return false
  }

  // 이 위치(i)의 픽셀이 처음 누른 색과 같은지
  const matches = (i: number) =>
    targetIsTransparent
      ? data[i + 3] === 0
      : data[i] === tr &&
        data[i + 1] === tg &&
        data[i + 2] === tb &&
        data[i + 3] === ta

  const paint = (i: number) => {
    data[i] = color[0]
    data[i + 1] = color[1]
    data[i + 2] = color[2]
    data[i + 3] = color[3]
  }

  // 재귀 대신 배열을 스택으로 씁니다. 큰 그림에서 재귀를 쓰면 호출 스택이 넘칩니다(stack overflow).
  // [x, y] 쌍으로 넣고 꺼낼 때는 반대 순서(y 먼저)로 꺼냅니다.
  const stack: number[] = [x, y]
  while (stack.length > 0) {
    // stack.length > 0을 확인했으므로 pop()은 undefined가 아닙니다.
    const sy = stack.pop() as number
    const sx = stack.pop() as number
    const row = sy * width
    // 이미 칠했거나 다른 색이면 건너뜁니다.
    if (!matches((row + sx) * 4)) continue

    // 스캔라인: 한 점에서 왼쪽·오른쪽 끝까지 같은 색을 찾아 가로 한 줄을 한 번에 칠합니다. 점마다 스택에 넣는 것보다 빠릅니다.
    let left = sx
    while (left > 0 && matches((row + left - 1) * 4)) left -= 1
    let right = sx
    while (right < width - 1 && matches((row + right + 1) * 4)) right += 1

    for (let i = left; i <= right; i += 1) paint((row + i) * 4)

    // 칠한 줄의 바로 위·아래 줄에서 '같은 색이 이어지는 구간'마다 시작점 하나씩만 스택에 넣습니다.
    for (const ny of [sy - 1, sy + 1]) {
      if (ny < 0 || ny >= height) continue
      const nrow = ny * width
      let inRun = false
      for (let i = left; i <= right; i += 1) {
        if (matches((nrow + i) * 4)) {
          if (!inRun) {
            stack.push(i, ny)
            inRun = true
          }
        } else {
          inRun = false
        }
      }
    }
  }
  return true
}
