// GIF 파일을 읽어 프레임별 RGBA 픽셀로 푸는 디코더입니다(스튜디오의 'GIF 열기'가 씁니다).
// 바이트를 앞에서부터 차례로 읽으며(pos) 블록 종류(0x21 확장, 0x2C 이미지, 0x3B 끝)에 따라 처리합니다.
// GIF의 프레임은 '앞 화면 위에 덧그리는 조각'이라, 화면(screen) 하나를 두고 프레임마다 덧그린 결과를 넘깁니다.

import { lzwDecode } from './lzw'

// GIF 파일 전체 정보
export interface GifInfo {
  width: number
  height: number
  /** 반복 횟수. 0이면 무한 반복, null이면 반복 정보 없음 */
  loopCount: number | null
  frameCount: number
}

// visitGifFrames가 프레임마다 넘겨주는 값
export interface GifFrameVisit {
  /** 이 프레임까지 합성한 화면. 다음 프레임에서 같은 배열을 계속 쓰므로 보관하려면 복사(slice)하세요. */
  rgba: Uint8ClampedArray
  delayMs: number
  index: number
}

// 디코더 설정: 너무 큰 파일로 메모리가 터지지 않게 한도를 둡니다.
export interface DecodeOptions {
  /** 이 수만큼 프레임을 읽으면 멈춥니다. */
  maxFrames?: number
  /** 가로·세로 최대 크기. 넘으면 오류를 냅니다. */
  maxDimension?: number
}

// GIF를 읽다 생긴 오류. 오류 종류를 instanceof로 구분해 사용자에게 알맞은 안내를 보여 줄 수 있습니다.
// `extends Error`로 기본 오류를 이어받고, name을 바꿔 콘솔에서도 구분되게 합니다.
export class GifDecodeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GifDecodeError'
  }
}

/** GIF 표시 지연(1/100초)을 브라우저처럼 해석해 ms로 바꿉니다. 0~1은 대부분의 브라우저처럼 0.1초로 봅니다. */
export function fromDelayCs(delayCs: number): number {
  return delayCs <= 1 ? 100 : delayCs * 10
}

// 인터레이스 GIF는 줄을 네 번에 나눠 보냅니다: 0번부터 8줄마다, 4번부터 8줄마다, 2번부터 4줄마다, 1번부터 2줄마다.
// (천천히 받던 시절, 일부만 받아도 흐릿한 전체 그림이 먼저 보이게 하려던 방식)
const INTERLACE_PASSES: ReadonlyArray<readonly [number, number]> = [
  [0, 8],
  [4, 8],
  [2, 4],
  [1, 2],
]

/** 인터레이스된 줄 순서를 실제 줄 번호로 바꾸는 표. map[받은 순서] = 실제 y */
export function interlaceRowMap(height: number): Uint32Array {
  const map = new Uint32Array(height)
  let row = 0
  for (const [start, step] of INTERLACE_PASSES) {
    for (let y = start; y < height; y += step) {
      map[row] = y
      row += 1
    }
  }
  return map
}

/**
 * GIF를 프레임 단위로 풀어 합성 결과를 차례로 visit에 넘깁니다.
 * 처리 방식(disposal) 1·2·3과 투명색, 지역 색표, 인터레이스를 지원합니다. visit이 false를 돌려주면 멈춥니다.
 * 모든 프레임을 배열에 모으지 않고 하나씩 넘겨, 미리보기처럼 몇 장만 필요할 때 메모리를 아낍니다.
 */
export function visitGifFrames(
  bytes: Uint8Array,
  // `void | false`: 아무것도 돌려주지 않거나 false(멈추라는 뜻)를 돌려줍니다.
  visit: (frame: GifFrameVisit) => void | false,
  options: DecodeOptions = {},
): GifInfo {
  const { maxFrames = Infinity, maxDimension = 4096 } = options
  // 지금 읽을 바이트 위치
  let pos = 0
  // n바이트가 남아 있는지 확인하고, 없으면 '끊긴 파일' 오류를 냅니다. 범위 밖을 읽어 이상한 값이 나오는 것을 막습니다.
  const need = (n: number) => {
    if (pos + n > bytes.length) {
      throw new GifDecodeError('GIF 파일이 중간에 끊겨 있습니다.')
    }
  }
  // 한 바이트를 읽고 위치를 한 칸 옮깁니다.
  const u8 = () => {
    need(1)
    const v = bytes[pos]
    pos += 1
    return v
  }
  // 16비트 정수(리틀 엔디언: 작은 자리 바이트가 먼저)를 읽습니다.
  const u16 = () => {
    need(2)
    const v = bytes[pos] | (bytes[pos + 1] << 8)
    pos += 2
    return v
  }
  // 하위 블록들(길이 1바이트 + 내용)을 길이 0이 나올 때까지 읽어 하나로 이어 붙입니다.
  const readSubBlocks = (): Uint8Array => {
    const chunks: Uint8Array[] = []
    let total = 0
    // `for (;;)`는 조건 없는 무한 반복입니다. 안에서 break로 빠져나옵니다.
    for (;;) {
      if (pos >= bytes.length) break
      const size = u8()
      if (size === 0) break
      need(size)
      chunks.push(bytes.subarray(pos, pos + size))
      total += size
      pos += size
    }
    const out = new Uint8Array(total)
    let at = 0
    for (const chunk of chunks) {
      out.set(chunk, at)
      at += chunk.length
    }
    return out
  }
  // 내용이 필요 없는 하위 블록은 읽지 않고 건너뜁니다.
  const skipSubBlocks = () => {
    for (;;) {
      if (pos >= bytes.length) return
      const size = u8()
      if (size === 0) return
      pos += size
    }
  }

  // 처음 6바이트는 서명 'GIF87a' 또는 'GIF89a'입니다.
  need(6)
  // `...`(전개)로 바이트 배열을 낱개 인자로 펼쳐 글자 코드를 문자열로 바꿉니다.
  const signature = String.fromCharCode(...bytes.subarray(0, 6))
  if (signature !== 'GIF87a' && signature !== 'GIF89a') {
    throw new GifDecodeError('GIF 파일이 아닙니다.')
  }
  pos = 6
  const width = u16()
  const height = u16()
  if (width === 0 || height === 0)
    throw new GifDecodeError('GIF 크기가 0입니다.')
  if (width > maxDimension || height > maxDimension) {
    throw new GifDecodeError(
      `GIF가 너무 큽니다. 가로·세로 ${maxDimension}픽셀 이하만 열 수 있습니다.`,
    )
  }
  // 논리 화면 서술자의 묶음 바이트(전역 색표 있음·크기)
  const screenFlags = u8()
  u8() // 배경색 번호 (브라우저처럼 투명으로 처리)
  u8() // 화소 비율
  // 전역 색표: 모든 프레임이 함께 쓰는 팔레트(없을 수도 있음)
  let globalTable: Uint8Array | null = null
  if (screenFlags & 0x80) {
    // 아래 3비트가 n이면 색표는 2^(n+1)색 × 3바이트입니다.
    const size = 3 * (1 << ((screenFlags & 7) + 1))
    need(size)
    globalTable = bytes.subarray(pos, pos + size)
    pos += size
  }

  // 지금까지 합성한 화면(RGBA). 처음에는 모두 투명(0)입니다.
  const screen = new Uint8ClampedArray(width * height * 4)
  let loopCount: number | null = null
  let frameCount = 0

  // 그래픽 제어 확장(GCE)에서 읽은 값: 바로 다음 이미지 한 장에만 적용됩니다.
  let gceDisposal = 0
  let gceDelayCs = 0
  let gceTransparent = -1

  // 앞 프레임의 처리 방식과 영역. 다음 프레임을 그리기 직전에 적용합니다.
  let previousDisposal = 0
  let previousRect: [number, number, number, number] | null = null
  // 처리 방식 3(이전 상태로 되돌림)일 때 되돌릴 화면 사본
  let restoreSnapshot: Uint8ClampedArray | null = null

  while (pos < bytes.length && frameCount < maxFrames) {
    // 블록 종류를 나타내는 첫 바이트
    const block = u8()
    // 0x3B: 파일 끝
    if (block === 0x3b) break

    // 0x21: 확장 블록. 다음 바이트(label)로 종류를 구분합니다.
    if (block === 0x21) {
      const label = u8()
      // 0xF9: 그래픽 제어 확장(지연·투명·처리 방식)
      if (label === 0xf9) {
        const size = u8()
        need(size)
        const flags = bytes[pos]
        gceDisposal = (flags >> 2) & 7
        gceDelayCs = bytes[pos + 1] | (bytes[pos + 2] << 8)
        gceTransparent = flags & 1 ? bytes[pos + 3] : -1
        pos += size
        skipSubBlocks()
        // 0xFF: 응용 확장. 'NETSCAPE2.0'이면 반복 횟수가 들어 있습니다.
      } else if (label === 0xff) {
        const size = u8()
        need(size)
        const id = String.fromCharCode(...bytes.subarray(pos, pos + size))
        pos += size
        const data = readSubBlocks()
        if ((id === 'NETSCAPE2.0' || id === 'ANIMEXTS1.0') && data[0] === 1) {
          loopCount = data[1] | (data[2] << 8)
        }
        // 주석·평문 확장 등 쓰지 않는 확장은 건너뜁니다.
      } else {
        skipSubBlocks()
      }
      continue
    }

    // 0x2C(이미지 서술자)도 아니면 깨진 파일입니다.
    if (block !== 0x2c) {
      throw new GifDecodeError('GIF 블록 구조를 읽을 수 없습니다.')
    }

    // 이미지 서술자: 이 조각의 위치·크기와 묶음 바이트
    const left = u16()
    const top = u16()
    const w = u16()
    const h = u16()
    const flags = u8()
    let table = globalTable
    // 지역 색표: 이 프레임만 쓰는 팔레트가 있으면 전역 색표 대신 씁니다.
    if (flags & 0x80) {
      const size = 3 * (1 << ((flags & 7) + 1))
      need(size)
      table = bytes.subarray(pos, pos + size)
      pos += size
    }
    // LZW 최소 코드 크기는 2~11만 허락합니다(12비트 사전 한도).
    const minCodeSize = u8()
    if (minCodeSize < 2 || minCodeSize > 11) {
      throw new GifDecodeError('GIF 압축 정보가 잘못되었습니다.')
    }
    const data = readSubBlocks()
    if (!table) throw new GifDecodeError('GIF에 색표가 없습니다.')
    // 크기 0인 조각은 그릴 것이 없으니 GCE만 비우고 넘어갑니다.
    if (w === 0 || h === 0) {
      gceDisposal = 0
      gceDelayCs = 0
      gceTransparent = -1
      continue
    }

    // 앞 프레임의 처리 방식을 적용합니다. 2: 앞 조각 영역을 투명으로 지움, 3: 앞 프레임 전의 화면으로 되돌림
    if (previousDisposal === 2 && previousRect) {
      // 튜플 구조 분해: [x, y, w, h]를 한 번에 꺼냅니다.
      const [px, py, pw, ph] = previousRect
      // 화면 밖으로 나간 조각도 있으므로 화면 범위로 잘라 지웁니다.
      for (let y = Math.max(0, py); y < Math.min(height, py + ph); y += 1) {
        const start = (y * width + Math.max(0, px)) * 4
        const end = (y * width + Math.min(width, px + pw)) * 4
        screen.fill(0, start, end)
      }
    } else if (previousDisposal === 3 && restoreSnapshot) {
      screen.set(restoreSnapshot)
    }
    // 이 프레임이 3(되돌림)이면 그리기 전 화면을 복사해 둡니다.
    restoreSnapshot = gceDisposal === 3 ? screen.slice() : null

    // 압축을 풀어 색 번호 배열을 얻습니다.
    const indices = lzwDecode(data, minCodeSize, w * h)
    // 묶음 바이트의 0x40이 인터레이스 표시입니다.
    const rowMap = flags & 0x40 ? interlaceRowMap(h) : null
    const colorCount = table.length / 3
    for (let row = 0; row < h; row += 1) {
      const y = top + (rowMap ? rowMap[row] : row)
      if (y < 0 || y >= height) continue
      for (let x = 0; x < w; x += 1) {
        const sx = left + x
        if (sx >= width) break
        const index = indices[row * w + x]
        // 투명색 번호이거나 색표 밖 번호면 그리지 않고 아래(앞 프레임)가 비치게 둡니다.
        if (index === gceTransparent || index >= colorCount) continue
        // 화면 배열에서 이 픽셀의 시작 위치(RGBA 4바이트씩)
        const o = (y * width + sx) * 4
        screen[o] = table[index * 3]
        screen[o + 1] = table[index * 3 + 1]
        screen[o + 2] = table[index * 3 + 2]
        screen[o + 3] = 255
      }
    }

    // 합성한 화면을 넘깁니다. visit이 false를 돌려주면 아래에서 멈춥니다.
    const keepGoing = visit({
      rgba: screen,
      delayMs: fromDelayCs(gceDelayCs),
      index: frameCount,
    })
    frameCount += 1
    previousDisposal = gceDisposal
    previousRect = [left, top, w, h]
    // GCE 값은 한 장에만 쓰이므로 비웁니다.
    gceDisposal = 0
    gceDelayCs = 0
    gceTransparent = -1
    if (keepGoing === false) break
  }

  if (frameCount === 0) throw new GifDecodeError('GIF에 그림이 없습니다.')
  return { width, height, loopCount, frameCount }
}

// decodeGif의 결과: GIF 정보 + 모든 프레임
// `extends`로 GifInfo의 속성을 물려받고 frames를 더합니다.
export interface DecodedGif extends GifInfo {
  frames: { rgba: Uint8ClampedArray; delayMs: number }[]
}

/** GIF의 모든 프레임을 합성된 RGBA로 풉니다. 프레임마다 화면을 복사해 모읍니다. */
export function decodeGif(
  bytes: Uint8Array,
  options: DecodeOptions = {},
): DecodedGif {
  // `DecodedGif['frames']`: 타입의 한 속성 타입만 꺼내 쓰는 '인덱스 접근 타입'
  const frames: DecodedGif['frames'] = []
  const info = visitGifFrames(
    bytes,
    ({ rgba, delayMs }) => {
      // visitGifFrames는 같은 화면 배열을 계속 고쳐 쓰므로 slice()로 복사해야 앞 프레임이 덮이지 않습니다.
      frames.push({ rgba: rgba.slice(), delayMs })
    },
    options,
  )
  // 객체 전개(`...info`)로 정보를 펼치고 frames를 더한 새 객체를 돌려줍니다.
  return { ...info, frames }
}
