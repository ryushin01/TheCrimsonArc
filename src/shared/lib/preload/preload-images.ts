// 이미지를 미리 받아 두는 도구입니다. 시계 360도 시퀀스(192장)처럼 많은 이미지를 정해진 개수씩 나눠 받고 진행률을 알립니다.

// preloadImages의 설정
export interface PreloadOptions {
  /** 한 번에 받을 수(브라우저의 같은 출처 동시 연결 수 6에 맞춤) */
  concurrency?: number
  // 취소 신호. 페이지를 떠나면 남은 다운로드를 멈춥니다.
  signal?: AbortSignal
  /** 하나를 받을 때마다(실패도 셉니다) */
  onProgress?: (done: number, total: number) => void
  /** 하나를 받아 디코딩까지 끝냈을 때(실패하면 부르지 않습니다) */
  onImage?: (image: HTMLImageElement, index: number) => void
  /** 하나가 끝났을 때(실패하면 image가 null) */
  onSettled?: (index: number, image: HTMLImageElement | null) => void
}

/** 이미지를 받아 디코딩까지 끝냅니다. 실패하거나 취소되면 null. */
export async function loadImage(
  url: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement | null> {
  if (signal?.aborted) return null
  const image = new Image()
  image.decoding = 'async'
  // 취소되면 src를 비워 브라우저가 내려받기를 멈추게 합니다.
  const abort = () => {
    image.src = ''
  }
  // once: true는 한 번 불린 뒤 스스로 떨어지는 리스너입니다.
  signal?.addEventListener('abort', abort, { once: true })
  image.src = url
  try {
    // decode()까지 기다려야 첫 drawImage에서 디코딩하느라 프레임이 끊기지 않습니다.
    await image.decode()
    return signal?.aborted ? null : image
  } catch {
    return null
    // finally는 성공·실패 모두 마지막에 실행되어, 리스너를 꼭 떼어 줍니다.
  } finally {
    signal?.removeEventListener('abort', abort)
  }
}

/**
 * 여러 이미지를 concurrency개씩 나눠 받고, 받을 때마다 진행률을 알립니다.
 * 결과는 urls와 같은 순서이며, 실패하거나 취소된 자리는 null입니다.
 */
export async function preloadImages(
  urls: readonly string[],
  {
    concurrency = 6,
    signal,
    onProgress,
    onImage,
    onSettled,
  }: PreloadOptions = {},
): Promise<(HTMLImageElement | null)[]> {
  // 결과 자리를 미리 만들어 두면, 늦게 끝난 이미지도 제 순서 자리에 들어갑니다.
  const results: (HTMLImageElement | null)[] = urls.map(() => null)
  // 다음에 받을 번호. 여러 일꾼이 함께 쓰는 '대기열 머리'입니다.
  let next = 0
  let done = 0

  // 일꾼(worker) 하나: 대기열에서 다음 번호를 가져와 받기를 되풀이합니다. JavaScript는 한 스레드라 next++가 겹치지 않습니다.
  const worker = async () => {
    while (next < urls.length && !signal?.aborted) {
      // `urls[index]!`: 범위 안 번호라 undefined가 아님을 적어 둡니다.
      const index = next++
      const image = await loadImage(urls[index]!, signal)
      results[index] = image
      done += 1
      if (image) onImage?.(image, index)
      // 취소된 뒤에는 진행률을 알리지 않아 사라진 화면을 건드리지 않습니다.
      if (!signal?.aborted) {
        onSettled?.(index, image)
        onProgress?.(done, urls.length)
      }
    }
  }

  // 일꾼 concurrency개(이미지보다 많지 않게, 최소 1개)를 동시에 돌리고 모두 끝날 때까지 기다립니다.
  await Promise.all(
    Array.from(
      { length: Math.max(1, Math.min(concurrency, urls.length)) },
      worker,
    ),
  )
  return results
}
