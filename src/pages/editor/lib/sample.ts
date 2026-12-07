// 홍보 페이지의 여러 데모가 같은 샘플 작품을 나눠 쓰게 하는 캐시

import { type Artwork, createSampleArtwork } from '@/entities/artwork'

// 모듈 변수에 한 번만 만들어 둡니다.
let sample: Artwork | null = null

/** 홍보 페이지의 데모들이 함께 쓰는 샘플 작품 (처음 쓸 때 한 번만 그림) */
export function getSampleArtwork(): Artwork {
  // `??=`: 비어 있을 때만 만들어 넣습니다.
  sample ??= createSampleArtwork()
  return sample
}
