// gif 슬라이스의 공개 API: 외부 라이브러리 없이 직접 만든 GIF 인코더(만들기)·디코더(읽기)와 색 줄이기(양자화)입니다.
// GIF는 한 장에 색을 최대 256개만 쓸 수 있어, 그림의 색을 팔레트로 줄이고(quantize) 색 번호를 LZW로 압축해(lzw) 파일로 씁니다(encode).

export {
  type AnimationFrame,
  type EncodeAnimationInput,
  type EncodeAnimationResult,
  type GifFrameOptions,
  type GifWriterOptions,
  GifWriter,
  encodeAnimation,
  toDelayCs,
} from './encode'
// GIF 읽기: 가져온 GIF를 프레임별 RGBA로 풉니다.
export {
  type DecodeOptions,
  type DecodedGif,
  type GifFrameVisit,
  type GifInfo,
  GifDecodeError,
  decodeGif,
  fromDelayCs,
  interlaceRowMap,
  visitGifFrames,
} from './decode'
// LZW 압축·해제(GIF의 그림 데이터 압축 방식)
export { lzwDecode, lzwEncode } from './lzw'
// 색 줄이기: 수많은 색을 256색 이하 팔레트로 고릅니다.
export {
  ALPHA_THRESHOLD,
  type PaletteResult,
  buildPalette,
  createNearestColor,
  mapToIndices,
} from './quantize'
