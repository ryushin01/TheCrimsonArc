// 프로덕션 빌드의 HTML에 보안 meta(CSP·리퍼러 정책)가 들어 있는지 검사합니다.

import { expect, test } from '@playwright/test'

/*
 * GitHub Pages는 응답 헤더를 정할 수 없어, HTML로 넣을 수 있는 정책만 빌드가 meta로 넣습니다(vite.config.ts, SECURITY.md).
 * 브라우저를 띄우지 않고 HTML 원문만 받아 보므로 모든 프로젝트에서 그대로 돌립니다.
 */

const PAGES = ['/', '/editor/', '/studio/', '/bench/', '/404.html']

for (const path of PAGES) {
  test(`${path} HTML에 CSP와 리퍼러 정책 meta가 있다`, async ({ request }) => {
    const response = await request.get(path)
    expect(response.ok()).toBe(true)
    const html = await response.text()
    // 같은 출처만 허용하는 기본 정책이 들어 있어야 합니다(빌드가 작은따옴표를 &#39;로 바꿔 넣음).
    const csp = html
      .match(
        /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/,
      )?.[1]
      ?.replaceAll('&#39;', "'")
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(html).toContain(
      '<meta name="referrer" content="strict-origin-when-cross-origin">',
    )
  })
}
