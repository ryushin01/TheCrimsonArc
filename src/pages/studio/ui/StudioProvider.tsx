// 스튜디오의 저장소를 한 번 만들어 하위 컴포넌트에 나눠 주는 Provider

import { type ReactNode, useState } from 'react'
import { type Artwork, addLayer, createSampleArtwork } from '@/entities/artwork'
import { type StudioStore, createStudioStore } from '../model/studio-store'
import { StudioContext } from '../model/use-studio'

// 샘플 작품 위에 빈 '내 그림' 레이어를 얹어, 샘플을 망치지 않고 바로 그릴 수 있게 시작합니다.
/** 샘플 작품 위에 빈 '내 그림' 레이어를 얹어, 샘플을 망치지 않고 바로 그릴 수 있게 시작합니다. */
export function createInitialStore(artwork?: Artwork): StudioStore {
  if (artwork) return createStudioStore(artwork)
  const sample = createSampleArtwork()
  const result = addLayer(sample, { name: '내 그림' })
  return createStudioStore(result.artwork, {
    activeLayerId: result.layerId ?? undefined,
  })
}

export interface StudioProviderProps {
  /** 처음 작품 (없으면 샘플 + 빈 레이어) */
  artwork?: Artwork
  /** 테스트에서 상태를 직접 살필 때 넘깁니다. */
  store?: StudioStore
  children: ReactNode
}

export function StudioProvider({
  artwork,
  store,
  children,
}: StudioProviderProps) {
  // useState의 지연 초기화: 첫 렌더 때만 저장소를 만들고 이후 렌더에서는 재사용합니다.
  const [value] = useState(() => store ?? createInitialStore(artwork))
  // React 19에서는 Context 자체를 Provider로 쓸 수 있습니다(<Context.Provider> 불필요).
  return <StudioContext value={value}>{children}</StudioContext>
}
