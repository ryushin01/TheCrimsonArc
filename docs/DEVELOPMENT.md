# 개발 가이드

## 페이지와 진입점

Vite 다중 페이지로 HTML을 내보냅니다. 라우터 라이브러리는 쓰지 않습니다.

| 주소       | HTML                | 진입점                          | 페이지                                       |
| ---------- | ------------------- | ------------------------------- | -------------------------------------------- |
| `/`        | `index.html`        | `src/app/entries/home.tsx`      | `pages/home` 시계 쇼케이스                   |
| `/editor/` | `editor/index.html` | `src/app/entries/editor.tsx`    | `pages/editor` 프레임 애니메이션 편집기 소개 |
| `/studio/` | `studio/index.html` | `src/app/entries/studio.tsx`    | `pages/studio` 픽셀 애니메이션 스튜디오      |
| `/bench/`  | `bench/index.html`  | `src/app/entries/bench.tsx`     | `pages/bench` Canvas·DOM·SVG 성능 비교       |
| 없는 주소  | `404.html`          | `src/app/entries/not-found.tsx` | `pages/not-found`                            |
| `/render/` | `render/index.html` | `src/app/entries/render.tsx`    | `pages/render` 시퀀스 생성용 (배포에 없음)   |

GitHub Pages는 없는 주소에 `404.html`을 돌려주므로 따로 설정하지 않습니다.

## 구조 (Feature-Sliced Design v2.1)

- **app**: 진입점(`entries`), 전역 스타일(`styles`: 글꼴, 토큰, 기본값)
- **pages**: 한 페이지에서만 쓰는 코드. 시계 쇼케이스의 섹션·렌더러·Worker, 편집기 소개의 섹션·3D 무대, 스튜디오의 편집기 UI·상태
- **widgets**: 모든 페이지가 함께 쓰는 헤더(`actions` 자리에 페이지 전용 버튼)와 푸터
- **features**: 편집기 소개와 스튜디오가 함께 쓰는 내보내기(`export-artwork`)와 가져오기(`import-image`)
- **entities**: 시계 `watch` (설정·시각·분해 위치·시퀀스 주소, three.js 모델과 조명), 작품 `artwork`
- **shared**: `lib`(canvas, preload, particles, gif, pixel, math, scroll, motion, pointer, viewport, fonts …), `ui`, `config`

`pnpm lint:fsd`(Steiger)로 계층 규칙, 공개 API(`index.ts`), 슬라이스 간 import를 검사합니다. `package.json`의 `sideEffects`에 CSS와 `src/app`만 두어, 공개 API가 내보내는 3D 모델처럼 쓰지 않는 것은 번들에서 빠집니다.

## 시계 쇼케이스 (`pages/home`)

| 구간        | 파일                                                       | 내용                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 인트로      | `ui/intro/Intro.tsx`, `ZodiacDial.tsx`, `lib/intro.ts`     | 글꼴 로딩 화면이 끝나는 작업 안에서 `<dialog>`를 `showModal()`로 열어 첫 화면이 비치지 않게 함. 다이얼은 세 겹의 SVG(고정 바깥 링, 반대로 도는 천문 원반, 시계와 함께 도는 궤도)를 HTML 요소로 감싸 `rotate`만 바꿔 합성 단계에서 돌리고, 시계는 궤도가 도는 만큼 반대로 돌려 똑바로 세움. 들어가기는 다이얼 회전·확대와 하늘 마스크의 원형 구멍(`@property --intro-hole`, 모르는 브라우저는 페이드). 닫힘은 open 속성이 빠지는 순간 처리(close 이벤트는 다음 렌더링 뒤로 밀림) |
| 첫 화면     | `lib/hero-renderer.ts`, `hero.worker.ts`, `hero-canvas.ts` | OffscreenCanvas Worker. 로딩 중에는 눈금·크림슨 호·7세그먼트 %, 다 받으면 마우스를 따라가는 빛 꼬리 16개를 제목 글자로 오려 냄                                                                                                                                                                                                                                                                                                                                                  |
| Anatomy     | `lib/sequence-frames.ts`, `sequence-player.ts`             | 핵심 프레임 25장(8장 간격) → 첫 스크롤 뒤 나머지 167장을 간격을 반씩 좁혀(4 → 2 → 1) 받음. 스크롤 진행도를 lerp로 따라가며 이웃 프레임을 겹쳐 그림                                                                                                                                                                                                                                                                                                                              |
| Details     | `lib/particle-scene.ts`, `shared/lib/particles`            | 입자 1,800~4,200개. 시퀀스 첫 프레임의 밝은 픽셀, 글자(80K·4Hz·42H)를 목표점으로 삼고 마우스 반발력과 복원력으로 움직임                                                                                                                                                                                                                                                                                                                                                         |
| Colors      | `ui/colors/WatchStage.tsx` (지연 로딩)                     | R3F 시계 모델. 견본을 고르면 재질 색·거칠기·야광을 lerp로 바꾸고, 보는 방향은 회전 목표만 바꿈. 움직임을 멈추면 바뀔 때만 그리고(`frameloop="demand"`), 처음 몇 초가 20fps 아래면 초침 박자에만 그림. 고른 조합은 주소(`?dial=…&view=…`, `model/config-url.ts`)에 담겨 '조합 링크 복사'로 공유하고, '2시 푸셔'(시작·정지)·'4시 푸셔'(초기화, 도는 중이면 플라이백)로 가운데 초침과 6시 적산계를 움직임(`entities/watch`의 `chrono`)                                             |
| Next Model  | `ui/next/NextModel.tsx`                                    | 후속 모델 The Scarlet Arc 예고. 화면에 들어오면 선홍색(`--c-scarlet`) 호를 `pathLength`와 `stroke-dashoffset`으로 그림. 동작 줄이기·자동 연출 멈춤이면 바로 보임                                                                                                                                                                                                                                                                                                                |
| 디버그 패널 | `ui/debug/DebugPanel.tsx`, `model/tuning.ts`               | 헤더 오른쪽 위 **Debug**(또는 `?debug`). 입자 수·반발력·복원력·마찰, 시퀀스 lerp, 빛, DPR 상한, 메인·Worker FPS 그래프                                                                                                                                                                                                                                                                                                                                                          |

- 엔진은 `model/tuning.ts`의 값을 매 프레임 직접 읽습니다. Worker로 보내야 하는 값만 `tuningEvents`로 알립니다.
- 시퀀스·입자 캔버스는 `lib/canvas-stage.ts`의 `mountCanvasStage`로 크기·DPR(디버그 패널의 상한 포함)을 맞추고 보이는 동안만 루프를 돌립니다.
- 로딩 진행률은 `model/load-store.ts`에 모여 첫 화면 캔버스(Worker)와 보조기기용 `<progress>`가 함께 씁니다. 12초가 지나도 다 못 받으면 첫 화면을 열고 나머지는 계속 받습니다.
- 핵심 프레임은 한글 글꼴 로딩 화면이 끝난 뒤(`whenFontsSettled`) 받기 시작합니다. 글꼴(약 1MB)과 함께 받으면 느린 회선에서 대역폭을 나눠 써서 로딩 화면이 길어집니다.
- 자세한 렌더링 원칙과 문제 해결은 [Canvas 렌더링 노트](canvas.md)에 있습니다.

### 시계 모델과 시퀀스 (`entities/watch`)

- 모델은 three.js 기본 도형과 `ExtrudeGeometry`·`LatheGeometry`로 만들고, 문자판·베젤·케이스백 인쇄는 Canvas 2D 흰 질감을 재질 색으로 물들입니다. 베젤 15분 호, 문자판 상징과 'AUTOMATIC' 문구, 초침, 날짜 숫자, 무브먼트 브리지의 빨강은 `ARC_COLOR`(`#8B0000`) 하나를 씁니다. 바탕이 같은 빨강인 크림슨 래커 문자판만 문구·상징·초침을 문자판의 밝은 인쇄색(`DIALS.crimson.ink`)으로 그립니다. 인쇄와 초침·날짜 원판은 조명에 밝아지지 않는 재질로 그려 화면에서도 그 색으로 보입니다. 파일럿 워치답게 크라운 가드 없는 대칭 케이스에 3시 양파 크라운, 12시 삼각형과 두 점·야광 아라비아 숫자·철길 분 눈금의 Type A 문자판(날짜 창은 3시), 10분마다 숫자를 둔 양방향 비행 시간 베젤, 리벳을 박은 가죽 스트랩(기본 블랙)을 씁니다. 크로노그래프로, 2시·4시 푸셔와 6시 30분 적산계(`SUBDIAL_Y`·`SUBDIAL_RADIUS`, 윗선을 크림슨 호가 감쌈)를 두고, 적산계 바늘은 `handAngles().counter`로 30분에 한 바퀴 돕니다. `WatchModel`에 `chrono`(`model/chrono.ts`의 `ChronoState`)를 주면 가운데 초침과 적산계가 잰 시간을 가리키고, `pushers`에 누른 시각을 주면 그 푸셔가 0.18초 동안 0.7mm 들어갔다 나옵니다. 처음 모습(`syncedChrono`)은 지금 시각의 초·분과 같아 누르기 전에는 지금까지와 똑같이 보입니다.
- `models/`에 glTF(`.glb`·`.gltf`)를 넣으면 `WatchModel`이 기본 시계 대신 그 모델을 그립니다. 없거나 불러오지 못하면 기본 시계입니다. 방향·크기·압축·출처는 [3D 시계 모델 바꾸기](3D_MODELS.md)에 있습니다.
- 시퀀스는 `pnpm sequence`가 개발 서버의 `/render/` 페이지에서 프레임마다 투명 PNG(1080px)를 받아 sharp로 줄여 저장합니다. 큰 프레임(`public/sequence/lg`, 960px)은 AVIF만, 작은 프레임(`sm`, 540px)은 AVIF와 WebP를 두고, AVIF를 못 읽는 브라우저는 작은 WebP를 씁니다. 192장 중 앞 128장은 2.8125°씩 한 바퀴, 뒤 64장은 3/4 각도로 돌며 분해됩니다. 모델을 바꾸면 다시 만듭니다. (실행 중에 `vite.config.ts`를 고치면 서버가 다시 시작되어 멈춥니다)
- 인트로 라인업은 `pnpm lineup`이 같은 렌더 페이지(`__renderLineup`)에서 `LINEUP`(`model/lineup.ts`, 문자판 4 × 케이스 3을 한 번씩, 12시는 기본 조합)의 조합마다 정면에서 크라운 쪽으로 살짝 돌린 투명 PNG를 받아, 가운데 66%를 잘라 256px AVIF·WebP로 저장합니다(`public/lineup`). 렌더 페이지 열기는 시퀀스와 함께 `scripts/lib/render-page.mjs`를 씁니다. 모델이나 견본 색을 바꾸면 시퀀스와 함께 다시 만듭니다.

## 편집기 소개 (`pages/editor`)

0.1.0의 첫 화면을 `/editor/`로 옮겼습니다. 크림슨 호 3D 무대(R3F), 스크롤 구간(`model/chapters.ts`), 레이어·플립북·GIF 만들기·이미지 열기 데모, lil-gui 튜닝 패널(`?gui`)이 그대로 있습니다. '스튜디오에서 이어 그리기'는 파일을 IndexedDB에 잠시 맡기고 `/studio/?open=1`로 넘깁니다.

## 스튜디오 (`pages/studio`)

- 상태는 `model/studio-store.ts` 한 곳에 있고, 컴포넌트는 `useStudio(선택자)`로 필요한 값만 구독합니다.
- 작품은 불변 스냅숏이라 되돌리기는 이전 스냅숏을 다시 쓰는 것으로 끝납니다. (50단계, 바뀌지 않은 셀은 버퍼를 공유)
- 획을 긋는 동안에는 작업 버퍼에만 그리고, 손을 떼면 한 번만 저장소에 넣습니다.

## GIF 인코더·디코더 (`shared/lib/gif`)

외부 라이브러리 없이 메디안 컷 팔레트, 플로이드–스타인버그 디더링, 가변 길이 LZW를 구현했습니다. 디코더는 처리 방식 0~3, 투명색, 지역 색표, 인터레이스를 지원합니다. 인코딩은 Web Worker에서 돌고, 테스트는 독립 디코더 omggif와 서로 해독해 봅니다.

## 접근성 (WAI-ARIA 1.2 · KWCAG 2.2)

- 본문 바로가기, 주 메뉴 `nav > h2 + ul`, 바닥글 메뉴는 제목으로 이름을 구분합니다. 좁은 화면 메뉴와 디버그 패널은 `aria-expanded` 디스클로저입니다.
- **좁은 화면 메뉴(6.1.2)**: 펼침 메뉴는 문서 순서상 메뉴 버튼 바로 뒤에 따로 두어(넓은 화면 메뉴는 그대로) 버튼에서 Tab을 누르면 메뉴 링크로 이어집니다. 메뉴 안에서 Esc로 닫으면 메뉴 버튼으로 초점을 돌려줍니다.
- **인트로(6.1.1·6.2.2)**: 네이티브 `<dialog>`의 `showModal()`로 열어 뒤 페이지를 비활성화하고 '입장하기'에 초점을 둡니다. 제목과 애쉬 코어 소개를 대화상자의 이름·설명으로 잇고, 시계마다 조합 이름을 대체 텍스트로 둡니다. Esc는 연출 없이 바로 닫고, 닫히면 다음 Tab이 '본문 바로가기'부터 시작합니다. 회전·확대 연출이라 동작 줄이기·움직임 멈춤에서는 열지 않습니다(`?intro=1`이어도). Ctrl+휠·핀치 확대는 막지 않고 들어가기로도 보지 않으며, `<dialog>`를 열 수 없는 브라우저에서는 인트로 없이 첫 화면을 보여 줍니다.
- **정지 기능(6.2.2)**: 헤더의 '움직임 멈춤'이 첫 화면 빛의 자동 떠돎, 구성기 시계의 흔들림과 초침을 멈춥니다. 운영체제의 '동작 줄이기'를 켜면 처음부터 멈추고 lenis를 끄며, 입자는 날아가지 않고 바로 자리를 잡습니다.
- **대체 텍스트(5.1.1)**: 첫 화면 캔버스와 큰 제목은 `aria-hidden`이고 같은 내용이 `h1`·본문에 있습니다. 시퀀스·입자·3D 무대는 감싼 요소에 지금 장면을 설명하는 `role="img"` 이름을 두고, 부품 설명과 단계는 목록으로 둡니다.
- **상태**: 로딩 중에는 `<progress>`로 진행률을, 구성기는 처음부터 있던 `role="status"`로 지금 조합을 알립니다. 지금 단계는 `aria-current="step"`과 왼쪽 선으로 함께 표시합니다.
- **키보드(6.1.1)**: 견본은 네이티브 라디오라 화살표로 고르고, 성능 비교 표는 이름 있는 `region`에 `tabIndex=0`을 줘 키보드로 가로 스크롤합니다.
- **명도 대비(5.4.3)**: 첫 화면 아래쪽 글자 뒤에는 어두운 그라데이션을 깔고, 빛이 본문까지 내려오지 않게 높이를 제한했습니다.

## 테스트와 품질

| 종류          | 위치                                   | 내용                                                                                                                                                                                                                                                                                                                              |
| ------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 단위·컴포넌트 | `src/**/*.test.ts(x)`                  | 캔버스 맞춤·루프, 이미지 미리 받기, 입자 힘, 시퀀스 재생, 시계 모델·재질·조명·크로노그래프(@react-three/test-renderer), 스크롤 위치 되살리기, 인트로(여는 조건·들어가기·늦은 close), 조합 주소, GIF, 스튜디오 상태, 섹션·페이지 (jsdom)                                                                                           |
| 스토리        | `src/**/*.stories.tsx`                 | 섹션, 견본, 디버그 패널, 공용 UI (addon-a11y)                                                                                                                                                                                                                                                                                     |
| E2E           | `e2e/*.spec.ts`                        | 프로덕션 빌드에서 Chromium(데스크톱·Pixel 7)과 WebKit(데스크톱 Safari·iPhone 14): 화면 폭별 넘침, axe, 키보드(좁은 화면 메뉴 포함), 글꼴 미리 받기, 인트로(입장·Esc·휠·탭·건너뛰는 경우), 구간 링크·새로고침·뒤로 가기 위치, 시퀀스·입자·구성기(공유 주소·크로노그래프·멈춘 3D는 그리기 쉼)·디버그 패널, 성능 비교, 편집·내보내기 |
| 화면 비교     | `e2e/visual.spec.ts`                   | 주요 화면(데스크톱·모바일)과 모든 스토리를 Linux Playwright 컨테이너의 기준 이미지(`e2e/__screenshots__`)와 비교                                                                                                                                                                                                                  |
| 성능          | `e2e/perf.spec.ts`                     | 3D 화면(구성기·편집기 무대)의 Web Vitals(LCP·CLS·INP)와 프레임                                                                                                                                                                                                                                                                    |
| 성능 · 크기   | `lighthouserc.cjs`, `.size-limit.json` | 페이지 네 곳(홈은 인트로 없이·인트로를 따로)의 접근성·권장사항·SEO 점수와 레이아웃 이동, 첫 화면 JS·3D·Worker·CSS·시퀀스 용량 예산                                                                                                                                                                                                |

오프라인 검사(`e2e/offline.spec.ts`)는 localhost 밖 요청을 모두 끊은 채 모든 페이지와 주요 상태(쇼케이스 첫 화면·인트로·공유 주소·`?debug`, 편집기 소개, 스튜디오 재생, 성능 비교, 404, Storybook)가 내용과 함께 뜨고 axe를 통과하는지, 바깥 요청과 콘솔 오류가 없는지 Chromium·WebKit 데스크톱·모바일에서 봅니다. 이어서 Chromium 데스크톱에서 서비스 워커를 켜고 한 번 들어온 뒤 localhost까지 끊어(다시 방문) 모든 페이지가 뜨는지 봅니다.

서비스 워커는 `scripts/service-worker.js`를 원본으로 빌드가 끝날 때(`vite.config.ts`의 `serviceWorker` 플러그인) 미리 받을 파일 목록과 버전(파일 내용 해시)을 넣어 `dist/sw.js`로 씁니다. 페이지·해시 없는 이미지는 네트워크 먼저(끊기면 저장한 것), 해시가 든 `assets/`는 저장한 것 먼저이고, 캐시 이름은 `crimson-arc:sw-`로 시작하며 범위 밖과 `storybook/`은 맡지 않습니다. 개발 서버와 다른 E2E에서는 등록하지 않습니다(`playwright.config.ts`의 `serviceWorkers: 'block'`). 서비스 워커는 페이지를 다 읽은 뒤 등록되므로 그 전에 받은 첫 화면 시퀀스 프레임은 워커를 거치지 않습니다. 처음 들어온 페이지가 맡겨지면 이미 받은 같은 출처 자료 주소를 워커에 보내고(`cache-loaded` 메시지, `src/app/lib/serviceWorker.ts`), 워커는 그중 시퀀스·라인업 이미지를 받아 둡니다. 다시 방문 E2E는 `sw.js` 응답을 첫 화면 프레임을 다 받을 때까지 붙잡아 이 경우를 늘 재현합니다.

### 품질 검사

- **한 번에:** `pnpm check`가 CI와 같은 검사를 차례로 돌립니다(`check:static` → `check:build` → `test:e2e` → `test:visual` → `lhci`).
- **단위 테스트 설정:** `vitest.config.ts`는 `vmThreads` 풀로 jsdom을 워커마다 한 번만 만들고, React Three Fiber·drei·test-renderer와 drei가 부르는 maath·troika를 ESM 판으로 풉니다(별칭·`mainFields`·`server.deps.inline`). CJS 판이 섞이면 `require("three")` 경고가 나고 three가 두 벌 올라갑니다. jsdom에 없는 브라우저 API(`matchMedia`·옵저버·`performance.getEntriesByType`)는 `vitest.setup.ts`에서 채웁니다(1.3.1).
- **커버리지:** `pnpm test:coverage`(`@vitest/coverage-v8`). 로직 계층(`src/shared/lib`, `src/*/*/model`, `src/*/*/api`)은 문장·분기·함수·줄 80%, 전체는 `vitest.config.ts`의 기준선(1.1.7에 잰 값) 아래로 내려가면 실패합니다. `pnpm coverage:summary`가 표를 찍고, CI에서는 실행 요약(`$GITHUB_STEP_SUMMARY`)에 씁니다.
- **화면 비교:** `pnpm test:visual`(`playwright.visual.config.ts`). 글꼴 렌더링이 운영체제마다 달라 기준 이미지는 Linux용 Playwright 공식 이미지(`mcr.microsoft.com/playwright`)에서 만들고, macOS에서는 같은 이미지를 Docker로 띄워 돌립니다(`scripts/visual.mjs`). 동작 줄이기·CSS 전환 끄기·고정 시각으로 멈추고 캔버스·WebGL은 숨깁니다(바탕과 글자만 비교). WebGL 컨텍스트가 하나라도 있으면 CI의 헤드리스 Chromium(SwiftShader)이 화면 찍기에 답하지 않아 시간 제한을 넘기므로, 주요 화면은 WebGL이 없는 브라우저처럼 열어(구성기는 '3D를 그리지 못했습니다' 안내) 찍습니다. 3D가 화면 대부분이거나 3D를 따라 DOM이 매 프레임 움직이는 스토리(WatchModel·WatchLighting·WatchStage·Colors·EditorPage)와 편집기 소개 페이지, 동작 줄이기에서 열리지 않는 인트로는 비교하지 않습니다. 화면을 일부러 바꿨으면 `pnpm test:visual --update-snapshots`로 다시 만들거나, 기준 이미지를 지우고 CI를 돌려 실패 아티팩트 `visual-report`의 `e2e/__screenshots__`를 받아 커밋합니다.
- **성능:** `e2e/perf.spec.ts`가 web-vitals로 LCP ≤ 4초·INP ≤ 500ms('나쁨' 경계)·CLS ≤ 0.1에서 실패하고, '좋음'(LCP 2.5초·INP 200ms)을 넘으면 경고로 남깁니다. 프레임은 움직임을 멈춘·켠 상태의 평균 FPS·가장 긴 프레임을 기록하고 계속 그리는지만 확인합니다. 편집기 무대의 INP만은 CI에서도 경고로 남깁니다(2026-12-23 결정, Chromium 161의 SwiftShader에서 클릭 뒤 화면 표시 지연만 1\~10초로 늘고 메인 스레드 일은 없음). 구성기 INP는 그대로 막습니다. CI의 소프트웨어 WebGL(SwiftShader)은 큰 캔버스 합성만으로 초당 1\~2프레임이라 FPS 숫자로는 막지 않습니다. 측정값은 리포트의 annotations에 남습니다. Lighthouse CI·size-limit 기준은 그대로입니다.
- **접근성:** 화면마다의 axe에 더해 `e2e/a11y.spec.ts`가 페이지 전체와 사용자가 만드는 상태(움직임 멈춤, 메뉴 펼침, 파일 열기 오류·성공, 숨긴 레이어 알림, 재생 중)를, `e2e/storybook.spec.ts`가 모든 스토리를 검사합니다.

CI(`.github/workflows/ci.yml`)는 바뀐 파일을 나눈 뒤 `check:static`과 `check:build`를 함께 돌리고, 빌드 결과(`dist` 아티팩트)를 받아 E2E(샤드 3개)·화면 비교(Playwright 컨테이너)·Lighthouse를 나란히 돌립니다. 문서만 바뀌면 `check:static`만 돕니다. pnpm 저장소·Vitest·Vite·Storybook·Playwright 브라우저는 캐시하고, 같은 브랜치의 이전 실행은 취소합니다. 실패하면 Playwright 리포트·차이 이미지·Lighthouse 리포트를 7일 보관으로 올립니다. CI에는 GPU가 없어 소프트웨어 WebGL(SwiftShader)을 쓰므로 Lighthouse 성능 점수는 경고만 냅니다.

## Safari(WebKit)에서 다른 점

E2E를 WebKit으로도 돌려 찾은 차이와 대응입니다.

- macOS Safari는 기본 설정에서 Tab이 입력 칸만 오가고 링크는 Option+Tab으로 옮겨 갑니다. 키보드 E2E는 WebKit에서 Alt+Tab을 씁니다(`e2e/helpers.ts`의 `tabKey`).
- Safari는 마우스로 누른 버튼에 초점을 주지 않습니다. 대화상자는 열 때 `activeElement`가 `body`면 마지막으로 누른 대화형 요소로 초점을 돌려줍니다.
- 비공개 창(과 Playwright WebKit)은 IndexedDB에 Blob을 넣지 못합니다. 페이지 사이에 넘기는 파일은 바이트(ArrayBuffer)와 이름·형식만 저장합니다(`shared/lib/storage`).
- 텍스트 입력 칸의 기본 폭이 Chromium보다 넓어 그리드 칸을 밀어냅니다. 패널은 `minmax(0, 1fr)`과 `min-width: 0`으로 줄어들 수 있게 둡니다.
- 새로고침·뒤로 가기에서 스크롤 위치를 스스로 되돌리지 못하고, 문서를 읽는 동안(DOMContentLoaded 전) `performance.getEntriesByType('navigation')`이 비어 있습니다. 옮긴 직후 맨 위로 되돌리는 경우도 있어 `useScrollRestoration`이 1.5초 동안 다시 맞춥니다(배포 절의 '구간 주소와 스크롤 위치').
- 스크롤 앵커링으로, 위쪽 내용 높이가 바뀌면 스크롤 위치도 그만큼 옮깁니다. 글꼴 로딩 화면이 기다리지 않는 제목·숫자용 글꼴이 늦게 오면 되돌린 위치가 밀려(새로고침 4000 → 4026, `#colors`가 머리글 아래 72px → 71px), 페이지 글꼴을 모두 받은 뒤까지 문서 크기 변화를 지켜보며 다시 맞춥니다.
- 미리보기 서버(vite preview)는 `Cache-Control: no-cache`를 고정으로 보내, WebKit은 미리 받은 글꼴을 쓰기 전에 다시 받습니다. 운영(GitHub Pages, `max-age=600`)에서는 한 번만 받으므로 그 E2E는 Chromium에서만 셉니다.

## Chromium에서 찾은 문제

- 선택 모양을 `:has(input:checked)`로 그리면, 같은 묶음의 다른 라디오를 고를 때 자동으로 해제된 쪽을 다시 그리지 않는 경우가 있습니다(부하가 클 때 드러남). 견본·선택지는 React가 감싼 칸에 붙이는 `data-checked`로 그립니다.
- GPU가 없는 환경(CI의 SwiftShader)에서는 3D를 매 프레임 그리면 페이지가 거의 멈춥니다. 구성기는 처음 몇 초가 20fps 아래면 초침 박자와 조작에 맞춰서만 그립니다(`FrameBudget`).
- 같은 환경에서 `--ignore-gpu-blocklist`만 주면 Chromium이 SwiftShader를 진짜 GPU처럼 다뤄 2D 캔버스(첫 화면 시퀀스·입자)와 페이지 래스터까지 같은 소프트웨어 GPU로 보냅니다. 그러면 새 WebGL 컨텍스트의 첫 셰이더 연결(`getProgramInfoLog` 등 동기 호출)이 그 일 뒤에서 2~30초 기다려 메인 스레드가 멈추고, 그동안 캔버스가 DOM에 보이지 않아 3D를 기다리는 E2E가 시간 제한을 넘깁니다. 그래서 E2E는 `--disable-accelerated-2d-canvas`·`--disable-gpu-rasterization`으로 2D 캔버스·래스터를 CPU에 두고 소프트웨어 GPU에는 WebGL만 맡깁니다(GPU가 없는 실제 기기와 같은 구성). `e2e/perf.spec.ts`가 구성기 3D가 붙는 동안 가장 긴 작업이 2초를 넘지 않는지 봅니다.
- 같은 환경에서 캔버스를 계속 그리는 쇼케이스 첫 화면은, 같은 컨텍스트에 새 페이지를 열었다 닫으면 그 뒤 20~48초 동안 화면을 그리지 않고 Playwright 명령에도 답하지 않습니다. axe의 기본 방식이 결과를 모으려고 빈 페이지를 열므로, E2E의 `axeViolations`(`e2e/helpers.ts`)는 페이지 안에서 도는 legacy mode를 씁니다(규칙·범위·같은 출처 iframe 검사는 같음).

## 배포

`main`에 올라오면 `.github/workflows/pages.yml`이 `BASE_PATH=/TheCrimsonArc/`로 사이트와 Storybook을 함께 빌드해 GitHub Pages에 올립니다. 주소는 `import.meta.env.BASE_URL`을 기준으로 만들므로(`shared/config`의 `ROUTES`, `sequenceFrameUrl`) 하위 경로에서도 맞습니다.

빌드 작업과 배포 작업을 나누고, 아티팩트 이름에 시도 번호를 붙여(`github-pages-<시도>`) 다시 실행해도 같은 이름이 둘 생기지 않게 했습니다. 배포 작업은 아티팩트가 목록에 정확히 하나 보일 때까지 기다린 뒤 `deploy-pages`를 부릅니다(올린 직후 목록에 안 보여 'Found 0 artifacts'로 실패하던 문제). 진행 중인 배포는 취소하지 않습니다(`cancel-in-progress: false`).

- 사이트: https://ryushin01.github.io/TheCrimsonArc/
- 편집기 소개 · 스튜디오 · 성능 비교: `/editor/`, `/studio/`, `/bench/`
- Storybook: https://ryushin01.github.io/TheCrimsonArc/storybook/

같은 출처(`ryushin01.github.io`)를 다른 프로젝트와 함께 쓰므로, 브라우저 저장소 키는 `crimson-arc:`로 시작하고 IndexedDB 이름도 `crimson-arc`로 구분합니다.

### 구간 주소와 스크롤 위치

내용을 자바스크립트가 그리므로, 브라우저는 내용이 생기기 전에 `#구간` 찾기와 스크롤 위치 되돌리기를 끝내 버립니다. 쇼케이스와 편집기 소개는 `useScrollRestoration`(`shared/lib/scroll`)으로 글꼴 로딩 화면이 끝난 뒤 다른 페이지에서 온 `#구간`으로 가고, 새로고침·뒤로 가기면 떠날 때 `sessionStorage`(`crimson-arc:scroll:경로#구간`)에 저장한 위치로 돌아갑니다. 브라우저가 이미 옮겼으면 건드리지 않고, 옮긴 직후 WebKit이 맨 위로 되돌리면 1.5초 동안 다시 맞춥니다(사용자가 움직이면 그만둠). WebKit은 문서를 읽는 동안 탐색 기록(`performance.getEntriesByType('navigation')`)이 비어 있어 `performance.navigation`으로 대신합니다. 되돌린 뒤에는 글꼴 로딩 화면이 기다리지 않는 제목·숫자용 글꼴(Electrolize·JetBrains Mono)이 늦게 와 위쪽 높이가 바뀌는 경우가 있어, 페이지 글꼴(`document.fonts`)을 모두 받은 뒤 1.5초까지 문서 크기 변화(`ResizeObserver`)를 지켜보며 다시 맞춥니다(최대 10초). 사용자가 휠·터치·키·클릭을 쓰면 바로 그만두고, 입력 없이 움직인 경우(창 스크롤바 끌기, 스크린 리더의 이동)도 '문서 높이는 그대로인데 위치가 바뀐 것'으로 알아채 그만둡니다. 높이가 바뀌며 밀린 것은 스크롤 앵커링이므로 다시 맞춥니다. `#구간`으로 왔을 때 브라우저가 이미 옮겼더라도 그 구간 윗선이 머리글 여백에서 32px 안이면 옮기지는 않고 같은 방식으로 지켜봅니다.

첫 화면 인트로는 `#구간`·조합 주소(`?dial=…` 등, `hasSharedConfig`)·새로고침·뒤로 가기에서 열지 않아(`shouldShowIntro`, `navigationType`) 이 위치 되살리기와 겹치지 않습니다. 열려 있는 동안은 `html[data-intro]`로 스크롤을 잠그고 lenis를 켜지 않으며, 닫힌 뒤에는 이어지는 관성 휠·키 반복이 첫 화면을 내리지 않게 입력이 잠깐 끊길 때까지 막습니다.

## README 화면 다시 만들기

```bash
pnpm build:all
pnpm preview          # http://localhost:4173
pnpm screenshots      # 다른 터미널에서. docs/images/*.jpg, public/og.jpg, public/og-editor.jpg, public/apple-touch-icon.png
```

일부만 다시 찍으려면 `ONLY=intro,home pnpm screenshots`처럼 묶음 이름을 줍니다(이름은 `scripts/screenshots.mjs` 머리말). 다른 포트에 띄웠으면 `BASE_URL`로 알려 줍니다.

화면의 시계와 그림은 모두 코드로 만든 가상의 것이라 개인정보가 없습니다.
