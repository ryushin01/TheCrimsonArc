// 프로덕션 빌드를 실제 브라우저(Playwright)로 열어 '접근성 상태'을(를) 검사합니다.

import { type Page, expect, test } from '@playwright/test'
import { axeViolations, sampleGif, skipIntro } from './helpers'

/*
 * 접근성 상태 검사: 다른 E2E가 첫 화면·대화상자·패널에서 돌리는 axe에 더해,
 * 페이지 전체(모든 구간을 지나온 뒤)와 사용자가 만드는 상태(움직임 멈춤, 메뉴 펼침, 파일 열기 오류·성공, 숨긴 레이어 알림, 재생 중)를
 * WCAG 2.2 AA axe로 검사합니다. 배치가 다른 데스크톱·모바일(Chromium)에서 돌립니다.
 */

const fontsReady = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
    timeout: 30_000,
  })

/**
 * id가 있는 구간마다 차례로 화면에 들여, 늦게 그리는 구간(3D·지연 로딩)을 모두 깨운 뒤 페이지 끝에 섭니다.
 * (시퀀스 구간은 매우 길어 한 화면씩 휠로 내려가면 소프트웨어 WebGL에서 너무 오래 걸립니다)
 */
async function scrollThrough(page: Page) {
  // 고정(sticky)·움직이는 구간은 '멈춘 요소'가 되지 않아 Playwright의 scrollIntoViewIfNeeded가 기다리므로 DOM으로 옮깁니다.
  const ids = await page
    .locator('main [id]')
    .evaluateAll((elements) => elements.map((element) => element.id))
  for (const id of ids) {
    await page.evaluate((target) => {
      document.getElementById(target)?.scrollIntoView({ block: 'start' })
    }, id)
    await page.waitForTimeout(200)
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  // 머리글은 색조가 바뀌면 글자·배경색을 0.3초 동안 전환하므로, 전환 중간 색으로 대비를 재지 않게 전환이 시작되고 끝나기를 기다립니다.
  await page.waitForTimeout(200)
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          !(animation instanceof CSSTransition) ||
          animation.playState !== 'running',
      ),
  )
}

test.describe('접근성 상태', () => {
  test.describe.configure({ timeout: 120_000 })
  // 건너뜀 사유(엔진): axe 규칙은 렌더링 엔진과 상관없어 WebKit에서 되풀이하지 않습니다.
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'axe 결과는 엔진과 상관없어 Chromium(데스크톱·모바일)에서만 돌립니다.',
  )
  test.beforeEach(({ page }) => skipIntro(page))

  // axeViolations는 빈 페이지를 열지 않는 legacy mode로 돌므로, 같은 출처 iframe 안의 위반까지 잡는지 봅니다.
  test('axe 검사가 페이지와 같은 출처 iframe의 위반을 찾는다', async ({
    page,
  }) => {
    await page.goto('/404.html')
    await page.evaluate(async () => {
      const image = document.createElement('img')
      image.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
      document.body.append(image)
      const frame = document.createElement('iframe')
      frame.title = '검사용 프레임'
      frame.srcdoc =
        '<!doctype html><html lang="ko"><title>t</title><button type="button"></button></html>'
      const loaded = new Promise((resolve) =>
        frame.addEventListener('load', resolve, { once: true }),
      )
      document.body.append(frame)
      await loaded
    })
    const violations = await axeViolations(page)
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^image-alt: /),
        expect.stringMatching(/^button-name: iframe /),
      ]),
    )
  })

  test('쇼케이스: 모든 구간을 지나온 페이지 전체', async ({ page }) => {
    await page.goto('/')
    await fontsReady(page)
    await scrollThrough(page)
    expect(await axeViolations(page)).toEqual([])
  })

  test('쇼케이스: 움직임을 멈춘 상태', async ({ page }) => {
    await page.goto('/')
    await fontsReady(page)
    await page.getByRole('button', { name: '움직임 멈춤' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused')
    await expect(
      page.getByRole('button', { name: '움직임 재생' }),
    ).toBeVisible()
    expect(await axeViolations(page)).toEqual([])
  })

  test('좁은 화면 메뉴를 펼친 상태(쇼케이스·편집기)', async ({
    page,
    isMobile,
  }) => {
    // 건너뜀 사유(화면 폭): 메뉴 버튼은 좁은 화면에만 있습니다.
    test.skip(!isMobile, '넓은 화면은 메뉴 버튼 없이 메뉴가 늘 보입니다')
    for (const path of ['/', '/editor/']) {
      await page.goto(path)
      await fontsReady(page)
      const button = page.getByRole('button', { name: '메뉴' })
      await button.click()
      await expect(button).toHaveAttribute('aria-expanded', 'true')
      expect(await axeViolations(page)).toEqual([])
    }
  })

  test('편집기: 모든 구간을 지나온 페이지 전체', async ({ page }) => {
    await page.goto('/editor/')
    await fontsReady(page)
    await scrollThrough(page)
    expect(await axeViolations(page)).toEqual([])
  })

  test('편집기: 이미지 열기 오류와 성공 상태', async ({ page }) => {
    await page.goto('/editor/#open')
    await fontsReady(page)
    const section = page.locator('#open')
    const input = section.locator('input[type="file"]')
    await input.setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello'),
    })
    await expect(section.getByRole('alert')).toBeVisible()
    expect(await axeViolations(page, '#open')).toEqual([])

    await input.setInputFiles({
      name: 'walk.gif',
      mimeType: 'image/gif',
      buffer: sampleGif(3),
    })
    await expect(
      section.getByRole('img', { name: /픽셀 아트로 바꾼 이미지/ }),
    ).toBeVisible()
    expect(await axeViolations(page, '#open')).toEqual([])
  })

  test('스튜디오: 숨긴 레이어 알림과 재생 중 상태', async ({ page }) => {
    await page.goto('/studio/')
    await fontsReady(page)
    await page.getByRole('checkbox', { name: '내 그림 보이기' }).uncheck()
    await page.getByRole('application', { name: /그림 캔버스/ }).focus()
    await page.keyboard.press('Enter')
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: '숨겨져 있어 그릴 수 없습니다' }),
    ).toBeAttached()
    expect(await axeViolations(page)).toEqual([])

    await page.getByRole('button', { name: '재생' }).click()
    await expect(page.getByRole('button', { name: '정지' })).toBeVisible()
    expect(await axeViolations(page)).toEqual([])
  })

  test('성능 비교: 페이지 전체', async ({ page }) => {
    await page.goto('/bench/')
    await fontsReady(page)
    await scrollThrough(page)
    expect(await axeViolations(page)).toEqual([])
  })
})
