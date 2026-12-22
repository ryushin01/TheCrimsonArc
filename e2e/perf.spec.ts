// 프로덕션 빌드를 실제 브라우저(Playwright)로 열어 '성능 (3D 화면)'을(를) 검사합니다.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { type Page, expect, test } from '@playwright/test'
import { skipIntro } from './helpers'

/*
 * 성능: 3D 화면(쇼케이스 구성기, 편집기 무대)에서 Web Vitals(LCP·CLS·INP)와 프레임을 잽니다.
 * - Web Vitals는 Google의 web-vitals 라이브러리(개발 의존성)를 페이지에 넣어 브라우저가 낸 값을 그대로 읽습니다.
 * - 실패 기준은 '나쁨'으로 떨어지지 않는 것(LCP 4초, INP 500ms)과 CLS 0.1(Lighthouse와 같음)이고,
 *   '좋음'(LCP 2.5초, INP 200ms)을 넘으면 경고로 남깁니다. CI는 GPU 없이 소프트웨어(SwiftShader)로 그려
 *   LCP가 2.5~3초를 오가므로 '좋음'으로 막으면 결과가 흔들립니다.
 *   INP '나쁨'은 CI(환경 변수 CI)에서만 실패로 막고, 로컬에서는 경고로 남깁니다.
 * - 프레임: 움직임을 멈춘 상태와 켠 상태의 평균 FPS·가장 긴 프레임을 기록하고 '계속 그린다'(멈추지 않음)를 확인합니다.
 *   SwiftShader는 큰 캔버스 합성만으로도 초당 1~2프레임이라 FPS 숫자로는 막지 않습니다.
 * - 측정값은 테스트 첨부(annotations)로 남겨 리포트에서 볼 수 있습니다.
 * 기기·엔진에 따라 달라지는 값이라 Chromium 데스크톱에서만 돌립니다. Lighthouse(lighthouserc.cjs)와 함께 봅니다.
 */

/** 실패 기준(Web Vitals '나쁨' 경계, CLS는 Lighthouse와 같은 0.1) */
const VITALS = { lcp: 4000, cls: 0.1, inp: 500 }
/** 경고 기준(Web Vitals '좋음') */
const GOOD = { lcp: 2500, inp: 200 }

const require = createRequire(import.meta.url)
// 패키지 exports에 IIFE 파일이 없어 기본 진입점(dist/) 옆의 파일을 씁니다.
// 초기화 스크립트는 함수 안에서 돌아 `var webVitals`가 전역에 남지 않으므로 window에 직접 붙입니다.
const WEB_VITALS = `${readFileSync(
  join(dirname(require.resolve('web-vitals')), 'web-vitals.iife.js'),
  'utf8',
)}\nwindow.webVitals = webVitals`

interface Vitals {
  lcp: number | null
  cls: number | null
  inp: number | null
}

/** 페이지를 열기 전에 web-vitals를 넣어, 값이 바뀔 때마다 window.__vitals에 남깁니다. */
async function watchVitals(page: Page) {
  await page.addInitScript({ content: WEB_VITALS })
  await page.addInitScript(() => {
    const vitals: Record<string, number | null> = {
      lcp: null,
      cls: null,
      inp: null,
    }
    Reflect.set(window, '__vitals', vitals)
    const api: unknown = Reflect.get(window, 'webVitals')
    if (typeof api !== 'object' || api === null) return
    const keep =
      (name: string) =>
      ({ value }: { value: number }) => {
        vitals[name] = value
      }
    for (const [name, fn] of [
      ['lcp', 'onLCP'],
      ['cls', 'onCLS'],
      ['inp', 'onINP'],
    ] as const) {
      const register: unknown = Reflect.get(api, fn)
      if (typeof register === 'function')
        register(keep(name), { reportAllChanges: true })
    }
  })
}

function readVitals(page: Page): Promise<Vitals> {
  return page.evaluate(() => {
    const value: unknown = Reflect.get(window, '__vitals')
    const pick = (key: string) => {
      const v: unknown =
        typeof value === 'object' && value !== null
          ? Reflect.get(value, key)
          : null
      return typeof v === 'number' ? v : null
    }
    return { lcp: pick('lcp'), cls: pick('cls'), inp: pick('inp') }
  })
}

/** requestAnimationFrame 간격을 durationMs 동안 재서 평균 FPS와 가장 긴 프레임(ms)을 돌려줍니다. */
function measureFrames(page: Page, durationMs = 3000) {
  return page.evaluate(
    (duration) =>
      new Promise<{ fps: number; maxFrameMs: number }>((resolve) => {
        const times: number[] = []
        const tick = (now: number) => {
          times.push(now)
          if (now - times[0]! < duration) requestAnimationFrame(tick)
          else {
            const gaps = times.slice(1).map((t, i) => t - times[i]!)
            resolve({
              fps: (gaps.length / (now - times[0]!)) * 1000,
              maxFrameMs: Math.max(...gaps),
            })
          }
        }
        requestAnimationFrame(tick)
      }),
    durationMs,
  )
}

function report(name: string, values: object) {
  test
    .info()
    .annotations.push({ type: name, description: JSON.stringify(values) })
}

/**
 * blockInp: INP '나쁨'을 CI에서 실패로 막을지. 편집기 무대만 false입니다(2026-12-23 유신 결정, #66):
 * Playwright 1.66(Chromium 161)의 소프트웨어 GPU(SwiftShader)에서 클릭 뒤 '화면 표시 지연'만 1.4~10초로 늘었고,
 * 입력 지연·처리 시간은 수 ms이며 메인 스레드 긴 작업도 없습니다. 같은 빌드가 Chromium 160에서는 0.13~0.15초입니다.
 */
function expectGoodVitals(vitals: Vitals, { blockInp = true } = {}) {
  for (const key of ['lcp', 'inp'] as const) {
    const value = vitals[key]
    if (value !== null && value > GOOD[key])
      test.info().annotations.push({
        type: 'warning',
        description: `${key.toUpperCase()} ${Math.round(value)}ms > '좋음' ${GOOD[key]}ms`,
      })
  }
  expect(vitals.lcp, 'LCP를 재지 못했습니다').not.toBeNull()
  expect(vitals.lcp ?? Infinity).toBeLessThanOrEqual(VITALS.lcp)
  expect(vitals.cls ?? 0).toBeLessThanOrEqual(VITALS.cls)
  // 기준(40ms)보다 짧은 상호작용만 있었으면 INP가 나오지 않으므로 0으로 봅니다.
  const inp = vitals.inp ?? 0
  // INP '나쁨'(500ms)은 CI(Linux)에서만 막습니다. Apple Silicon 로컬은 SwiftShader WebGL과
  // 기기 부하가 겹쳐 main 빌드로도 680~5840ms가 나오므로 경고로만 남깁니다(개발 판단).
  if (process.env.CI && blockInp) expect(inp).toBeLessThanOrEqual(VITALS.inp)
  else if (inp > VITALS.inp)
    test.info().annotations.push({
      type: 'warning',
      description: `INP ${Math.round(inp)}ms > '나쁨' ${VITALS.inp}ms (${blockInp ? '로컬이라' : '편집기 무대는 CI에서도'} 실패로 막지 않음)`,
    })
}

test.describe('성능 (3D 화면)', () => {
  test.describe.configure({ timeout: 120_000 })
  // 건너뜀 사유(엔진·화면 폭): 성능 수치는 같은 환경에서 재야 비교되므로 Chromium 데스크톱에서만 잽니다.
  test.skip(
    ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
    'Chromium 데스크톱에서만 잽니다.',
  )
  // 동작 줄이기: 사이트가 자동 연출을 멈춘 채 시작합니다(움직임 멈춤).
  test.use({ reducedMotion: 'reduce' })
  test.beforeEach(async ({ page }) => {
    await skipIntro(page)
    await watchVitals(page)
  })

  test('쇼케이스 구성기: Web Vitals와 3D 프레임', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 30_000,
    })
    await page.locator('#colors').scrollIntoViewIfNeeded()
    await expect(page.locator('#colors canvas')).toHaveCount(1, {
      timeout: 30_000,
    })
    // 구성기 안의 상호작용(조합 링크 복사)으로 INP를 잽니다.
    await page.getByRole('button', { name: '조합 링크 복사' }).click()
    await expect(page.getByText(/조합 링크를 복사했습니다/)).toBeVisible()

    const idle = await measureFrames(page)
    const vitals = await readVitals(page)
    report('web-vitals', vitals)
    report('frames-paused', idle)
    expectGoodVitals(vitals)
    expect(idle.fps).toBeGreaterThan(0)

    await page.getByRole('button', { name: '움직임 재생' }).click()
    const playing = await measureFrames(page, 5000)
    report('frames-playing', playing)
    expect(playing.fps).toBeGreaterThan(0)
  })

  test('쇼케이스 구성기: 3D가 붙는 동안 메인 스레드가 2초 넘게 멈추지 않는다', async ({
    page,
  }) => {
    // 첫 화면 시퀀스를 다 받은 뒤 구성기로 내려가, 3D가 준비될 때까지의 긴 작업(longtask)을 모읍니다.
    await page.addInitScript(() => {
      const tasks: number[][] = []
      Reflect.set(window, '__longTasks', tasks)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          tasks.push([entry.startTime, entry.duration])
      }).observe({ type: 'longtask', buffered: true })
    })
    await page.goto('/')
    await expect(
      page.getByRole('progressbar', { name: '제품 이미지 불러오기' }),
    ).toHaveCount(0, { timeout: 30_000 })
    const start = await page.evaluate(() => performance.now())
    await page.locator('#colors').scrollIntoViewIfNeeded()
    await expect(page.locator('#colors canvas')).toHaveCount(1, {
      timeout: 30_000,
    })
    // 시계 모델까지 준비되면 '3D 모델을 불러오는 중…' 안내가 비워집니다.
    await expect(page.getByText('3D 모델을 불러오는 중…')).toHaveCount(0, {
      timeout: 30_000,
    })
    const longest = await page.evaluate((since) => {
      const tasks: unknown = Reflect.get(window, '__longTasks')
      if (!Array.isArray(tasks)) return 0
      return Math.max(
        0,
        ...tasks
          .filter(
            (task): task is number[] =>
              Array.isArray(task) && Number(task[0]) >= since,
          )
          .map((task) => Number(task[1])),
      )
    }, start)
    report('longest-task-ms', { longest: Math.round(longest) })
    expect(longest).toBeLessThan(2000)
  })

  test('편집기 무대: Web Vitals와 3D 프레임', async ({ page }) => {
    await page.goto('/editor/')
    await expect(page.locator('html')).toHaveAttribute('data-fonts', 'ready', {
      timeout: 30_000,
    })
    await expect(page.locator('canvas[data-engine]')).toHaveCount(1, {
      timeout: 60_000,
    })
    // 레이어를 끄는 상호작용으로 INP를 잽니다.
    await page.getByRole('checkbox', { name: /배경/ }).uncheck()
    await expect(
      page.getByRole('img', { name: /합친 결과: 아치, 혜성/ }),
    ).toBeVisible()
    const frames = await measureFrames(page, 5000)
    const vitals = await readVitals(page)
    report('web-vitals', vitals)
    report('frames', frames)
    // 편집기 무대 INP는 경고로만 남깁니다(expectGoodVitals 설명, 2026-12-23 결정). LCP·CLS는 그대로 막습니다.
    expectGoodVitals(vitals, { blockInp: false })
    expect(frames.fps).toBeGreaterThan(0)
  })
})
