// 프레임 합성 결과를 기억하는 작은 캐시입니다. 프레임 목록 미리보기(썸네일)가 편집할 때마다 전부 다시 합성되지 않게 합니다.

import { compositeFrame, getCel } from './artwork'
import type { Artwork } from './types'

// 버퍼마다 번호를 붙여 두는 표. WeakMap은 키가 버려지면 항목도 자동으로 사라져 메모리가 새지 않습니다.
const bufferIds = new WeakMap<Uint8ClampedArray, number>()
let nextBufferId = 1

// 버퍼 → 번호. 같은 버퍼는 늘 같은 번호입니다(셀은 불변이라 내용도 같음).
function bufferId(data: Uint8ClampedArray | undefined): number {
  if (!data) return 0
  let id = bufferIds.get(data)
  if (id === undefined) {
    id = nextBufferId
    nextBufferId += 1
    bufferIds.set(data, id)
  }
  return id
}

// 캐시에 둘 최대 개수(오래된 것부터 버림)
const MAX_ENTRIES = 240
const cache = new Map<string, Uint8ClampedArray>()

/**
 * 프레임 합성 결과를 기억해 둡니다.
 * 셀은 바뀔 때마다 새 버퍼가 되므로, 셀 버퍼와 레이어 설정이 같으면 같은 결과입니다.
 * (편집할 때마다 모든 프레임 미리보기를 다시 합성하지 않으려는 것)
 */
export function getFrameComposite(
  artwork: Artwork,
  frameId: string,
): Uint8ClampedArray {
  // '서명': 크기 + 보이는 레이어마다의 (버퍼 번호@불투명도). 같은 서명이면 같은 그림입니다.
  let signature = `${artwork.width}x${artwork.height}`
  for (const layer of artwork.layers) {
    if (!layer.visible) continue
    signature += `|${bufferId(getCel(artwork, layer.id, frameId))}@${layer.opacity}`
  }
  const cached = cache.get(signature)
  if (cached) {
    // Map은 넣은 순서를 기억하므로, 쓸 때마다 지웠다 다시 넣어 최근에 쓴 것을 뒤로 보내고 오래된 것부터 버립니다(LRU).
    cache.delete(signature)
    cache.set(signature, cached)
    return cached
  }
  const data = compositeFrame(artwork, frameId)
  cache.set(signature, data)
  if (cache.size > MAX_ENTRIES) {
    // Map의 첫 키가 가장 오래된 항목입니다.
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return data
}
