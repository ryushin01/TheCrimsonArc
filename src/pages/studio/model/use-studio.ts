// 스튜디오 상태 저장소를 React 컴포넌트에서 쓰는 방법: Context로 저장소를 나눠 주고, useSyncExternalStore로 구독합니다.

import { createContext, use, useSyncExternalStore } from 'react'
import type { StudioState, StudioStore } from './studio-store'

// 저장소를 담는 Context (Provider 밖이면 null)
export const StudioContext = createContext<StudioStore | null>(null)

export function useStudioStore(): StudioStore {
  // `use(Context)`: React 19에서 Context를 읽는 새 방법(조건문 안에서도 쓸 수 있음)
  const store = use(StudioContext)
  if (!store) throw new Error('StudioContext 안에서만 쓸 수 있습니다.')
  return store
}

// 상태 일부만 골라 구독합니다. 고른 값이 같으면 다시 그리지 않습니다.
/** 상태 일부만 골라 구독합니다. 고른 값이 같으면 다시 그리지 않습니다. */
export function useStudio<T>(select: (state: StudioState) => T): T {
  const store = useStudioStore()
  // useSyncExternalStore: React 밖 저장소를 화면 갱신과 어긋남 없이(tearing 없이) 읽는 공식 훅입니다. 셋째 인자는 서버 렌더용입니다.
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(store.get()),
  )
}
