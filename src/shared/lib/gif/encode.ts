// GIF89a 파일을 만드는 인코더입니다. 파일은 대략 이렇게 생겼습니다.
// 머리말('GIF89a', 크기) → 전역 색표(팔레트) → [반복 설정] → 프레임마다 [그래픽 제어(지연·투명) + 이미지(LZW 압축 데이터)] → 끝 표시(0x3B)
// 각 칸의 바이트 값(0x21, 0xF9 등)은 GIF 명세에 정해진 '이것은 무슨 블록인지' 표시입니다.

import { ByteWriter } from './byte-writer'
import { lzwEncode } from './lzw'
import {
  ALPHA_THRESHOLD,
  buildPalette,
  createNearestColor,
  mapToIndices,
} from './quantize'

// GifWriter를 만들 때 넘기는 설정
export interface GifWriterOptions {
  width: number
  height: number
  /** 전역 색표(rgb 3바이트씩, 최대 256색) */
  palette: Uint8Array
  /** 반복 횟수. 0이면 무한 반복, 없으면 반복 확장 블록을 쓰지 않아 한 번만 재생됩니다. */
  loop?: number
}

// 프레임 하나를 더할 때의 설정
export interface GifFrameOptions {
  /** 다음 프레임까지 기다릴 시간(1/100초 단위, GIF 명세의 단위) */
  delayCs: number
  // 투명으로 쓸 색 번호(없으면 투명 없음)
  transparentIndex?: number
  /**
   * 다음 프레임을 그리기 전에 이 프레임을 어떻게 치울지: 0 미지정, 1 남겨 둠, 2 배경으로 지움, 3 이전 상태로 되돌림
   * `0 | 1 | 2 | 3`처럼 값 몇 개만 허락하는 타입을 리터럴 유니온이라고 합니다.
   */
  disposal?: 0 | 1 | 2 | 3
  /** indices가 이미 인터레이스(1·5·3·7번째 줄 순서로 띄엄띄엄) 줄 순서일 때 true */
  interlaced?: boolean
}

// 색 수를 담을 수 있는 최소 비트 수. 예: 5색 → 3비트(8칸). GIF 색표는 2의 거듭제곱 크기여야 합니다.
function tableBits(colorCount: number): number {
  let bits = 1
  while (1 << bits < colorCount) bits += 1
  return bits
}

/** GIF89a 파일을 한 프레임씩 씁니다. 만들 때 머리말·색표를 쓰고, addFrame으로 프레임을 더한 뒤 finish로 끝냅니다. */
export class GifWriter {
  // readonly: 생성자에서 정한 뒤로는 바꾸지 않는 필드
  private readonly out = new ByteWriter()
  private readonly width: number
  private readonly height: number
  private readonly minCodeSize: number
  private finished = false

  constructor(options: GifWriterOptions) {
    const { width, height, palette, loop } = options
    // GIF는 크기를 16비트로 적으므로 65535를 넘을 수 없습니다.
    if (width < 1 || height < 1 || width > 65535 || height > 65535) {
      throw new Error('GIF 크기는 1~65535 픽셀이어야 합니다.')
    }
    // 색표는 rgb 3바이트씩이라 길이 ÷ 3이 색 수입니다. GIF는 최소 2색이 필요합니다.
    const colorCount = Math.max(2, Math.floor(palette.length / 3))
    if (colorCount > 256) throw new Error('GIF 색표는 256색까지입니다.')
    const bits = tableBits(colorCount)
    this.width = width
    this.height = height
    // LZW 최소 코드 크기는 2비트 이상이어야 합니다(GIF 명세).
    this.minCodeSize = Math.max(2, bits)

    const out = this.out
    // 논리 화면 서술자: 서명 'GIF89a', 너비, 높이
    out.ascii('GIF89a')
    out.u16(width)
    out.u16(height)
    // 묶음 바이트: 전역 색표 있음(0x80) | 색 깊이 8비트(0x70) | 색표 크기(2^(bits)칸)
    out.byte(0x80 | 0x70 | (bits - 1))
    // 배경색 번호, 픽셀 가로세로 비율(0은 정사각형)
    out.byte(0)
    out.byte(0)
    // 색표는 2^bits칸을 꽉 채워야 하므로 남는 칸은 0(검정)으로 둡니다.
    const table = new Uint8Array((1 << bits) * 3)
    table.set(palette.subarray(0, Math.min(palette.length, table.length)))
    out.bytes(table)

    // NETSCAPE2.0 응용 확장: 사실상 표준이 된 '반복 재생' 설정 블록입니다.
    if (loop !== undefined) {
      out.bytes([0x21, 0xff, 0x0b])
      out.ascii('NETSCAPE2.0')
      out.bytes([0x03, 0x01])
      out.u16(loop)
      out.byte(0)
    }
  }

  // 프레임 하나(색 번호 배열)를 더합니다.
  addFrame(indices: Uint8Array, options: GifFrameOptions): void {
    if (this.finished)
      throw new Error('이미 끝난 GIF에는 프레임을 더할 수 없습니다.')
    if (indices.length !== this.width * this.height) {
      throw new Error('프레임 픽셀 수가 GIF 크기와 다릅니다.')
    }
    // 구조 분해 + 기본값: disposal을 주지 않으면 0, interlaced를 주지 않으면 false
    const {
      delayCs,
      transparentIndex,
      disposal = 0,
      interlaced = false,
    } = options
    const out = this.out
    const hasTransparency =
      transparentIndex !== undefined && transparentIndex >= 0

    // 그래픽 제어 확장(0x21 0xF9): 지연 시간, 치우는 방법, 투명색
    out.bytes([0x21, 0xf9, 0x04])
    // 치우는 방법을 2~4번 비트에, 투명색 사용 여부를 0번 비트에 담습니다.
    out.byte(((disposal & 7) << 2) | (hasTransparency ? 1 : 0))
    // 지연은 0~65535 사이 정수로 자릅니다.
    out.u16(Math.max(0, Math.min(65535, Math.round(delayCs))))
    out.byte(hasTransparency ? transparentIndex : 0)
    out.byte(0)

    // 이미지 서술자(0x2C): 프레임의 위치(0,0)와 크기, 인터레이스 표시(0x40)
    out.byte(0x2c)
    out.u16(0)
    out.u16(0)
    out.u16(this.width)
    out.u16(this.height)
    out.byte(interlaced ? 0x40 : 0)

    // 이미지 데이터: LZW 최소 코드 크기 다음에 압축 데이터를 255바이트 이하 묶음(하위 블록)으로 나눠 씁니다.
    out.byte(this.minCodeSize)
    const data = lzwEncode(indices, this.minCodeSize)
    for (let i = 0; i < data.length; i += 255) {
      const chunk = data.subarray(i, Math.min(i + 255, data.length))
      // 각 묶음 앞에는 그 길이를 한 바이트로 적습니다.
      out.byte(chunk.length)
      out.bytes(chunk)
    }
    // 길이 0인 묶음이 '데이터 끝' 표시입니다.
    out.byte(0)
  }

  // 끝 표시(0x3B)를 한 번만 쓰고 완성된 바이트를 돌려줍니다. 여러 번 불러도 같은 결과입니다.
  finish(): Uint8Array {
    if (!this.finished) {
      this.out.byte(0x3b)
      this.finished = true
    }
    return this.out.toBytes()
  }
}

// 움직이는 GIF로 만들 프레임 하나: RGBA 픽셀과 보여 줄 시간(ms)
export interface AnimationFrame {
  // Uint8ClampedArray: 0~255 바깥 값을 넣으면 0이나 255로 잘라 주는 바이트 배열(캔버스 ImageData가 이 형식)
  rgba: Uint8ClampedArray
  delayMs: number
}

// encodeAnimation에 넘기는 입력
export interface EncodeAnimationInput {
  width: number
  height: number
  frames: readonly AnimationFrame[]
  /** 0이면 무한 반복, 없으면 한 번만 재생 */
  loop?: number
  /** 팔레트 최대 색 수(투명색 포함, 2~256) */
  maxColors?: number
  // 디더링(점을 섞어 중간색을 흉내 냄) 사용 여부
  dither?: boolean
  // 진행률(0~1)을 알려 줄 함수. Worker에서 진행 막대를 움직이는 데 씁니다.
  onProgress?: (ratio: number) => void
}

export interface EncodeAnimationResult {
  bytes: Uint8Array
  /** 실제로 쓴 불투명 색(rgb 3바이트씩) */
  palette: Uint8Array
  // 투명을 썼는지, 색을 줄이지 않고 원래 색을 그대로 썼는지
  colorCount: number
  transparent: boolean
  exactColors: boolean
}

/** ms를 GIF의 1/100초 단위로 바꿉니다. 브라우저는 0.02초보다 짧은 지연을 0.1초로 늘려 버리므로 최소 2로 둡니다. */
export function toDelayCs(delayMs: number): number {
  return Math.max(2, Math.round(delayMs / 10))
}

/** RGBA 프레임들을 하나의 팔레트로 줄여 움직이는 GIF로 만듭니다(내보내기의 핵심 함수, Worker에서 돌아감). */
export function encodeAnimation(
  input: EncodeAnimationInput,
): EncodeAnimationResult {
  const {
    width,
    height,
    frames,
    loop,
    maxColors = 256,
    dither = false,
    onProgress,
  } = input
  // 입력이 잘못되면 일찍 알려 줍니다(빠른 실패).
  if (frames.length === 0) throw new Error('프레임이 하나 이상 있어야 합니다.')
  for (const frame of frames) {
    if (frame.rgba.length !== width * height * 4) {
      throw new Error('프레임 크기가 GIF 크기와 다릅니다.')
    }
  }

  // some: 하나라도 조건을 만족하면 true. 투명 픽셀(알파 < 128)이 있는 프레임이 하나라도 있는지 봅니다.
  const transparent = frames.some((frame) => {
    // RGBA는 4바이트씩이라 3번부터 4칸씩 건너뛰면 알파 값만 읽습니다.
    for (let i = 3; i < frame.rgba.length; i += 4) {
      if (frame.rgba[i] < ALPHA_THRESHOLD) return true
    }
    return false
  })
  const limit = Math.max(2, Math.min(256, Math.floor(maxColors)))
  // 투명색이 색표 한 칸을 쓰므로 불투명 색은 하나 덜 고릅니다.
  const opaqueLimit = transparent ? limit - 1 : limit
  const { colors, count, exact } = buildPalette(
    frames.map((frame) => frame.rgba),
    opaqueLimit,
  )

  // 투명색은 불투명 색들 바로 다음 번호에 둡니다(색표의 그 칸은 0으로 남음).
  const transparentIndex = transparent ? count : -1
  const palette = new Uint8Array((count + (transparent ? 1 : 0)) * 3)
  palette.set(colors)

  const writer = new GifWriter({ width, height, palette, loop })
  // 가장 가까운 색 찾기 함수(결과를 기억해 같은 색은 다시 계산하지 않음)
  const nearest = createNearestColor(colors, Math.max(1, count))
  frames.forEach((frame, index) => {
    const indices = mapToIndices(frame.rgba, {
      width,
      height,
      nearest,
      colors,
      transparentIndex,
      dither,
    })
    writer.addFrame(indices, {
      delayCs: toDelayCs(frame.delayMs),
      transparentIndex: transparent ? transparentIndex : undefined,
      // 투명한 곳에 이전 프레임이 비치지 않도록 지우고(2) 그립니다. 투명이 없으면 그대로 남겨 둡니다(1).
      disposal: transparent ? 2 : 1,
    })
    // `?.()`: onProgress를 넘기지 않았으면 부르지 않습니다.
    onProgress?.((index + 1) / frames.length)
  })

  return {
    bytes: writer.finish(),
    palette: colors,
    colorCount: count,
    transparent,
    exactColors: exact,
  }
}
