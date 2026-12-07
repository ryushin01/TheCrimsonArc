// 프레임 하나의 미리보기입니다. 합성 결과를 캐시에서 가져와 PixelCanvas로 그립니다.

import { useMemo } from 'react'
import { getFrameComposite } from '../model/composite-cache'
import type { Artwork } from '../model/types'
import { PixelCanvas } from './PixelCanvas'

export interface FrameThumbnailProps {
  artwork: Artwork
  frameId: string
  className?: string
}

/** 프레임 하나를 합성한 작은 미리보기(꾸밈용, 이름은 감싼 요소가 붙입니다) */
export function FrameThumbnail({
  artwork,
  frameId,
  className,
}: FrameThumbnailProps) {
  // useMemo: artwork나 frameId가 바뀔 때만 다시 가져옵니다. 캐시가 있어 같은 서명이면 합성도 다시 하지 않습니다.
  const data = useMemo(
    () => getFrameComposite(artwork, frameId),
    [artwork, frameId],
  )
  return (
    <PixelCanvas
      data={data}
      width={artwork.width}
      height={artwork.height}
      // checkerboard: 투명한 곳이 보이도록 바둑판 배경을 깝니다.
      checkerboard
      className={className}
    />
  )
}
