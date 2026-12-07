// 색 줄이기(양자화, quantization): 그림에 쓰인 수많은 색을 GIF가 담을 수 있는 256색 이하로 고르는 파일입니다.
// 1) 색이 한도 안이면 원래 색을 그대로 씁니다(픽셀 아트는 대부분 이 경우).
// 2) 넘으면 '메디안 컷'으로 색 공간을 상자로 나눠 상자마다 평균색 하나를 고릅니다.
// 3) 픽셀마다 가장 가까운 팔레트 색 번호를 찾고, 원하면 디더링으로 오차를 이웃 픽셀에 나눠 줍니다.

/** 알파(불투명도)가 이 값보다 작으면 투명으로 봅니다. GIF는 반투명이 없어 '투명 또는 불투명' 둘 중 하나입니다. */
export const ALPHA_THRESHOLD = 128

// buildPalette의 결과
export interface PaletteResult {
  /** rgb 3바이트씩 */
  colors: Uint8Array
  count: number
  /** 색 수가 한도 안이라 원래 색을 그대로 쓴 경우 true */
  exact: boolean
}

// 색을 셀 때 채널마다 위 5비트만 봐서(32단계) 비슷한 색을 한 칸(bin)에 모읍니다. 32×32×32 = 32768칸.
const HISTOGRAM_BITS = 5
const HISTOGRAM_SIZE = 1 << (HISTOGRAM_BITS * 3)

// 메디안 컷의 상자: bins 배열의 [start, end) 구간과 그 안의 색 범위·픽셀 수
interface Box {
  start: number
  end: number
  population: number
  rMin: number
  rMax: number
  gMin: number
  gMax: number
  bMin: number
  bMax: number
}

/**
 * 여러 프레임이 함께 쓸 팔레트를 만듭니다(프레임마다 다른 팔레트면 깜빡이므로 하나로).
 * 불투명한 색이 maxColors 이하면 그대로 쓰고, 넘으면 메디안 컷으로 줄입니다.
 */
export function buildPalette(
  frames: readonly Uint8ClampedArray[],
  maxColors: number,
  alphaThreshold = ALPHA_THRESHOLD,
): PaletteResult {
  const limit = Math.max(1, Math.min(256, Math.floor(maxColors)))
  // 정확한 색 → 팔레트 번호. 한도를 넘는 순간 overflow로 바꾸고 더 세지 않습니다.
  const exactColors = new Map<number, number>()
  let overflow = false

  // 칸마다 픽셀 수와 rgb 합(나중에 평균색을 내려고)을 모읍니다. 합은 커질 수 있어 Float64Array에 둡니다.
  const counts = new Uint32Array(HISTOGRAM_SIZE)
  const sumR = new Float64Array(HISTOGRAM_SIZE)
  const sumG = new Float64Array(HISTOGRAM_SIZE)
  const sumB = new Float64Array(HISTOGRAM_SIZE)
  const shift = 8 - HISTOGRAM_BITS

  for (const rgba of frames) {
    for (let i = 0; i < rgba.length; i += 4) {
      // 투명 픽셀은 색표에 넣지 않습니다.
      if (rgba[i + 3] < alphaThreshold) continue
      const r = rgba[i]
      const g = rgba[i + 1]
      const b = rgba[i + 2]
      if (!overflow) {
        // rgb 세 바이트를 숫자 하나(24비트)로 합쳐 Map의 키로 씁니다. 문자열 키보다 빠릅니다.
        const key = (r << 16) | (g << 8) | b
        if (!exactColors.has(key)) {
          if (exactColors.size >= limit) overflow = true
          else exactColors.set(key, exactColors.size)
        }
      }
      // 위 5비트씩 잘라 15비트 칸 번호를 만듭니다.
      const bin =
        ((r >> shift) << (HISTOGRAM_BITS * 2)) |
        ((g >> shift) << HISTOGRAM_BITS) |
        (b >> shift)
      counts[bin] += 1
      sumR[bin] += r
      sumG[bin] += g
      sumB[bin] += b
    }
  }

  // 한도 안이면 처음 본 순서대로 원래 색을 색표에 적습니다.
  if (!overflow) {
    const colors = new Uint8Array(exactColors.size * 3)
    // `for...of`로 Map을 돌면 [키, 값] 쌍이 나오고, 배열 구조 분해로 바로 꺼냅니다.
    for (const [key, index] of exactColors) {
      colors[index * 3] = (key >> 16) & 255
      colors[index * 3 + 1] = (key >> 8) & 255
      colors[index * 3 + 2] = key & 255
    }
    return { colors, count: exactColors.size, exact: true }
  }

  return medianCut(counts, sumR, sumG, sumB, limit)
}

// 메디안 컷: 색이 담긴 칸들을 상자 하나로 시작해, 가장 '나눌 가치가 있는' 상자를 가장 넓은 채널 축으로 반씩 나누기를 한도까지 되풀이합니다.
function medianCut(
  counts: Uint32Array,
  sumR: Float64Array,
  sumG: Float64Array,
  sumB: Float64Array,
  limit: number,
): PaletteResult {
  const mask = (1 << HISTOGRAM_BITS) - 1
  // 비어 있지 않은 칸 번호만 모읍니다.
  const occupied: number[] = []
  for (let bin = 0; bin < HISTOGRAM_SIZE; bin += 1) {
    if (counts[bin] > 0) occupied.push(bin)
  }
  const bins = Int32Array.from(occupied)
  // 칸 번호에서 r(0)·g(1)·b(2) 값을 꺼내는 함수
  const channel = (bin: number, c: 0 | 1 | 2) =>
    (bin >> (HISTOGRAM_BITS * (2 - c))) & mask

  // [start, end) 구간의 칸들로 상자를 만들고 색 범위와 픽셀 수를 셉니다.
  const makeBox = (start: number, end: number): Box => {
    const box: Box = {
      start,
      end,
      population: 0,
      rMin: mask,
      rMax: 0,
      gMin: mask,
      gMax: 0,
      bMin: mask,
      bMax: 0,
    }
    for (let i = start; i < end; i += 1) {
      const bin = bins[i]
      const r = channel(bin, 0)
      const g = channel(bin, 1)
      const b = channel(bin, 2)
      box.population += counts[bin]
      box.rMin = Math.min(box.rMin, r)
      box.rMax = Math.max(box.rMax, r)
      box.gMin = Math.min(box.gMin, g)
      box.gMax = Math.max(box.gMax, g)
      box.bMin = Math.min(box.bMin, b)
      box.bMax = Math.max(box.bMax, b)
    }
    return box
  }

  // 상자의 부피(색 범위의 곱). 넓게 퍼진 상자일수록 큽니다.
  const volume = (box: Box) =>
    (box.rMax - box.rMin + 1) *
    (box.gMax - box.gMin + 1) *
    (box.bMax - box.bMin + 1)

  const boxes: Box[] = [makeBox(0, bins.length)]
  // 처음 절반은 많이 쓰인 상자부터, 나머지는 넓고 많이 쓰인 상자부터 나눕니다(MMCQ 방식). 자주 쓰인 색을 먼저 살리고, 뒤에서 드문 색도 챙깁니다.
  const populationPhase = Math.floor(limit * 0.5)

  while (boxes.length < limit) {
    const byVolume = boxes.length >= populationPhase
    let pick = -1
    let best = -1
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i]
      // 칸이 하나뿐인 상자는 더 나눌 수 없습니다.
      if (box.end - box.start < 2) continue
      const score = byVolume ? box.population * volume(box) : box.population
      if (score > best) {
        best = score
        pick = i
      }
    }
    // 나눌 상자가 없으면 한도보다 적은 색으로 끝냅니다.
    if (pick === -1) break

    const box = boxes[pick]
    const ranges = [
      box.rMax - box.rMin,
      // 사람 눈은 초록에 민감하므로 초록 범위를 조금 크게 셉니다.
      (box.gMax - box.gMin) * 1.2,
      box.bMax - box.bMin,
    ]
    // 가장 넓은 채널 축을 고릅니다.
    const axis = (
      ranges[1] >= ranges[0] && ranges[1] >= ranges[2]
        ? 1
        : ranges[0] >= ranges[2]
          ? 0
          : 2
    ) as 0 | 1 | 2

    // 그 축의 값으로 상자 안 칸들을 정렬해 제자리에 다시 씁니다.
    const slice = Array.from(bins.subarray(box.start, box.end))
    slice.sort((a, b) => channel(a, axis) - channel(b, axis))
    bins.set(slice, box.start)

    // 픽셀 수가 절반이 되는 지점(중앙값, median)에서 나눕니다. 그래서 '메디안 컷'입니다.
    const half = box.population / 2
    let running = 0
    let split = box.start + 1
    for (let i = box.start; i < box.end - 1; i += 1) {
      running += counts[bins[i]]
      split = i + 1
      if (running >= half) break
    }
    // splice(위치, 1, 새것1, 새것2): 상자 하나를 지우고 그 자리에 둘로 나눈 상자를 넣습니다.
    boxes.splice(pick, 1, makeBox(box.start, split), makeBox(split, box.end))
  }

  // 상자마다 담긴 픽셀의 평균색을 팔레트 색으로 씁니다.
  const colors = new Uint8Array(boxes.length * 3)
  boxes.forEach((box, index) => {
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let i = box.start; i < box.end; i += 1) {
      const bin = bins[i]
      r += sumR[bin]
      g += sumG[bin]
      b += sumB[bin]
      n += counts[bin]
    }
    colors[index * 3] = Math.round(r / n)
    colors[index * 3 + 1] = Math.round(g / n)
    colors[index * 3 + 2] = Math.round(b / n)
  })
  return { colors, count: boxes.length, exact: false }
}

/** 팔레트에서 가장 가까운 색 번호를 찾는 함수를 만듭니다. 결과를 Map에 기억해 같은 색은 다시 계산하지 않습니다(메모이제이션). */
export function createNearestColor(
  colors: Uint8Array,
  count: number,
): (r: number, g: number, b: number) => number {
  const cache = new Map<number, number>()
  return (r, g, b) => {
    const key = (r << 16) | (g << 8) | b
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    let best = 0
    let bestDistance = Infinity
    for (let i = 0; i < count; i += 1) {
      const dr = colors[i * 3] - r
      const dg = colors[i * 3 + 1] - g
      const db = colors[i * 3 + 2] - b
      // 색 거리: 차이의 제곱합. 눈이 민감한 초록(4)·파랑(3)·빨강(2) 순으로 가중치를 줍니다. 제곱근은 크기 비교에 필요 없어 생략합니다.
      const distance = dr * dr * 2 + dg * dg * 4 + db * db * 3
      if (distance < bestDistance) {
        bestDistance = distance
        best = i
        // 똑같은 색을 찾았으면 더 볼 필요가 없습니다.
        if (distance === 0) break
      }
    }
    cache.set(key, best)
    return best
  }
}

// mapToIndices의 설정
export interface MapOptions {
  width: number
  height: number
  nearest: (r: number, g: number, b: number) => number
  colors: Uint8Array
  /** 투명 픽셀에 쓸 색 번호. 없으면 -1 */
  transparentIndex: number
  alphaThreshold?: number
  /** 플로이드–스타인버그 오차 확산(디더링) 사용 여부 */
  dither?: boolean
}

/** RGBA 픽셀을 팔레트 색 번호 배열로 바꿉니다. */
export function mapToIndices(
  rgba: Uint8ClampedArray,
  options: MapOptions,
): Uint8Array {
  const {
    width,
    height,
    nearest,
    colors,
    transparentIndex,
    alphaThreshold = ALPHA_THRESHOLD,
    dither = false,
  } = options
  const pixelCount = width * height
  const indices = new Uint8Array(pixelCount)

  // 디더링 없이: 픽셀마다 가장 가까운 색을 고르면 끝입니다.
  if (!dither) {
    for (let p = 0; p < pixelCount; p += 1) {
      const i = p * 4
      if (rgba[i + 3] < alphaThreshold && transparentIndex >= 0) {
        indices[p] = transparentIndex
      } else {
        indices[p] = nearest(rgba[i], rgba[i + 1], rgba[i + 2])
      }
    }
    return indices
  }

  // 디더링: 고른 색과 원래 색의 차이(오차)를 아직 처리하지 않은 이웃 픽셀에 나눠 줘, 넓게 보면 원래 색에 가깝게 보이게 합니다.
  const error = new Float32Array(pixelCount * 3)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x
      const i = p * 4
      if (rgba[i + 3] < alphaThreshold && transparentIndex >= 0) {
        indices[p] = transparentIndex
        continue
      }
      // 원래 색 + 앞 픽셀들에서 넘어온 오차
      const r = clampByte(rgba[i] + error[p * 3])
      const g = clampByte(rgba[i + 1] + error[p * 3 + 1])
      const b = clampByte(rgba[i + 2] + error[p * 3 + 2])
      const index = nearest(r, g, b)
      indices[p] = index
      // 이번 픽셀의 오차
      const er = r - colors[index * 3]
      const eg = g - colors[index * 3 + 1]
      const eb = b - colors[index * 3 + 2]
      // 오차를 (dx, dy) 방향의 이웃에 weight만큼 나눠 줍니다. 그림 밖이면 버립니다.
      const spread = (dx: number, dy: number, weight: number) => {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || nx >= width || ny >= height) return
        const q = (ny * width + nx) * 3
        error[q] += er * weight
        error[q + 1] += eg * weight
        error[q + 2] += eb * weight
      }
      // 플로이드–스타인버그 비율: 오른쪽 7/16, 왼쪽 아래 3/16, 바로 아래 5/16, 오른쪽 아래 1/16(합이 1)
      spread(1, 0, 7 / 16)
      spread(-1, 1, 3 / 16)
      spread(0, 1, 5 / 16)
      spread(1, 1, 1 / 16)
    }
  }
  return indices
}

// 0~255로 자르고 정수로 반올림합니다. 중첩 삼항 연산자(a ? b : c ? d : e)입니다.
function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value)
}
