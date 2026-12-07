// 시계 360도 회전·분해 이미지 시퀀스(192장)를 받아 두는 로더입니다. 모두 받으면 오래 걸리므로 두 단계로 받습니다: ① 핵심 프레임(8장마다 한 장)을 먼저 받아 첫 화면을 열고 ② 스크롤을 시작하면 나머지를 간격을 좁혀 가며 받습니다.

import {
  EXPLODE_START,
  SEQUENCE_FRAMES,
  type SequenceFormat,
  type SequenceSize,
  sequenceFrameUrl,
  sequenceSource,
} from '@/entities/watch'
import { getDpr } from '@/shared/lib/canvas'
import { smoothstep } from '@/shared/lib/math'
import { loadImage, preloadImages, supportsAvif } from '@/shared/lib/preload'
import { loadStore } from '../model/load-store'

/** 처음에 받는 핵심 프레임 간격 (2의 거듭제곱). 나머지는 시퀀스 구간에서 스크롤을 시작하면 받습니다. */
export const KEY_FRAME_STEP = 8
/** 이 시간이 지나도 다 못 받으면 첫 화면은 그대로 열고 나머지는 계속 받습니다. */
export const LOAD_TIMEOUT_MS = 12_000

/** 0, 4, 8, … 과 마지막 프레임 */
export function keyFrameIndices(
  total = SEQUENCE_FRAMES,
  step = KEY_FRAME_STEP,
): number[] {
  const indices: number[] = []
  for (let i = 0; i < total; i += step) indices.push(i)
  if (indices[indices.length - 1] !== total - 1) indices.push(total - 1)
  return indices
}

/**
 * 핵심 프레임을 뺀 나머지를 받을 순서. 간격을 반씩 좁혀(8 → 4 → 2 → 1) 받으므로,
 * 다 받기 전에도 시퀀스 전체가 고르게 촘촘해집니다.
 */
export function restFrameIndices(
  total = SEQUENCE_FRAMES,
  step = KEY_FRAME_STEP,
): number[] {
  const seen = new Set(keyFrameIndices(total, step))
  const order: number[] = []
  for (let gap = Math.floor(step / 2); gap >= 1; gap = Math.floor(gap / 2)) {
    for (let i = 0; i < total; i += gap) {
      if (seen.has(i)) continue
      seen.add(i)
      order.push(i)
    }
  }
  return order
}

/**
 * 시퀀스를 그릴 정사각형 한 변(CSS px). 가로 화면은 높이에 맞춥니다.
 * 세로 화면은 시계가 작아 보이지 않게 폭보다 크게 그리되, 부품이 양옆으로 펼쳐지는 분해 구간에서는 폭에 맞게 줄입니다.
 */
export function sequenceDrawSize(
  width: number,
  height: number,
  progress = 0,
): number {
  if (width > height) return height
  const spread = smoothstep(
    EXPLODE_START - 0.02,
    EXPLODE_START + 0.12,
    progress,
  )
  return Math.min(height, width * (1.28 - spread * 0.3))
}

// 프레임이 하나 들어올 때 부르는 구독자 함수
type Listener = (index: number) => void

/**
 * 스크롤 시퀀스 프레임을 받아 둡니다.
 * 1단계: 핵심 프레임과 제목 글꼴을 받으며 loadStore에 진행률을 남깁니다. (첫 화면 로딩 애니메이션)
 * 2단계: 시퀀스 구간에 다가가면 나머지 프레임을 받아 사이를 채웁니다.
 */
export class SequenceFrames {
  // 받은 이미지 목록(아직 못 받은 칸은 null). 번호가 곧 프레임 번호입니다.
  readonly frames: (HTMLImageElement | null)[]
  // 해상도 단계와 형식(AVIF를 지원하면 AVIF, 아니면 WebP)
  size: SequenceSize = 'lg'
  format: SequenceFormat = 'webp'
  // 진행 단계: idle(시작 전) → keys(핵심 받는 중) → ready(첫 화면 열 수 있음)
  private stage: 'idle' | 'keys' | 'ready' = 'idle'
  private restStarted = false
  private restRequested = false
  /** 핵심 프레임 가운데 요청이 끝났는데 받지 못한 것 (아직 받는 중인 것은 넣지 않음) */
  private readonly failedKeys = new Set<number>()
  /** 한 번 더 받아 본 프레임 (같은 프레임을 거듭 요청하지 않음) */
  private readonly retried = new Set<number>()
  private readonly listeners = new Set<Listener>()
  private readonly controller = new AbortController()

  // 총 프레임 수만큼 빈 칸을 만듭니다.
  constructor(private readonly total = SEQUENCE_FRAMES) {
    this.frames = Array.from({ length: total }, () => null)
  }

  get loadedCount(): number {
    return this.frames.filter(Boolean).length
  }

  /** 프레임이 하나 들어올 때마다 알립니다. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  // 핵심 프레임 받기를 시작합니다. extra는 글꼴처럼 로딩 진행률에 함께 넣을 다른 작업입니다.
  async start(extra: readonly Promise<unknown>[] = []): Promise<void> {
    if (this.stage !== 'idle') return
    this.stage = 'keys'
    // 브라우저가 AVIF를 지원하는지, 화면 크기와 기기 배율에 맞는 해상도를 고릅니다.
    const source = sequenceSource(
      await supportsAvif(),
      sequenceDrawSize(window.innerWidth, window.innerHeight),
      getDpr(2),
    )
    this.size = source.size
    this.format = source.format
    const keys = keyFrameIndices(this.total)
    // 진행률은 '받은 작업 수 ÷ 전체 작업 수'로 loadStore에 남깁니다(첫 화면 로딩 링이 읽음).
    const units = keys.length + extra.length
    let done = 0
    const tick = () => {
      done += 1
      if (this.stage === 'keys') loadStore.set({ progress: done / units })
    }
    // 제한 시간(12초)이 지나면 다 받지 못했어도 첫 화면을 열고, 나머지는 계속 받습니다.
    const timeout = window.setTimeout(() => this.finishKeys(), LOAD_TIMEOUT_MS)
    // 동시에 6장씩 받습니다. 실패한 핵심 프레임은 따로 기억했다가 다시 받습니다.
    await Promise.all([
      preloadImages(
        keys.map((index) => sequenceFrameUrl(index, this.size, this.format)),
        {
          concurrency: 6,
          signal: this.controller.signal,
          onImage: (image, order) => this.put(keys[order]!, image),
          onSettled: (order, image) => {
            if (image) return
            const index = keys[order]!
            // 나머지를 이미 받기 시작했다면 그 목록에 들 수 없으므로 따로 한 번 더 받습니다.
            if (this.restStarted) this.retryOnce(index)
            else this.failedKeys.add(index)
          },
          onProgress: tick,
        },
      ),
      ...extra.map((task) => task.then(tick, tick)),
    ])
    window.clearTimeout(timeout)
    this.finishKeys()
  }

  /**
   * 스크롤을 시작하면 부릅니다. 핵심 프레임을 받는 중이면 끝난 뒤 이어서 받습니다.
   * 핵심 프레임 가운데 받지 못한 것도 여기서 한 번 더 받아 빈틈이 남지 않게 합니다.
   */
  loadRest(): void {
    this.restRequested = true
    if (this.stage !== 'ready' || this.restStarted) return
    this.restStarted = true
    // 실패가 확인된 핵심 프레임만 다시 받습니다. 12초 제한으로 넘어왔을 때 아직 받는 중인 것은
    // 원래 요청이 끝나면 들어오므로 겹쳐 요청해 자리를 막지 않습니다.
    for (const index of this.failedKeys) this.retried.add(index)
    const rest = [...this.failedKeys, ...restFrameIndices(this.total)].filter(
      (index) => !this.frames[index],
    )
    void preloadImages(
      rest.map((index) => sequenceFrameUrl(index, this.size, this.format)),
      {
        concurrency: 6,
        signal: this.controller.signal,
        onImage: (image, order) => this.put(rest[order]!, image),
      },
    )
  }

  // 실패한 프레임을 한 번만 다시 받습니다(같은 프레임을 거듭 요청하지 않음).
  private retryOnce(index: number): void {
    if (this.retried.has(index) || this.frames[index]) return
    this.retried.add(index)
    void loadImage(
      sequenceFrameUrl(index, this.size, this.format),
      this.controller.signal,
    ).then((image) => {
      if (image) this.put(index, image)
    })
  }

  // 정리: 진행 중인 요청을 모두 취소하고 구독을 지웁니다.
  dispose(): void {
    this.controller.abort()
    this.listeners.clear()
  }

  // 핵심 프레임 단계를 끝내고 로딩 완료를 알립니다. 시간 초과와 정상 완료 중 먼저 오는 쪽만 실행됩니다.
  private finishKeys(): void {
    if (this.stage !== 'keys') return
    this.stage = 'ready'
    loadStore.set({ progress: 1, done: true })
    if (this.restRequested) this.loadRest()
  }

  // 이미지를 목록에 넣고 구독자에게 알립니다(시퀀스 플레이어가 다시 그림).
  private put(index: number, image: HTMLImageElement): void {
    this.frames[index] = image
    for (const listener of this.listeners) listener(index)
  }
}

/** 페이지에 하나만 둡니다. (첫 화면 로딩, 시퀀스, 입자 실루엣이 함께 씁니다) */
export const sequenceFrames = new SequenceFrames()
