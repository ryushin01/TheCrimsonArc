// GIF 인코딩을 Web Worker로 부르는 얇은 감싸개입니다. 압축은 무거워서 메인 스레드에서 하면 화면이 멈추기 때문입니다.

import {
  type EncodeAnimationInput,
  type EncodeAnimationResult,
  encodeAnimation,
} from '@/shared/lib/gif'
import type { EncodeRequest, EncodeResponse } from './encode.worker'

// 그만둔 내보내기의 오류 (호출한 쪽에서 error.name === 'AbortError'로 가려냅니다)
/** 그만둔 내보내기의 오류 (호출한 쪽에서 error.name === 'AbortError'로 가려냅니다) */
function abortError(): DOMException {
  return new DOMException('내보내기를 그만두었습니다.', 'AbortError')
}

/**
 * GIF를 Web Worker에서 만듭니다. Worker를 쓸 수 없는 환경(테스트 등)에서는 메인 스레드에서 만듭니다.
 * 프레임 버퍼는 Worker로 넘기면서 비워지므로 다시 쓸 버퍼를 넘기지 마세요.
 * signal로 그만두면 Worker를 바로 멈추고 AbortError로 끝납니다. (창을 닫으면 끝까지 돌지 않게)
 */
export function encodeGif(
  input: Omit<EncodeAnimationInput, 'onProgress'>,
  onProgress?: (ratio: number) => void,
  signal?: AbortSignal,
): Promise<EncodeAnimationResult> {
  // 이미 취소된 신호면 시작하지 않습니다.
  if (signal?.aborted) return Promise.reject(abortError())

  // Worker가 없는 환경(Vitest의 jsdom 등)에서는 setTimeout으로 한 틱 미룬 뒤 메인 스레드에서 만듭니다.
  if (typeof Worker === 'undefined') {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (signal?.aborted) {
          reject(abortError())
          return
        }
        try {
          resolve(encodeAnimation({ ...input, onProgress }))
        } catch (error) {
          reject(error)
        }
      }, 0)
    })
  }

  // Worker를 띄우고 메시지로 진행률·결과를 받습니다. type: 'module'이라 Worker 안에서도 import를 쓸 수 있습니다.
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./encode.worker.ts', import.meta.url), {
      type: 'module',
    })
    // 취소 신호가 오면 Worker를 바로 끊습니다.
    const onAbort = () => {
      worker.terminate()
      reject(abortError())
    }
    // 끝나면 리스너를 떼고 Worker를 종료합니다(누수 방지).
    const finish = () => {
      signal?.removeEventListener('abort', onAbort)
      worker.terminate()
    }
    // { once: true }: 한 번만 불리고 자동으로 떨어지는 리스너
    signal?.addEventListener('abort', onAbort, { once: true })
    // Worker가 보낸 메시지: progress는 진행률 갱신, done은 결과, error는 실패
    worker.onmessage = (event: MessageEvent<EncodeResponse>) => {
      const message = event.data
      if (message.type === 'progress') {
        onProgress?.(message.ratio)
        return
      }
      finish()
      if (message.type === 'done') resolve(message.result)
      else reject(new Error(message.message))
    }
    worker.onerror = (event) => {
      finish()
      reject(new Error(event.message || 'GIF를 만드는 중에 오류가 났습니다.'))
    }
    // 프레임 버퍼를 복사하지 않고 소유권째 넘깁니다(transfer). 그래서 보낸 뒤 원본 버퍼는 비어 못 씁니다.
    const request: EncodeRequest = { input }
    worker.postMessage(
      request,
      input.frames.map((frame) => frame.rgba.buffer as ArrayBuffer),
    )
  })
}
