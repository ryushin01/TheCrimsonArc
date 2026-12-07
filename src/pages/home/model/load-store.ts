// 첫 화면 로딩 진행 상태(받은 비율·끝남) 저장소입니다. 로딩 화면과 첫 화면이 같은 값을 보도록 React 밖에 둔 평범한 객체이고, useSyncExternalStore로 읽습니다.

import { useSyncExternalStore } from 'react'

export interface LoadState {
  /** 첫 화면에 필요한 자료(핵심 프레임·글꼴)를 받은 비율 0~1 */
  progress: number
  done: boolean
}

// 상태와 구독자 목록: 모듈에 하나뿐입니다.
type Listener = () => void
const listeners = new Set<Listener>()
let state: LoadState = { progress: 0, done: false }

// 읽기·쓰기·구독. set은 새 객체로 교체해 구독자에게 알립니다.
export const loadStore = {
  get(): LoadState {
    return state
  },
  set(next: Partial<LoadState>): void {
    state = { ...state, ...next }
    for (const listener of listeners) listener()
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** 테스트와 스토리에서 처음 상태로 되돌립니다. */
  reset(next: Partial<LoadState> = {}): void {
    state = { progress: 0, done: false, ...next }
    for (const listener of listeners) listener()
  },
}

// React에서 읽는 훅
export function useLoadState(): LoadState {
  return useSyncExternalStore(loadStore.subscribe, loadStore.get, loadStore.get)
}
