// 픽셀 그림을 담는 RGBA 버퍼와 그 기본 연산입니다.
// 그림은 [r, g, b, a, r, g, b, a, …]처럼 한 줄로 늘어선 바이트 배열이고, (x, y) 픽셀은 (y × 너비 + x) × 4번째에서 시작합니다.

/**
 * RGBA 픽셀 버퍼(곧은 알파, 한 픽셀에 4바이트).
 * '곧은 알파(straight alpha)'는 색 값에 투명도를 미리 곱해 두지 않았다는 뜻으로, 캔버스 ImageData와 같은 방식입니다.
 */
export interface PixelBuffer {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray
}

/** 한 색 [r, g, b, a], 각 0~255. 길이 4로 정해진 읽기 전용 튜플 타입입니다. */
export type Rgba = readonly [number, number, number, number]

// 완전히 투명한 색
export const TRANSPARENT: Rgba = [0, 0, 0, 0]

// width×height 크기의 새 버퍼를 만듭니다. fill을 주면 그 색으로 채웁니다(Uint8ClampedArray는 처음에 0, 곧 투명).
export function createBuffer(
  width: number,
  height: number,
  fill?: Rgba,
): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4)
  // 투명색으로 채우는 것은 이미 0이므로 건너뜁니다.
  if (fill && fill[3] > 0) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = fill[0]
      data[i + 1] = fill[1]
      data[i + 2] = fill[2]
      data[i + 3] = fill[3]
    }
  }
  return { width, height, data }
}

// 버퍼를 통째로 복사합니다. 되돌리기 기록처럼 원본과 따로 바뀌어야 할 때 씁니다.
export function cloneBuffer(buffer: PixelBuffer): PixelBuffer {
  return {
    width: buffer.width,
    height: buffer.height,
    // TypedArray를 넣어 새로 만들면 내용이 복사됩니다(같은 메모리를 가리키지 않음).
    data: new Uint8ClampedArray(buffer.data),
  }
}

// (x, y)가 그림 안인지
export function inBounds(buffer: PixelBuffer, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < buffer.width && y < buffer.height
}

// (x, y)의 색. 그림 밖이면 투명으로 봅니다.
export function getPixel(buffer: PixelBuffer, x: number, y: number): Rgba {
  if (!inBounds(buffer, x, y)) return TRANSPARENT
  const i = (y * buffer.width + x) * 4
  const d = buffer.data
  return [d[i], d[i + 1], d[i + 2], d[i + 3]]
}

// (x, y)에 색을 칠합니다. 그림 밖이면 아무것도 하지 않습니다.
export function setPixel(
  buffer: PixelBuffer,
  x: number,
  y: number,
  color: Rgba,
): void {
  if (!inBounds(buffer, x, y)) return
  const i = (y * buffer.width + x) * 4
  const d = buffer.data
  d[i] = color[0]
  d[i + 1] = color[1]
  d[i + 2] = color[2]
  d[i + 3] = color[3]
}

/** 모든 픽셀이 완전히 투명하면 true. 알파(4번째 바이트)만 봅니다. */
export function isEmptyBuffer(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 0) return false
  }
  return true
}

// 두 색이 같은지. 둘 다 완전히 투명하면 RGB가 달라도 같은 색으로 봅니다(투명한 곳의 색은 보이지 않으니까요).
export function sameColor(a: Rgba, b: Rgba): boolean {
  if (a[3] === 0 && b[3] === 0) return true
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]
}

/** '#rgb' 또는 '#rrggbb'를 불투명한 RGBA로 바꿉니다. 읽을 수 없는 값이면 오류를 냅니다. */
export function hexToRgba(hex: string): Rgba {
  const value = hex.trim().replace(/^#/, '')
  // 짧은 표기 '#f0a'는 글자마다 두 번 써서 '#ff00aa'로 늘립니다.
  const full =
    value.length === 3
      ? value
          .split('')
          .map((c) => c + c)
          .join('')
      : value
  // 정규식으로 16진수 6글자인지 확인합니다(i는 대소문자 무시).
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    throw new Error(`색상 값 "${hex}"을(를) 읽을 수 없습니다.`)
  }
  // 16진수 문자열을 숫자 하나로 읽은 뒤, 비트 시프트로 r·g·b 바이트를 떼어 냅니다.
  const n = Number.parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]
}

// RGBA를 '#rrggbb'로 바꿉니다(알파는 버림). padStart(2, '0')로 한 자리 값 앞에 0을 채웁니다.
export function rgbaToHex(color: Rgba): string {
  return `#${[color[0], color[1], color[2]]
    .map((c) => c.toString(16).padStart(2, '0'))
    .join('')}`
}
