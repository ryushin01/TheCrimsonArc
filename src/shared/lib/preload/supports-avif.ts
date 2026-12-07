// 브라우저가 AVIF 이미지를 그릴 수 있는지 확인합니다. AVIF는 WebP보다 작지만 오래된 브라우저는 못 읽어, 되면 AVIF·안 되면 WebP를 받습니다.

// 반투명 빨간 점 1×1 AVIF(알파 채널까지 읽는지 함께 봅니다). data: 주소라 네트워크 요청이 없습니다(오프라인 유지).
const AVIF_PROBE =
  'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAAXBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAADRpbG9jAAAAAERAAAIAAQAAAAABlAABAAAAAAAAACQAAgAAAAABuAABAAAAAAAAABAAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABhdjAxAAAAABVpbmZlAgAAAAACAABhdjAxAAAAAA5waXRtAAAAAAABAAAAr2lwcnAAAACKaXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAcAAAAAA5waXhpAAAAAAEIAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAdaXBtYQAAAAAAAAACAAEDgQIDAAIEhAIFhgAAABppcmVmAAAAAAAAAA5hdXhsAAIAAQABAAAAPG1kYXQSAAoHOAAGkBDQaTIXGUJjBMAANAAAkEDJHGFLjRrWEFSx+yASAAoEGAAGFTIGGAAAAUAP'

// 결과를 담은 Promise를 기억해, 여러 곳에서 불러도 한 번만 확인합니다.
let cached: Promise<boolean> | null = null

/** 브라우저가 AVIF(알파 포함)를 그릴 수 있는지. 한 번만 확인하고 기억합니다. */
export function supportsAvif(): Promise<boolean> {
  // `??=`(널 병합 대입): cached가 null일 때만 새 Promise를 넣습니다.
  cached ??= new Promise<boolean>((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(false)
      return
    }
    const image = new Image()
    // 그림이 실제로 1px로 읽혔으면 지원하는 것입니다.
    image.onload = () => resolve(image.naturalWidth === 1)
    image.onerror = () => resolve(false)
    image.src = AVIF_PROBE
  })
  return cached
}
