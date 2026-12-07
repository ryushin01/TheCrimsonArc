// 이미지를 '픽셀 아트처럼' 바꾸는 함수입니다(/editor/ 소개의 '기존 이미지 열기' 체험). 순서: 줄이기 → 색 줄이기(팔레트) → 알파를 켜짐/꺼짐 둘 중 하나로.

import {
  buildPalette,
  createNearestColor,
  mapToIndices,
} from '@/shared/lib/gif'
import { fitWithin, resizeArea } from '@/shared/lib/pixel'

// 변환 결과: 크기, 프레임들, 실제로 쓴 색 수
export interface PixelArt {
  width: number
  height: number
  frames: Uint8ClampedArray[]
  colorCount: number
}

/**
 * 이미지를 긴 변 longSide 픽셀로 줄이고 colors 색 팔레트로 바꿔 픽셀 아트처럼 만듭니다.
 * 움직이는 이미지는 모든 프레임이 같은 팔레트를 씁니다.
 */
export function pixelate(
  image: {
    width: number
    height: number
    frames: readonly Uint8ClampedArray[]
  },
  longSide: number,
  colors: number,
): PixelArt {
  // 긴 변이 longSide가 되도록 비율을 지켜 줄입니다.
  const size = fitWithin(image.width, image.height, longSide, longSide)
  // area 평균으로 줄여 픽셀 경계가 번지지 않게 합니다.
  const small = image.frames.map(
    (data) =>
      resizeArea(
        { width: image.width, height: image.height, data },
        size.width,
        size.height,
      ).data,
  )
  // 모든 프레임을 합쳐 하나의 팔레트(색 모음)를 만들어, 움직이는 이미지에서 색이 프레임마다 깜빡이지 않게 합니다.
  const palette = buildPalette(small, colors)
  // 가장 가까운 팔레트 색을 빠르게 찾는 함수(색 공간 탐색을 미리 준비)
  const nearest = createNearestColor(palette.colors, Math.max(1, palette.count))
  // 프레임마다 각 픽셀을 팔레트 번호로 바꾼 뒤 그 색으로 다시 칠합니다.
  const frames = small.map((data) => {
    const indices = mapToIndices(data, {
      width: size.width,
      height: size.height,
      nearest,
      colors: palette.colors,
      transparentIndex: -1,
    })
    const out = new Uint8ClampedArray(data.length)
    for (let p = 0; p < indices.length; p += 1) {
      const i = p * 4
      // 반투명 이하는 투명하게, 나머지는 팔레트 색으로 (픽셀 아트처럼 알파도 둘 중 하나)
      if (data[i + 3] < 128) continue
      const c = indices[p] * 3
      out[i] = palette.colors[c]
      out[i + 1] = palette.colors[c + 1]
      out[i + 2] = palette.colors[c + 2]
      out[i + 3] = 255
    }
    return out
  })
  return {
    width: size.width,
    height: size.height,
    frames,
    colorCount: palette.count,
  }
}
