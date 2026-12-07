// 읽어 온 이미지(ImportedImage)를 작품 데이터로 바꿉니다. 새 작품으로 열거나, 지금 작품 위에 새 레이어로 얹습니다.

import {
  type Artwork,
  addFrame,
  addLayer,
  createArtwork,
  findFrameIndex,
  setCel,
} from '@/entities/artwork'
import { fitWithin, placeCentered, resizeArea } from '@/shared/lib/pixel'
import type { ImportedImage } from './read-image'

// 연 이미지로 새 작품을 만듭니다. 움직이는 GIF는 프레임마다 한 장씩 들어갑니다.
/** 연 이미지로 새 작품을 만듭니다. 움직이는 GIF는 프레임마다 한 장씩 들어갑니다. */
export function importedToArtwork(image: ImportedImage): Artwork {
  let artwork = createArtwork({
    width: image.width,
    height: image.height,
    fps: image.fps,
    layerName: image.name,
  })
  // 첫 프레임·레이어는 createArtwork가 이미 만들었으므로 나머지 프레임만 추가합니다.
  const layerId = artwork.layers[0].id
  const frameIds = [artwork.frames[0].id]
  for (let i = 1; i < image.frames.length; i += 1) {
    const result = addFrame(artwork)
    // 프레임 상한에 닿으면 더 넣지 않고 멈춥니다.
    if (!result.frameId) break
    artwork = result.artwork
    frameIds.push(result.frameId)
  }
  frameIds.forEach((frameId, index) => {
    artwork = setCel(artwork, layerId, frameId, image.frames[index])
  })
  return artwork
}

// 연 이미지를 지금 작품의 새 레이어로 놓습니다. (가운데 정렬, 크면 줄여 맞춤)
/**
 * 연 이미지를 지금 작품의 새 레이어로 놓습니다. (가운데 정렬, 크면 줄여 맞춤)
 * 움직이는 GIF는 startFrameId부터 차례로 한 프레임씩 놓습니다.
 */
export function placeImageAsLayer(
  artwork: Artwork,
  image: ImportedImage,
  startFrameId: string,
): { artwork: Artwork; layerId: string | null; placedFrames: number } {
  // 작품보다 크면 비율을 유지한 채 줄일 크기를 구합니다.
  const fit = fitWithin(
    image.width,
    image.height,
    artwork.width,
    artwork.height,
  )
  const startIndex = Math.max(0, findFrameIndex(artwork, startFrameId))
  const count = Math.min(
    image.frames.length,
    artwork.frames.length - startIndex,
  )
  // 프레임 id → 픽셀 데이터 짝(cels). 작품 프레임 수를 넘는 GIF 프레임은 버립니다.
  const cels: Record<string, Uint8ClampedArray> = {}
  for (let i = 0; i < count; i += 1) {
    let buffer = {
      width: image.width,
      height: image.height,
      data: image.frames[i],
    }
    // 줄일 때는 area 평균(resizeArea)을 써서 사진도 덜 깨집니다.
    if (fit.width !== image.width || fit.height !== image.height) {
      buffer = resizeArea(buffer, fit.width, fit.height)
    }
    cels[artwork.frames[startIndex + i].id] = placeCentered(
      buffer,
      artwork.width,
      artwork.height,
    ).data
  }
  const result = addLayer(artwork, { name: image.name, cels })
  return { ...result, placedFrames: result.layerId ? count : 0 }
}
