// pixel 슬라이스의 공개 API: 픽셀 아트 편집의 바탕인 RGBA 버퍼와 그리기·합성·크기 바꾸기 함수들

export {
  type PixelBuffer,
  type Rgba,
  TRANSPARENT,
  cloneBuffer,
  createBuffer,
  getPixel,
  hexToRgba,
  inBounds,
  isEmptyBuffer,
  rgbaToHex,
  sameColor,
  setPixel,
} from './buffer'
// 합성: 레이어 겹치기, 어니언 스킨 물들이기, 배경 깔기
export { blendOver, flattenOnto, tint } from './compose'
// 그리기: 붓 찍기, 선, 채우기
export { floodFill, line, stamp } from './draw'
// 크기 바꾸기: 픽셀 아트 확대(최근접)와 사진 축소(영역 평균)
export { fitWithin, placeCentered, resizeArea, resizeNearest } from './resize'
