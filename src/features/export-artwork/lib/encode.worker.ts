// GIF 인코딩 전용 Web Worker입니다. 메인 스레드와는 메시지(postMessage)로만 소통하고 DOM에는 접근할 수 없습니다.

import { type EncodeAnimationInput, encodeAnimation } from '@/shared/lib/gif'

// 메인 → Worker 요청: 프레임들과 설정
export interface EncodeRequest {
  input: Omit<EncodeAnimationInput, 'onProgress'>
}

// Worker → 메인 응답: 진행률, 완료(결과 바이트), 실패(메시지) 중 하나
export type EncodeResponse =
  | { type: 'progress'; ratio: number }
  | { type: 'done'; result: ReturnType<typeof encodeAnimation> }
  | { type: 'error'; message: string }

// 화면이 멈추지 않도록 GIF 압축은 Web Worker에서 합니다.
// 요청을 받으면 인코딩하며 진행률을 알리고, 끝나면 결과 버퍼를 복사 없이 넘깁니다.
self.onmessage = (event: MessageEvent<EncodeRequest>) => {
  const post = (message: EncodeResponse, transfer: Transferable[] = []) =>
    self.postMessage(message, { transfer })
  try {
    const result = encodeAnimation({
      ...event.data.input,
      onProgress: (ratio) => post({ type: 'progress', ratio }),
    })
    post({ type: 'done', result }, [result.bytes.buffer])
  } catch (error) {
    post({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
