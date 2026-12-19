// 프로덕션 빌드를 실제 브라우저(Playwright)로 열어 '시계 쇼케이스 첫 화면'을(를) 검사합니다.

import { type Page, expect, test } from '@playwright/test'
import {
  axeViolations,
  collectErrors,
  expectNoHorizontalOverflow,
  skipIntro,
  tabKey,
} from './helpers'

// 첫 화면 인트로는 intro.spec.ts에서 따로 확인하고, 여기서는 첫 화면에서 바로 시작합니다.
test.beforeEach(({ page }) => skipIntro(page))

/** 첫 화면 자료(핵심 프레임·글꼴)를 다 받을 때까지 기다립니다. (로더 자체 제한 12초 + 부하가 큰 환경의 여유) */
async function waitForLoaded(page: Page) {
  await expect(
    page.getByRole('progressbar', { name: '제품 이미지 불러오기' }),
  ).toHaveCount(0, {
    timeout: 30_000,
  })
}

/** 시퀀스 구간의 진행도(0~1) 위치로 스크롤합니다. */
async function scrollAnatomy(page: Page, progress: number) {
  await page.evaluate((p) => {
    const section = document.getElementById('anatomy')!
    const top = section.getBoundingClientRect().top + window.scrollY
    window.scrollTo(0, top + p * (section.offsetHeight - window.innerHeight))
  }, progress)
}

test.describe('시계 쇼케이스 첫 화면', () => {
  // 캔버스·Worker·3D가 함께 도는 무거운 페이지라 병렬 실행에서 시간을 넉넉히 둡니다.
  test.describe.configure({ timeout: 120_000 })

  test('제목·랜드마크가 있고 로딩을 마치면 첫 화면 캔버스가 오류 없이 돈다', async ({
    page,
  }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    await expect(page).toHaveTitle(/The Crimson Arc A-01/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'The Crimson Arc A-01',
    )
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('contentinfo')).toBeAttached()
    await waitForLoaded(page)
    // 캔버스는 hero-canvas.ts가 만들어 넣으며 보조기기에서는 숨깁니다.
    await expect(
      page.locator('section[aria-labelledby] > canvas[aria-hidden="true"]'),
    ).toHaveCount(1)
    expect(errors).toEqual([])
  })

  test('한글 글꼴은 HTML에서 바로 받기 시작하고 굵기마다 한 번씩만 받는다', async ({
    page,
    browserName,
  }) => {
    await page.goto('/')
    await expect(
      page.locator('head link[rel="preload"][as="font"][crossorigin]'),
    ).toHaveCount(3)
    await expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 20_000,
    })
    // crossorigin이 맞지 않으면 미리 받은 것을 버리고 같은 파일을 한 번 더 받아 전송량이 두 배(약 2.1MB)가 됩니다.
    // WebKit은 미리보기 서버가 늘 보내는 Cache-Control: no-cache 때문에 쓰기 전에 다시 받으므로 Chromium에서만 셉니다.
    // (운영 GitHub Pages의 max-age=600과 같은 헤더로는 WebKit도 굵기마다 한 번씩만 받는 것을 따로 확인했습니다)
    if (browserName !== 'chromium') return
    const fetched = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/fonts/s-core-dream/'))
        .map((entry) => ({
          file: entry.name.split('/').pop(),
          bytes: (entry as PerformanceResourceTiming).transferSize,
        })),
    )
    const total = fetched.reduce((sum, entry) => sum + entry.bytes, 0)
    expect(new Set(fetched.map((entry) => entry.file)).size).toBe(3)
    expect(total).toBeGreaterThan(1_000_000)
    expect(total).toBeLessThan(1_300_000)
  })

  for (const width of [390, 768, 1440]) {
    test(`${width}px에서 어느 구간도 가로로 넘치지 않는다`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto('/')
      await waitForLoaded(page)
      for (const id of [
        'anatomy',
        'details',
        'colors',
        'specs',
        'next',
        'lab',
      ]) {
        // 부드러운 스크롤이 움직이는 동안 '멈춘 요소'를 기다리지 않도록 바로 옮깁니다.
        await page.evaluate((target) => {
          document.getElementById(target)?.scrollIntoView({ block: 'start' })
        }, id)
        await expectNoHorizontalOverflow(page)
      }
    })
  }

  test('axe 접근성 검사를 통과한다 (첫 화면, 구성기, 사양, 후속 모델)', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForLoaded(page)
    expect(await axeViolations(page)).toEqual([])
    await page.locator('#colors').scrollIntoViewIfNeeded()
    await expect(page.locator('#colors canvas')).toHaveCount(1, {
      timeout: 20_000,
    })
    expect(await axeViolations(page, '#colors')).toEqual([])
    await page.locator('#specs').scrollIntoViewIfNeeded()
    expect(await axeViolations(page, '#specs')).toEqual([])
    await page.locator('#next').scrollIntoViewIfNeeded()
    expect(await axeViolations(page, '#next')).toEqual([])
  })

  test('후속 모델 구간에 들어오면 선홍색 호를 그리고 런칭 준비 소식을 보여 준다', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForLoaded(page)
    const next = page.getByRole('region', { name: 'The Scarlet Arc' })
    await page.evaluate(() =>
      document.getElementById('next')?.scrollIntoView({ block: 'center' }),
    )
    await expect(next.getByText('런칭 준비 중')).toBeVisible()
    await expect(next.locator('[data-shown]')).toHaveAttribute(
      'data-shown',
      'true',
    )
    // 선홍색 호의 색은 토큰 그대로입니다.
    await expect(next.locator('svg path').nth(1)).toHaveCSS(
      'stroke',
      'rgb(255, 36, 0)',
    )
  })

  test('본문 바로가기와 메뉴 링크로 키보드 초점이 옮겨진다', async ({
    page,
    isMobile,
    browserName,
  }) => {
    // 건너뜀 사유(화면 폭): 모바일은 메뉴가 접혀 있어 같은 흐름을 좁은 화면 테스트가 봅니다.
    test.skip(isMobile, '모바일은 메뉴 버튼으로 엽니다')
    await page.goto('/')
    // React가 화면을 다 그린 뒤에 Tab을 눌러야 본문 바로가기가 첫 초점을 받습니다.
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.keyboard.press(tabKey(browserName))
    await expect(
      page.getByRole('link', { name: '본문 바로가기' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main')).toBeFocused()
    await page
      .getByRole('link', { name: 'Details (핵심 기능)' })
      .first()
      .click()
    await expect(page.locator('#details')).toBeFocused()
    await expect(page).toHaveURL(/#details$/)
  })

  test('스크롤하면 이미지 시퀀스가 넘어가고 구간 설명이 바뀐다', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForLoaded(page)
    await scrollAnatomy(page, 0.3)
    const caseback = page.locator('#anatomy li', {
      hasText: '나사로 잠그는 케이스백',
    })
    await expect(caseback).toHaveAttribute('data-active', 'true')
    await expect(page.locator('#anatomy li[data-active="true"]')).toHaveCount(1)
    // 캔버스에 시계가 그려졌는지 가운데 픽셀의 불투명도로 확인합니다.
    const painted = await page
      .locator('#anatomy canvas')
      .evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext('2d')!
        const { data } = context.getImageData(
          canvas.width / 2,
          canvas.height / 2,
          1,
          1,
        )
        return data[3]
      })
    expect(painted).toBeGreaterThan(200)
    await scrollAnatomy(page, 0.95)
    await expect(
      page.locator('#anatomy li', { hasText: '크림슨 호 브리지 아래의 심장' }),
    ).toHaveAttribute('data-active', 'true')
    // 스크롤을 시작하면 나머지 프레임도 받습니다.
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              performance
                .getEntriesByType('resource')
                .filter((entry) => entry.name.includes('/sequence/')).length,
          ),
        { timeout: 20_000 },
      )
      .toBeGreaterThan(180)
  })

  test('단계를 지나면 입자 모양과 지금 단계 표시가 바뀐다', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForLoaded(page)
    const steps = page.locator('#details li')
    await steps.nth(2).scrollIntoViewIfNeeded()
    await steps
      .nth(2)
      .evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step')
    await expect(
      page.getByRole('img', { name: '입자로 그린 4Hz' }),
    ).toBeAttached()
  })

  test('견본을 고르면 3D 시계와 상태 문장이 바뀐다', async ({ page }) => {
    await page.goto('/')
    await page.locator('#colors').scrollIntoViewIfNeeded()
    await expect(page.locator('#colors canvas')).toHaveCount(1, {
      timeout: 20_000,
    })
    await page.getByRole('radio', { name: '크림슨 래커' }).check()
    await page.getByRole('radio', { name: '야광' }).check()
    const status = page
      .locator('#colors')
      .getByRole('status')
      .filter({ hasText: '문자판' })
    await expect(status).toHaveText(
      '크림슨 래커 문자판, 비드블라스트 스틸 케이스, 블랙 가죽, 야광 조명',
    )
    await page.getByRole('radio', { name: '뒷면' }).check()
    await expect(page.getByRole('img', { name: /\(뒷면\)$/ })).toBeAttached()
  })

  test('움직임을 멈춘 구성기 3D는 바뀔 때만 그린다', async ({ page }) => {
    // 동작 줄이기면 처음부터 움직임이 멈춰 있습니다.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // 구성기만 WebGL을 쓰므로 그리기 호출 수로 다시 그렸는지 봅니다.
    await page.addInitScript(() => {
      const counter = window as unknown as { __draws: number }
      counter.__draws = 0
      for (const proto of [
        WebGLRenderingContext.prototype,
        WebGL2RenderingContext.prototype,
      ]) {
        for (const name of ['drawElements', 'drawArrays'] as const) {
          const original = proto[name] as (...args: unknown[]) => void
          Object.defineProperty(proto, name, {
            configurable: true,
            value(this: unknown, ...args: unknown[]) {
              counter.__draws += 1
              return original.apply(this, args)
            },
          })
        }
      }
    })
    const draws = () =>
      page.evaluate(() => (window as unknown as { __draws: number }).__draws)
    await page.goto('/')
    await page.locator('#colors').scrollIntoViewIfNeeded()
    await expect(page.locator('#colors canvas')).toHaveCount(1, {
      timeout: 20_000,
    })
    // 모델(글꼴·질감)이 준비되어 그리기 시작할 때까지
    await expect.poll(draws, { timeout: 60_000 }).toBeGreaterThan(0)
    // 마우스로 누르면 기울기용 pointermove로도 다시 그리므로, 견본은 키보드로 고릅니다. (초점만 먼저 옮김)
    await page.getByRole('radio', { name: '매트 블랙' }).focus()
    // 처음 그림과 전환이 끝나면 그리기를 쉽니다. (1초 동안 그리기 호출이 늘지 않음)
    await expect
      .poll(
        async () => {
          const before = await draws()
          await page.waitForTimeout(1000)
          return (await draws()) - before
        },
        { timeout: 60_000 },
      )
      .toBe(0)
    const idle = await draws()
    // 견본을 바꾸면 다시 그립니다.
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('radio', { name: '크림슨 래커' })).toBeChecked()
    await expect.poll(draws, { timeout: 20_000 }).toBeGreaterThan(idle)
  })

  test('움직임 멈춤 버튼으로 자동 연출을 멈추고 다시 켠다', async ({
    page,
  }) => {
    await page.goto('/')
    const toggle = page.getByRole('button', { name: /움직임 (멈춤|재생)/ })
    const before = await page.locator('html').getAttribute('data-motion')
    await toggle.click()
    expect(await page.locator('html').getAttribute('data-motion')).not.toBe(
      before,
    )
    await toggle.click()
    await expect(page.locator('html')).toHaveAttribute(
      'data-motion',
      before ?? 'playing',
    )
  })

  test('오른쪽 위 Debug 버튼으로 lil-gui 패널과 FPS 그래프를 연다', async ({
    page,
    isMobile,
  }) => {
    // 건너뜀 사유(화면 폭): 디버그 버튼은 좁은 화면에서 일부러 숨깁니다.
    test.skip(
      isMobile,
      '디버그 버튼은 좁은 화면에서 숨깁니다 (?debug로 열 수 있음)',
    )
    await page.goto('/')
    const toggle = page.getByRole('button', { name: 'Debug', exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const panel = page.getByRole('region', { name: '디버그 패널' })
    await expect(
      panel.getByRole('button', { name: 'Debug · lil-gui' }),
    ).toBeVisible()
    await expect(panel.getByLabel('입자 수')).toBeVisible()
    await expect(panel.getByRole('img', { name: /FPS 그래프/ })).toBeVisible()
    expect(await axeViolations(page, '.lil-gui')).toEqual([])
    await toggle.click()
    await expect(panel).toBeHidden()
  })

  test('주소에 ?debug를 붙이면 디버그 패널이 열린 채로 시작한다', async ({
    page,
  }) => {
    await page.goto('/?debug')
    await expect(
      page.getByRole('region', { name: '디버그 패널' }),
    ).toBeVisible()
  })
})

test.describe('구성기 공유 주소와 크로노그래프', () => {
  test.describe.configure({ timeout: 120_000 })

  test('공유 주소로 들어오면 그 조합의 구성기가 머리글 바로 아래에서 열린다', async ({
    page,
  }) => {
    await page.goto('/?dial=crimson&light=night&view=back#colors')
    await expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 20_000,
    })
    await expect(page.getByRole('radio', { name: '크림슨 래커' })).toBeChecked()
    await expect(page.getByRole('radio', { name: '야광' })).toBeChecked()
    await expect(page.getByRole('radio', { name: '뒷면' })).toBeChecked()
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.round(
            document.getElementById('colors')!.getBoundingClientRect().top,
          ),
        ),
      )
      .toBe(72)
  })

  test('견본을 고르면 주소에 담기고, 링크를 복사할 수 있다', async ({
    page,
    context,
    browserName,
  }) => {
    // 건너뜀 사유(엔진): Playwright가 클립보드 권한을 줄 수 있는 엔진은 Chromium뿐입니다.
    test.skip(
      browserName !== 'chromium',
      '클립보드 읽기 권한은 Chromium에서만 줄 수 있습니다',
    )
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#colors')
    await page.getByRole('radio', { name: '블랙 DLC' }).check()
    await expect(page).toHaveURL(/\?case=dlc#colors$/)
    await page.getByRole('button', { name: '조합 링크 복사' }).click()
    await expect(page.getByText(/조합 링크를 복사했습니다/)).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
      /\/\?case=dlc#colors$/,
    )
  })

  test('2시 푸셔로 크로노그래프를 멈추고, 4시 푸셔로 0으로 되돌린다', async ({
    page,
  }) => {
    await page.goto('/#colors')
    // 글꼴 로딩이 끝나면 #colors로 옮기고, 3D가 붙어 문서 높이가 바뀔 때마다 그 자리로 다시 맞춥니다.
    // 바쁜 기기에서는 다시 맞추는 도중에 누르면 클릭이 빗나가므로(WebKit에서 가끔 실패) 3D 준비까지 기다립니다.
    await expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 20_000,
    })
    await expect(page.locator('#colors')).toBeInViewport()
    await expect(page.getByText('3D 모델을 불러오는 중…')).toHaveCount(0, {
      timeout: 30_000,
    })
    const startStop = page.getByRole('button', { name: '2시 푸셔 정지' })
    await startStop.click()
    await expect(
      page.getByRole('button', { name: '2시 푸셔 시작' }),
    ).toBeVisible()
    await expect(page.getByText(/크로노그래프를 멈췄습니다/)).toBeVisible()
    await page.getByRole('button', { name: '4시 푸셔 초기화' }).click()
    await expect(
      page.getByText('크로노그래프를 0으로 되돌렸습니다.'),
    ).toBeVisible()
    expect(await axeViolations(page, '#colors')).toEqual([])
  })
})

test.describe('이동과 스크롤 위치', () => {
  test.describe.configure({ timeout: 120_000 })

  /** 글꼴 로딩 화면이 끝나 페이지가 보일 때까지 */
  const fontsReady = (page: Page) =>
    expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 20_000,
    })

  test('다른 페이지의 구간 링크로 오면 그 구간이 머리글 바로 아래에 온다', async ({
    page,
  }) => {
    await page.goto('/editor/')
    await fontsReady(page)
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Colors (색·재질)' })
      .click()
    await expect(page).toHaveURL(/\/#colors$/)
    await fontsReady(page)
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.round(
            document.getElementById('colors')!.getBoundingClientRect().top,
          ),
        ),
      )
      .toBe(72)
  })

  test('새로고침해도 보던 위치로 돌아온다', async ({ page }) => {
    await page.goto('/')
    await fontsReady(page)
    await page.evaluate(() => window.scrollTo(0, 4000))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(4000)
    await page.reload()
    await fontsReady(page)
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBe(4000)
  })

  test('다른 페이지에 갔다가 뒤로 오면 보던 위치로 돌아온다', async ({
    page,
  }) => {
    await page.goto('/')
    await fontsReady(page)
    await page.evaluate(() => window.scrollTo(0, 4000))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(4000)
    await page.goto('/bench/')
    await fontsReady(page)
    await page.goBack()
    await fontsReady(page)
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBe(4000)
  })

  test('좁은 화면 메뉴는 버튼 다음에 링크가 이어지고 Esc로 닫으면 버튼으로 초점이 돌아온다', async ({
    page,
    isMobile,
    browserName,
  }) => {
    // 건너뜀 사유(화면 폭): 메뉴 버튼은 좁은 화면에만 있습니다.
    test.skip(!isMobile, '넓은 화면은 메뉴 버튼 없이 메뉴가 늘 보입니다')
    await page.goto('/')
    await fontsReady(page)
    const button = page.getByRole('button', { name: '메뉴' })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    const panel = page.getByRole('navigation', { name: '주 메뉴' })
    await expect(panel).toBeVisible()
    expect(await axeViolations(page, 'header')).toEqual([])
    await page.keyboard.press(tabKey(browserName))
    await expect(
      panel.getByRole('link', { name: 'Anatomy (360도 분해)' }),
    ).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(button).toBeFocused()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(panel).toBeHidden()
  })
})

test.describe('성능 비교 페이지 (/bench/)', () => {
  test('세 방식을 실제로 재서 표를 채운다', async ({ page }) => {
    test.setTimeout(120_000)
    const errors = collectErrors(page)
    await page.goto('/bench/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      'Canvas · DOM · SVG 성능 비교',
    )
    expect(await axeViolations(page)).toEqual([])
    await page.waitForFunction(() => typeof window.__runBench === 'function')
    const results = await page.evaluate(() =>
      window.__runBench?.({ warmupMs: 100, measureMs: 250 }),
    )
    expect(results).toHaveLength(12)
    await expect(page.getByRole('status')).toHaveText(/측정을 마쳤습니다/)
    await expect(page.getByRole('cell', { name: /fps/ })).toHaveCount(12)
    expect(errors).toEqual([])
  })
})
