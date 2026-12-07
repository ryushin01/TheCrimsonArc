// 이미지 파일(PNG·JPG·WebP·GIF)을 열어 편집용 RGBA 프레임으로 바꾸는 파일입니다. 형식·크기를 검사해 사용자가 고칠 수 있는 한국어 오류를 던집니다.
// 정적 이미지는 브라우저 디코더(createImageBitmap), 움직이는 GIF는 직접 만든 디코더(shared/lib/gif)로 풉니다. 후자는 프레임마다 합성이 필요해서입니다.

import { LIMITS } from '@/shared/config'
import { formatBytes } from '@/shared/lib/download'
import { GifDecodeError, visitGifFrames } from '@/shared/lib/gif'
import { fitWithin, resizeArea } from '@/shared/lib/pixel'

// 읽어 온 이미지: 줄인 크기와 원래 크기, 프레임 목록(GIF는 여러 장)
export interface ImportedImage {
  /** 확장자를 뺀 파일 이름 */
  name: string
  width: number
  height: number
  originalWidth: number
  originalHeight: number
  fps: number
  /** 프레임마다 width×height×4 RGBA */
  frames: Uint8ClampedArray[]
  animated: boolean
}

// 화면에 그대로 보여 줄 수 있는 읽기 오류. instanceof로 일반 오류와 구분합니다.
export class ImageImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImageImportError'
  }
}

// 확장자 → MIME 형식 표(브라우저가 type을 비워 줄 때 대비)
const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
}

export const ACCEPTED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
] as const
// <input accept>에 넣을 문자열: 확장자와 MIME을 함께 적어 파일 선택창이 걸러 줍니다.
export const ACCEPT_ATTRIBUTE =
  '.png,.jpg,.jpeg,.gif,.webp,image/png,image/jpeg,image/gif,image/webp'
export const ACCEPTED_LABEL = 'PNG · JPG · GIF · WebP'

/** 브라우저가 type을 비워 두는 경우 확장자로 형식을 알아냅니다. */
export function detectType(file: Pick<File, 'name' | 'type'>): string | null {
  if ((ACCEPTED_TYPES as readonly string[]).includes(file.type))
    return file.type
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return TYPES[extension] ?? null
}

// 확장자를 뺀 파일 이름(없으면 '이미지')
export function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '') || '이미지'
}

// 읽기 옵션: 최대 크기·프레임 수(기본값은 LIMITS)
export interface ReadImageOptions {
  /** 가로·세로 최대 크기. 넘으면 비율을 지켜 줄입니다. */
  maxSize?: number
  maxFrames?: number
}

/**
 * 이미지 파일을 열어 편집할 수 있는 RGBA 프레임으로 바꿉니다.
 * 움직이는 GIF는 프레임마다 합성해 읽고, 큰 그림은 maxSize 안으로 줄입니다.
 */
// 형식과 크기를 검사한 뒤 GIF와 그 밖의 형식으로 나눠 읽습니다.
export async function readImageFile(
  file: File,
  {
    maxSize = LIMITS.maxSize,
    maxFrames = LIMITS.maxFrames,
  }: ReadImageOptions = {},
): Promise<ImportedImage> {
  const type = detectType(file)
  if (!type) {
    throw new ImageImportError(
      `‘${file.name}’은(는) 열 수 없는 형식입니다. ${ACCEPTED_LABEL} 이미지를 골라 주세요.`,
    )
  }
  if (file.size > LIMITS.maxFileBytes) {
    throw new ImageImportError(
      `‘${file.name}’이(가) 너무 큽니다(${formatBytes(file.size)}). ${formatBytes(LIMITS.maxFileBytes)} 이하 이미지를 골라 주세요.`,
    )
  }
  const name = baseName(file.name)
  if (type === 'image/gif') return readGif(file, name, maxSize, maxFrames)
  return readBitmap(file, name, maxSize)
}

async function readGif(
  file: File,
  name: string,
  maxSize: number,
  maxFrames: number,
): Promise<ImportedImage> {
  // GIF 헤더 바이트 6~9가 가로·세로(리틀 엔디언 16비트)입니다. 비트 이동(<< 8)으로 두 바이트를 합칩니다.
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.length < 10) {
    throw new ImageImportError(
      `‘${file.name}’을(를) 읽지 못했습니다. GIF 파일이 비어 있거나 끊겨 있습니다.`,
    )
  }
  // 헤더에서 크기를 먼저 읽어, 프레임을 풀 때마다 바로 줄입니다. (큰 GIF도 메모리를 적게 씀)
  const original = {
    width: bytes[6] | (bytes[7] << 8),
    height: bytes[8] | (bytes[9] << 8),
  }
  const size = fitWithin(
    original.width || 1,
    original.height || 1,
    maxSize,
    maxSize,
  )
  // 이미 한도 안이면 줄이지 않고 복사만 합니다.
  const sameSize =
    size.width === original.width && size.height === original.height
  const frames: Uint8ClampedArray[] = []
  let totalDelay = 0
  try {
    visitGifFrames(
      bytes,
      ({ rgba, delayMs }) => {
        frames.push(
          sameSize
            ? rgba.slice()
            : resizeArea({ ...original, data: rgba }, size.width, size.height)
                .data,
        )
        totalDelay += delayMs
      },
      { maxFrames, maxDimension: 4096 },
    )
    // 디코더 오류는 파일 이름이 든 안내 문구로 바꿔 던집니다.
  } catch (error) {
    if (error instanceof GifDecodeError) {
      throw new ImageImportError(
        `‘${file.name}’을(를) 읽지 못했습니다. ${error.message}`,
      )
    }
    throw error
  }
  // GIF 프레임 지연(ms)의 평균을 초당 프레임 수(fps)로 바꿔 허용 범위로 자릅니다.
  const averageDelay = totalDelay / Math.max(1, frames.length)
  return {
    name,
    width: size.width,
    height: size.height,
    originalWidth: original.width,
    originalHeight: original.height,
    fps: Math.round(
      Math.min(LIMITS.maxFps, Math.max(LIMITS.minFps, 1000 / averageDelay)),
    ),
    frames,
    animated: frames.length > 1,
  }
}

async function readBitmap(
  file: File,
  name: string,
  maxSize: number,
): Promise<ImportedImage> {
  if (typeof createImageBitmap === 'undefined') {
    throw new ImageImportError(
      '이 브라우저에서는 이미지를 열 수 없습니다. 최신 브라우저에서 다시 시도해 주세요.',
    )
  }
  // createImageBitmap으로 디코딩 → 캔버스에 줄여 그리기(고품질 보간) → 픽셀 읽기 순서입니다.
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new ImageImportError(
      `‘${file.name}’을(를) 읽지 못했습니다. 파일이 손상되었는지 확인하고 다른 이미지를 골라 주세요.`,
    )
  }
  const original = { width: bitmap.width, height: bitmap.height }
  const size = fitWithin(original.width, original.height, maxSize, maxSize)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  // willReadFrequently: getImageData를 쓸 캔버스임을 알려 CPU 쪽 메모리로 둡니다.
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    bitmap.close()
    throw new ImageImportError('이 브라우저에서는 이미지를 열 수 없습니다.')
  }
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  // 비트맵이 쥔 메모리를 바로 돌려줍니다.
  bitmap.close()
  const { data } = context.getImageData(0, 0, size.width, size.height)
  return {
    name,
    width: size.width,
    height: size.height,
    originalWidth: original.width,
    originalHeight: original.height,
    fps: 12,
    frames: [data],
    animated: false,
  }
}
