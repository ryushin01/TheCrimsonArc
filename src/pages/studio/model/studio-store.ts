// 스튜디오의 모든 상태와 동작을 담은 저장소입니다. Redux·Zustand 같은 라이브러리 없이 '상태 + 구독자 목록'만으로 만들고, React는 use-studio.ts의 useSyncExternalStore로 읽습니다.
// 핵심 규칙: ① 작품(Artwork)은 바뀌지 않는 값이라 수정하지 않고 새 객체로 교체(commit) ② 교체 전 작품을 past에 쌓아 되돌리기 ③ 바뀐 안내는 message로 스크린 리더에 알림.

import {
  type Artwork,
  type Layer,
  addFrame,
  addLayer,
  duplicateFrame,
  duplicateLayer,
  findFrameIndex,
  findLayerIndex,
  moveFrame,
  moveLayer,
  removeFrame,
  removeLayer,
  setFps,
  updateLayer,
} from '@/entities/artwork'
import { LIMITS } from '@/shared/config'

// 그리기 도구 종류
export type Tool = 'pen' | 'eraser' | 'fill' | 'picker'

// 스튜디오 상태 전체. 작품과 되돌리기 기록(past·future), 선택 상태, 도구 설정, 안내 문구를 한곳에 둡니다.
export interface StudioState {
  artwork: Artwork
  past: readonly Artwork[]
  future: readonly Artwork[]
  activeLayerId: string
  activeFrameId: string
  tool: Tool
  /** '#rrggbb' */
  color: string
  brushSize: number
  playing: boolean
  onionSkin: boolean
  grid: boolean
  /** 불러온 뒤 바꾼 것이 있는지 (떠날 때 확인용) */
  dirty: boolean
  /** 화면 낭독기에 알릴 마지막 메시지 */
  message: string
  /** 같은 메시지도 다시 알리도록 바뀌는 번호 */
  messageId: number
}

// commit 옵션: 안내 문구와 되돌리기 묶기 키
export interface CommitOptions {
  message?: string
  /** 같은 키로 이어지는 변경(슬라이더 끌기, 이름 입력)은 되돌리기 한 번으로 묶습니다. */
  coalesce?: string
}

// 상태가 바뀌면 부르는 구독자 함수
type Listener = () => void

// 지운 뒤에도 선택이 유효하도록, 선택한 항목이 사라졌다면 원래 자리에 가장 가까운 항목의 id를 고릅니다.
function pickNear<T extends { id: string }>(
  list: readonly T[],
  id: string,
  previous: readonly T[],
): string {
  if (list.some((item) => item.id === id)) return id
  const oldIndex = previous.findIndex((item) => item.id === id)
  const index = Math.max(
    0,
    Math.min(list.length - 1, oldIndex === -1 ? 0 : oldIndex),
  )
  return list[index].id
}

// 저장소가 밖에 보여 주는 동작 목록(상태 읽기·구독·편집·선택·재생)
export interface StudioStore {
  get(): StudioState
  subscribe(listener: Listener): () => void
  commit(next: Artwork, options?: CommitOptions): void
  replaceArtwork(next: Artwork, message: string): void
  undo(): void
  redo(): void
  announce(message: string): void
  setTool(tool: Tool): void
  setColor(color: string): void
  setBrushSize(size: number): void
  setOnionSkin(on: boolean): void
  setGrid(on: boolean): void
  setPlaying(playing: boolean): void
  selectLayer(layerId: string): void
  selectFrame(frameId: string): void
  stepFrame(delta: number): void
  addLayer(): void
  duplicateLayer(): void
  removeLayer(): void
  moveLayer(delta: 1 | -1): void
  updateLayer(
    layerId: string,
    patch: Partial<Omit<Layer, 'id'>>,
    coalesce?: string,
  ): void
  addFrame(): void
  duplicateFrame(): void
  removeFrame(): void
  moveFrame(delta: 1 | -1): void
  setFps(fps: number): void
  markSaved(): void
}

// 작품 하나로 저장소를 만듭니다. initial로 처음 선택·색·도구를 정할 수 있습니다.
export function createStudioStore(
  artwork: Artwork,
  initial: Partial<
    Pick<StudioState, 'activeLayerId' | 'activeFrameId' | 'color' | 'tool'>
  > = {},
): StudioStore {
  // 처음 상태: 맨 위 레이어와 첫 프레임을 고르고, 양파껍질·격자는 켜 둡니다.
  let state: StudioState = {
    artwork,
    past: [],
    future: [],
    activeLayerId:
      initial.activeLayerId ?? artwork.layers[artwork.layers.length - 1].id,
    activeFrameId: initial.activeFrameId ?? artwork.frames[0].id,
    tool: initial.tool ?? 'pen',
    color: initial.color ?? '#d23350',
    brushSize: 1,
    playing: false,
    onionSkin: true,
    grid: true,
    dirty: false,
    message: '',
    messageId: 0,
  }
  // 마지막 commit의 묶기 키. 같은 키가 이어지면 되돌리기 기록을 새로 쌓지 않습니다.
  let lastCoalesce: string | null = null
  const listeners = new Set<Listener>()

  // 상태를 새 객체로 바꾸고 구독자에게 알립니다(불변 갱신).
  const set = (patch: Partial<StudioState>) => {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  // 안내 문구를 상태 조각으로 만듭니다. messageId를 올려 같은 문구도 다시 읽히게 합니다.
  const withMessage = (message?: string): Partial<StudioState> =>
    message ? { message, messageId: state.messageId + 1 } : {}

  const store: StudioStore = {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    // 작품을 새것으로 교체합니다. 같은 객체면 기록을 쌓지 않고, 묶기 키가 같으면 이전 기록에 합칩니다.
    commit(next, { message, coalesce } = {}) {
      if (next === state.artwork) {
        if (message) set(withMessage(message))
        return
      }
      const merge = coalesce !== undefined && coalesce === lastCoalesce
      lastCoalesce = coalesce ?? null
      // 되돌리기 기록은 historyDepth까지만 두어 메모리가 끝없이 늘지 않게 합니다.
      const past = merge
        ? state.past
        : [...state.past, state.artwork].slice(-LIMITS.historyDepth)
      set({
        artwork: next,
        past,
        future: [],
        dirty: true,
        activeLayerId: pickNear(
          next.layers,
          state.activeLayerId,
          state.artwork.layers,
        ),
        activeFrameId: pickNear(
          next.frames,
          state.activeFrameId,
          state.artwork.frames,
        ),
        ...withMessage(message),
      })
    },

    // 작품 전체를 바꿔 끼웁니다(이미지 열기 등). 재생을 멈추고 선택을 처음으로 돌립니다.
    replaceArtwork(next, message) {
      lastCoalesce = null
      set({
        artwork: next,
        past: [...state.past, state.artwork].slice(-LIMITS.historyDepth),
        future: [],
        dirty: true,
        playing: false,
        activeLayerId: next.layers[next.layers.length - 1].id,
        activeFrameId: next.frames[0].id,
        ...withMessage(message),
      })
    },

    // 되돌리기: 기록의 마지막을 현재로 하고, 현재 작품은 '다시 하기' 쪽에 넣습니다.
    undo() {
      const previous = state.past.at(-1)
      if (!previous) {
        set(withMessage('더 되돌릴 것이 없습니다.'))
        return
      }
      lastCoalesce = null
      set({
        artwork: previous,
        past: state.past.slice(0, -1),
        future: [state.artwork, ...state.future],
        dirty: true,
        activeLayerId: pickNear(
          previous.layers,
          state.activeLayerId,
          state.artwork.layers,
        ),
        activeFrameId: pickNear(
          previous.frames,
          state.activeFrameId,
          state.artwork.frames,
        ),
        ...withMessage('되돌렸습니다.'),
      })
    },

    // 다시 하기: undo의 반대 방향
    redo() {
      const next = state.future[0]
      if (!next) {
        set(withMessage('다시 할 것이 없습니다.'))
        return
      }
      lastCoalesce = null
      set({
        artwork: next,
        past: [...state.past, state.artwork],
        future: state.future.slice(1),
        dirty: true,
        activeLayerId: pickNear(
          next.layers,
          state.activeLayerId,
          state.artwork.layers,
        ),
        activeFrameId: pickNear(
          next.frames,
          state.activeFrameId,
          state.artwork.frames,
        ),
        ...withMessage('다시 했습니다.'),
      })
    },

    // 안내만 하고 작품은 바꾸지 않습니다.
    announce(message) {
      set(withMessage(message))
    },

    setTool(tool) {
      set({ tool })
    },
    setColor(color) {
      set({ color })
    },
    // 붓 크기는 1~8 정수로 자릅니다.
    setBrushSize(size) {
      set({ brushSize: Math.max(1, Math.min(8, Math.round(size))) })
    },
    setOnionSkin(onionSkin) {
      set({ onionSkin })
    },
    setGrid(grid) {
      set({ grid })
    },
    setPlaying(playing) {
      set({ playing })
    },

    // 존재하는 id일 때만 선택합니다.
    selectLayer(activeLayerId) {
      if (findLayerIndex(state.artwork, activeLayerId) !== -1)
        set({ activeLayerId })
    },
    selectFrame(activeFrameId) {
      if (findFrameIndex(state.artwork, activeFrameId) !== -1)
        set({ activeFrameId })
    },
    // 프레임을 delta만큼 넘깁니다. 나머지(%) 계산으로 끝에서 처음으로 돌아갑니다(재생에도 씁니다).
    stepFrame(delta) {
      const frames = state.artwork.frames
      const index = findFrameIndex(state.artwork, state.activeFrameId)
      const next = (index + delta + frames.length) % frames.length
      set({ activeFrameId: frames[next].id })
    },

    // 레이어 편집 동작들: 한도·마지막 하나 같은 규칙을 지키고, 결과를 commit하며 한국어 안내를 남깁니다.
    addLayer() {
      const index = findLayerIndex(state.artwork, state.activeLayerId) + 1
      const result = addLayer(state.artwork, { index })
      if (!result.layerId) {
        store.announce(`레이어는 ${LIMITS.maxLayers}장까지 만들 수 있습니다.`)
        return
      }
      const name = result.artwork.layers[index].name
      store.commit(result.artwork, {
        message: `‘${name}’ 레이어를 더했습니다.`,
      })
      set({ activeLayerId: result.layerId })
    },
    duplicateLayer() {
      const result = duplicateLayer(state.artwork, state.activeLayerId)
      if (!result.layerId) {
        store.announce(`레이어는 ${LIMITS.maxLayers}장까지 만들 수 있습니다.`)
        return
      }
      store.commit(result.artwork, { message: '레이어를 복제했습니다.' })
      set({ activeLayerId: result.layerId })
    },
    // 마지막 레이어는 지울 수 없게 막고 안내합니다. 지운 것은 되돌리기로 되찾을 수 있습니다.
    removeLayer() {
      if (state.artwork.layers.length <= 1) {
        store.announce('마지막 레이어는 지울 수 없습니다.')
        return
      }
      const layer =
        state.artwork.layers[findLayerIndex(state.artwork, state.activeLayerId)]
      store.commit(removeLayer(state.artwork, state.activeLayerId), {
        message: `‘${layer.name}’ 레이어를 지웠습니다. 되돌리기로 되찾을 수 있습니다.`,
      })
    },
    // 위/아래로 옮깁니다. 이미 끝이라 바뀐 것이 없으면 안내를 남기지 않습니다.
    moveLayer(delta) {
      const next = moveLayer(state.artwork, state.activeLayerId, delta)
      store.commit(next, {
        message:
          next === state.artwork
            ? undefined
            : delta > 0
              ? '레이어를 위로 옮겼습니다.'
              : '레이어를 아래로 옮겼습니다.',
      })
    },
    // 이름·불투명도처럼 연속으로 바뀌는 값은 coalesce로 되돌리기 한 번에 묶습니다.
    updateLayer(layerId, patch, coalesce) {
      store.commit(updateLayer(state.artwork, layerId, patch), { coalesce })
    },

    // 프레임 편집 동작들: 레이어와 같은 방식입니다.
    addFrame() {
      const result = addFrame(state.artwork, state.activeFrameId)
      if (!result.frameId) {
        store.announce(`프레임은 ${LIMITS.maxFrames}장까지 만들 수 있습니다.`)
        return
      }
      store.commit(result.artwork, { message: '빈 프레임을 더했습니다.' })
      set({ activeFrameId: result.frameId })
    },
    duplicateFrame() {
      const result = duplicateFrame(state.artwork, state.activeFrameId)
      if (!result.frameId) {
        store.announce(`프레임은 ${LIMITS.maxFrames}장까지 만들 수 있습니다.`)
        return
      }
      store.commit(result.artwork, { message: '프레임을 복제했습니다.' })
      set({ activeFrameId: result.frameId })
    },
    removeFrame() {
      if (state.artwork.frames.length <= 1) {
        store.announce('마지막 프레임은 지울 수 없습니다.')
        return
      }
      const index = findFrameIndex(state.artwork, state.activeFrameId)
      store.commit(removeFrame(state.artwork, state.activeFrameId), {
        message: `${index + 1}번 프레임을 지웠습니다. 되돌리기로 되찾을 수 있습니다.`,
      })
    },
    moveFrame(delta) {
      const next = moveFrame(state.artwork, state.activeFrameId, delta)
      store.commit(next, {
        message:
          next === state.artwork
            ? undefined
            : delta > 0
              ? '프레임을 뒤로 옮겼습니다.'
              : '프레임을 앞으로 옮겼습니다.',
      })
    },
    // FPS는 슬라이더로 끌면 연속 변경이 되므로 'fps' 키로 묶습니다.
    setFps(fps) {
      store.commit(setFps(state.artwork, fps), { coalesce: 'fps' })
    },

    // 저장했음을 표시합니다(떠날 때 확인을 끕니다).
    markSaved() {
      set({ dirty: false })
    },
  }
  return store
}
