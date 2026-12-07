// 글꼴 로딩 화면이 끝나는 순간을 알려 주는 함수입니다.
// 에스코어드림 같은 한글 글꼴은 파일이 커서 받는 동안 로딩 화면을 보여 주고(app/lib/fontLoader.ts), 다른 화면은 그 뒤에 움직이기 시작합니다.

/**
 * 글꼴 로딩 화면(`html[data-fonts="loading"]`)이 끝날 때까지 기다립니다.
 * 글꼴을 다 받았거나 제한 시간이 지나 화면을 열면 끝납니다. 로딩 화면이 없으면(테스트·Storybook 등) 바로 끝납니다.
 */
export function whenFontsSettled(): Promise<void> {
  // document가 없는 환경(서버·Worker)에서는 기다릴 것이 없습니다.
  if (typeof document === 'undefined') return Promise.resolve()
  const root = document.documentElement
  // dataset.fonts는 HTML의 data-fonts 속성 값입니다.
  if (root.dataset.fonts !== 'loading') return Promise.resolve()
  // Promise: 나중에 끝나는 일을 나타내는 값. resolve()를 부르는 순간 기다리던 쪽(then·await)이 이어서 실행됩니다.
  return new Promise((resolve) => {
    // MutationObserver: DOM(여기서는 html의 속성)이 바뀔 때 알려 주는 브라우저 API
    const observer = new MutationObserver(() => {
      if (root.dataset.fonts === 'loading') return
      // 한 번 끝나면 더 지켜볼 필요가 없으므로 관찰을 멈춰 메모리를 돌려줍니다.
      observer.disconnect()
      resolve()
    })
    // data-fonts 속성 하나만 지켜봅니다(다른 속성 변경은 무시).
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-fonts'],
    })
  })
}
