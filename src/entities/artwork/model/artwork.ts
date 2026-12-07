// 작품을 고치는 함수 모음입니다. 모두 원본을 바꾸지 않고 '바뀐 새 작품'을 돌려주는 순수 함수입니다(불변 갱신).
// `{ ...artwork, layers }`처럼 객체 전개로 바뀐 부분만 새로 만들어, 되돌리기 기록에 이전 작품을 그대로 쌓을 수 있습니다.

import { LIMITS } from '@/shared/config'
import { type Rgba, blendOver, isEmptyBuffer } from '@/shared/lib/pixel'
import type { Artwork, Frame, Layer } from './types'

// id를 만들 때 쓰는 일련번호
let idCounter = 0
/** 문서 안에서 겹치지 않는 아이디. 일련번호(36진수)에 난수 몇 글자를 덧붙입니다. */
export function createId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

// 셀의 키: 레이어 id와 프레임 id를 '/'로 이어 붙입니다.
export function celKey(layerId: string, frameId: string): string {
  return `${layerId}/${frameId}`
}

// 새 작품: 레이어 하나와 프레임 하나로 시작합니다.
export function createArtwork({
  width,
  height,
  fps = 12,
  layerName = '레이어 1',
}: {
  width: number
  height: number
  fps?: number
  layerName?: string
}): Artwork {
  return {
    width,
    height,
    fps,
    layers: [
      { id: createId('layer'), name: layerName, visible: true, opacity: 1 },
    ],
    frames: [{ id: createId('frame') }],
    cels: {},
  }
}

// 셀(그림)을 읽습니다. 없으면 undefined(투명).
export function getCel(
  artwork: Artwork,
  layerId: string,
  frameId: string,
): Uint8ClampedArray | undefined {
  return artwork.cels[celKey(layerId, frameId)]
}

/** 셀을 바꿔 끼운 새 작품. 비어 있는 그림이면 셀을 지웁니다. */
export function setCel(
  artwork: Artwork,
  layerId: string,
  frameId: string,
  data: Uint8ClampedArray | undefined,
): Artwork {
  const key = celKey(layerId, frameId)
  // cels를 얕게 복사한 뒤 고칩니다(원본 객체는 그대로).
  const cels = { ...artwork.cels }
  if (!data || isEmptyBuffer(data)) delete cels[key]
  else cels[key] = data
  return { ...artwork, cels }
}

// 레이어·프레임의 위치(없으면 -1)
export function findLayerIndex(artwork: Artwork, layerId: string): number {
  return artwork.layers.findIndex((layer) => layer.id === layerId)
}

export function findFrameIndex(artwork: Artwork, frameId: string): number {
  return artwork.frames.findIndex((frame) => frame.id === frameId)
}

// '레이어 N'에서 아직 쓰지 않은 번호를 찾습니다. Set의 has는 배열 검색보다 빠릅니다.
export function nextLayerName(artwork: Artwork): string {
  let n = artwork.layers.length + 1
  const names = new Set(artwork.layers.map((layer) => layer.name))
  while (names.has(`레이어 ${n}`)) n += 1
  return `레이어 ${n}`
}

// 한도(LIMITS)를 넘기지 않는지
export function canAddLayer(artwork: Artwork): boolean {
  return artwork.layers.length < LIMITS.maxLayers
}

export function canAddFrame(artwork: Artwork): boolean {
  return artwork.frames.length < LIMITS.maxFrames
}

/** index 위치(기본: 맨 위)에 레이어를 더합니다. 한도를 넘으면 그대로 돌려줍니다. */
export function addLayer(
  artwork: Artwork,
  {
    // 기본값 표현식도 앞 매개변수(artwork)를 쓸 수 있습니다.
    name = nextLayerName(artwork),
    index = artwork.layers.length,
    cels,
  }: {
    name?: string
    index?: number
    // frameId → 그림(복제할 때 함께 넘김)
    /** frameId → 그림 */
    cels?: Readonly<Record<string, Uint8ClampedArray>>
  } = {},
): { artwork: Artwork; layerId: string | null } {
  if (!canAddLayer(artwork)) return { artwork, layerId: null }
  const layer: Layer = {
    id: createId('layer'),
    name,
    visible: true,
    opacity: 1,
  }
  const layers = [...artwork.layers]
  // splice(위치, 0, 항목): 해당 위치에 끼워 넣습니다. 위치는 0~길이 사이로 자릅니다.
  layers.splice(Math.max(0, Math.min(index, layers.length)), 0, layer)
  let next: Artwork = { ...artwork, layers }
  if (cels) {
    // Object.entries: 객체를 [키, 값] 쌍 배열로 바꿔 for...of로 돕니다.
    for (const [frameId, data] of Object.entries(cels)) {
      next = setCel(next, layer.id, frameId, data)
    }
  }
  return { artwork: next, layerId: layer.id }
}

// 레이어를 복제합니다. 사본은 원본 바로 위에 놓이고 보임·불투명도도 이어받습니다.
export function duplicateLayer(
  artwork: Artwork,
  layerId: string,
): { artwork: Artwork; layerId: string | null } {
  const index = findLayerIndex(artwork, layerId)
  if (index === -1) return { artwork, layerId: null }
  const source = artwork.layers[index]
  const cels: Record<string, Uint8ClampedArray> = {}
  for (const frame of artwork.frames) {
    const data = getCel(artwork, layerId, frame.id)
    // 셀은 불변이므로 버퍼를 함께 써도 됩니다(복사하지 않아 메모리·시간 절약).
    if (data) cels[frame.id] = data
  }
  const result = addLayer(artwork, {
    name: `${source.name} 사본`,
    index: index + 1,
    cels,
  })
  if (!result.layerId) return result
  return {
    artwork: updateLayer(result.artwork, result.layerId, {
      visible: source.visible,
      opacity: source.opacity,
    }),
    layerId: result.layerId,
  }
}

/** 레이어를 지웁니다. 마지막 하나는 지우지 않습니다. 그 레이어의 셀도 함께 지웁니다. */
export function removeLayer(artwork: Artwork, layerId: string): Artwork {
  if (artwork.layers.length <= 1) return artwork
  const cels = { ...artwork.cels }
  for (const frame of artwork.frames) delete cels[celKey(layerId, frame.id)]
  return {
    ...artwork,
    layers: artwork.layers.filter((layer) => layer.id !== layerId),
    cels,
  }
}

/** 레이어 순서를 바꿉니다. delta가 1이면 한 칸 위로, -1이면 한 칸 아래로 */
export function moveLayer(
  artwork: Artwork,
  layerId: string,
  delta: 1 | -1,
): Artwork {
  const from = findLayerIndex(artwork, layerId)
  const to = from + delta
  if (from === -1 || to < 0 || to >= artwork.layers.length) return artwork
  const layers = [...artwork.layers]
  // `const [layer] = …`: 배열 구조 분해로 잘라 낸 항목 하나를 꺼냅니다.
  const [layer] = layers.splice(from, 1)
  layers.splice(to, 0, layer)
  return { ...artwork, layers }
}

// 레이어의 일부 속성만 바꿉니다. Partial<Omit<Layer, 'id'>>는 id를 뺀 나머지를 선택 속성으로 만든 타입입니다.
export function updateLayer(
  artwork: Artwork,
  layerId: string,
  patch: Partial<Omit<Layer, 'id'>>,
): Artwork {
  return {
    ...artwork,
    layers: artwork.layers.map((layer) =>
      layer.id === layerId
        ? {
            ...layer,
            ...patch,
            // 불투명도는 0~1 범위로 자릅니다.
            opacity:
              patch.opacity === undefined
                ? layer.opacity
                : Math.min(1, Math.max(0, patch.opacity)),
          }
        : layer,
    ),
  }
}

/** afterFrameId 뒤(기본: 맨 끝)에 빈 프레임을 더합니다. */
export function addFrame(
  artwork: Artwork,
  afterFrameId?: string,
): { artwork: Artwork; frameId: string | null } {
  if (!canAddFrame(artwork)) return { artwork, frameId: null }
  const frame: Frame = { id: createId('frame') }
  const frames = [...artwork.frames]
  const at = afterFrameId
    ? findFrameIndex(artwork, afterFrameId) + 1
    : frames.length
  frames.splice(at <= 0 ? frames.length : at, 0, frame)
  return { artwork: { ...artwork, frames }, frameId: frame.id }
}

/** 모든 레이어의 그림을 복사한 프레임을 바로 뒤에 더합니다. */
export function duplicateFrame(
  artwork: Artwork,
  frameId: string,
): { artwork: Artwork; frameId: string | null } {
  const result = addFrame(artwork, frameId)
  if (!result.frameId) return result
  const cels = { ...result.artwork.cels }
  for (const layer of artwork.layers) {
    const data = getCel(artwork, layer.id, frameId)
    if (data) cels[celKey(layer.id, result.frameId)] = data
  }
  return { artwork: { ...result.artwork, cels }, frameId: result.frameId }
}

/** 프레임을 지웁니다. 마지막 하나는 지우지 않습니다. */
export function removeFrame(artwork: Artwork, frameId: string): Artwork {
  if (artwork.frames.length <= 1) return artwork
  const cels = { ...artwork.cels }
  for (const layer of artwork.layers) delete cels[celKey(layer.id, frameId)]
  return {
    ...artwork,
    frames: artwork.frames.filter((frame) => frame.id !== frameId),
    cels,
  }
}

/** 프레임 순서를 바꿉니다. delta가 1이면 뒤로, -1이면 앞으로 한 칸 */
export function moveFrame(
  artwork: Artwork,
  frameId: string,
  delta: 1 | -1,
): Artwork {
  const from = findFrameIndex(artwork, frameId)
  const to = from + delta
  if (from === -1 || to < 0 || to >= artwork.frames.length) return artwork
  const frames = [...artwork.frames]
  const [frame] = frames.splice(from, 1)
  frames.splice(to, 0, frame)
  return { ...artwork, frames }
}

// 재생 속도를 허용 범위로 자르고 정수로 반올림합니다. 같으면 같은 객체를 돌려줘 불필요한 갱신을 막습니다.
export function setFps(artwork: Artwork, fps: number): Artwork {
  const next = Math.round(Math.min(LIMITS.maxFps, Math.max(LIMITS.minFps, fps)))
  return next === artwork.fps ? artwork : { ...artwork, fps: next }
}

// 프레임 하나가 보이는 시간(ms)
export function frameDurationMs(artwork: Artwork): number {
  return 1000 / artwork.fps
}

// 합성 설정
export interface CompositeOptions {
  /** 숨긴 레이어도 넣을지 */
  includeHidden?: boolean
  /** 이 레이어들만 합성(레이어 하나만 미리보기할 때) */
  onlyLayerIds?: readonly string[]
  /** 투명한 곳을 칠할 배경색 */
  background?: Rgba
}

/** 한 프레임의 레이어들을 아래부터 차례로 겹친 RGBA */
export function compositeFrame(
  artwork: Artwork,
  frameId: string,
  { includeHidden = false, onlyLayerIds, background }: CompositeOptions = {},
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(artwork.width * artwork.height * 4)
  if (background && background[3] > 0) {
    for (let i = 0; i < out.length; i += 4) out.set(background, i)
  }
  for (const layer of artwork.layers) {
    if (!includeHidden && !layer.visible) continue
    if (onlyLayerIds && !onlyLayerIds.includes(layer.id)) continue
    const data = getCel(artwork, layer.id, frameId)
    if (data) blendOver(out, data, layer.opacity)
  }
  return out
}
