// 그림(픽셀)을 입자의 목표점 목록으로 바꾸는 도구입니다.
// 캔버스에 글자·실루엣을 그린 뒤 그 픽셀을 몇 칸 간격으로 훑어, 칠해진 자리만 점으로 모읍니다.

// samplePoints의 설정
export interface SampleOptions {
  /** 몇 픽셀마다 하나씩 볼지(클수록 점이 성기고 빠름) */
  step?: number
  /** 이 알파 값(0~255) 이상인 픽셀만 고릅니다. */
  threshold?: number
  /** 이 밝기(0~255) 이상인 픽셀만 고릅니다. 사진에서 밝은 윤곽만 남길 때 씁니다. */
  minLuminance?: number
}

/** 알파 채널이 threshold 이상인 픽셀을 step 간격으로 골라 [x0, y0, x1, y1, …]로 돌려줍니다. */
export function samplePoints(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  { step = 4, threshold = 128, minLuminance = 0 }: SampleOptions = {},
): Float32Array {
  const points: number[] = []
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      // RGBA는 픽셀마다 4바이트이므로 (y × 너비 + x) × 4가 그 픽셀의 시작 위치입니다.
      const i = (y * width + x) * 4
      if (data[i + 3]! < threshold) continue
      if (minLuminance > 0) {
        // 사람 눈의 밝기 감도에 맞춘 가중치(Rec. 709): 초록이 가장 밝게, 파랑이 가장 어둡게 보입니다.
        const luminance =
          0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!
        if (luminance < minLuminance) continue
      }
      points.push(x, y)
    }
  }
  // 길이가 정해진 Float32Array로 바꿔 메모리를 줄입니다.
  return Float32Array.from(points)
}

/**
 * 점 목록에서 count개의 목표점을 고릅니다.
 * 점이 넉넉하면 겹치지 않게 무작위로 고르고(부분 피셔–예이츠 섞기), 모자라면 돌려 쓰되 jitter만큼 흩뜨립니다.
 * random을 바꿔 넣을 수 있어 테스트에서 결과를 고정할 수 있습니다.
 */
export function pickTargets(
  points: Float32Array,
  count: number,
  { jitter = 1.5, random = Math.random } = {},
): Float32Array {
  const available = points.length / 2
  const out = new Float32Array(count * 2)
  if (available === 0) return out
  if (available >= count) {
    // `Array.from({ length }, (_, index) => index)`: 0, 1, 2, … 번호 배열을 만듭니다. `_`는 쓰지 않는 인자 이름입니다.
    const order = Array.from({ length: available }, (_, index) => index)
    for (let i = 0; i < count; i += 1) {
      // 아직 고르지 않은 뒤쪽에서 하나를 뽑아 앞으로 바꿔 놓습니다. 같은 점을 두 번 고르지 않습니다.
      const j = i + Math.floor(random() * (available - i))
      const picked = order[j]!
      order[j] = order[i]!
      out[i * 2] = points[picked * 2]!
      out[i * 2 + 1] = points[picked * 2 + 1]!
    }
    return out
  }
  // 점이 모자라면 처음부터 돌려 쓰되, 두 바퀴째부터는 위치를 조금 흔들어 같은 자리에 겹치지 않게 합니다.
  for (let i = 0; i < count; i += 1) {
    const source = i % available
    const extra = i >= available ? 1 : 0
    out[i * 2] = points[source * 2]! + (random() - 0.5) * jitter * 2 * extra
    out[i * 2 + 1] =
      points[source * 2 + 1]! + (random() - 0.5) * jitter * 2 * extra
  }
  return out
}

// 캔버스에 모양을 그리는 함수의 타입(type 별칭)
type DrawShape = (
  context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  width: number,
  height: number,
) => void

/** 화면 밖 캔버스에 모양을 그려 점으로 바꿉니다. 그릴 수 없는 환경(jsdom 등)에서는 빈 목록입니다. */
export function shapePoints(
  width: number,
  height: number,
  draw: DrawShape,
  options?: SampleOptions,
): Float32Array {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  // OffscreenCanvas(화면에 붙지 않는 캔버스)가 있으면 쓰고, 없으면 DOM 캔버스를 만들어 씁니다.
  const canvas: OffscreenCanvas | HTMLCanvasElement =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement('canvas'), { width: w, height: h })
  // willReadFrequently: 픽셀을 읽을(getImageData) 캔버스라고 알려 브라우저가 CPU 메모리에 두게 합니다(읽기가 빨라짐).
  // getContext의 반환 타입이 캔버스 종류마다 달라 하나로 맞춥니다.
  const context = canvas.getContext('2d', { willReadFrequently: true }) as
    OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null
  if (!context) return new Float32Array(0)
  draw(context, w, h)
  return samplePoints(context.getImageData(0, 0, w, h).data, w, h, options)
}
