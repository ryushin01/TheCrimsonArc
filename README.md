# The Crimson Arc - Canvas 파일럿 워치 브랜드 쇼케이스

[![CI](https://github.com/ryushin01/TheCrimsonArc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ryushin01/TheCrimsonArc/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-1.3.3-8b0000)
![Storybook](https://img.shields.io/badge/Storybook-11-FF4785?logo=storybook&logoColor=white)

세계 최초의 특수합금 무브먼트 애쉬 코어(Ash Core)를 품은 가상의 기계식 파일럿 워치 **The Crimson Arc A-01**을 소개하는 스크롤·마우스 반응형 브랜드 쇼케이스입니다. 열두 조합이 공전하는 조디악 다이얼 인트로, 로딩과 빛나는 제목, 360도 회전·분해 이미지 시퀀스, 수천 개의 입자, 색을 바꾸는 3D 구성기를 HTML5 Canvas로 그렸습니다.

**[데모 바로 보기](https://ryushin01.github.io/TheCrimsonArc/)** · [편집기 소개](https://ryushin01.github.io/TheCrimsonArc/editor/) · [스튜디오](https://ryushin01.github.io/TheCrimsonArc/studio/) · [성능 비교](https://ryushin01.github.io/TheCrimsonArc/bench/) · [Storybook](https://ryushin01.github.io/TheCrimsonArc/storybook/index.html) · 주소에 `?debug`를 붙이면 lil-gui 디버그 패널이 열린 채로 시작합니다.

> **프로젝트 상태:** 판매하지 않는 **개인 프로젝트**이고, The Crimson Arc는 가상의 제품입니다. 시계는 SINN EZM 3의 각진 케이스를 바탕으로 파일럿 워치의 관례(12시 삼각형 문자판, 6시 크로노그래프, 3시 양파 크라운, 리벳 블랙 가죽 스트랩)를 따라 three.js로 직접 만들었고, 실제 브랜드의 로고·이름은 쓰지 않았습니다. 0.1.0의 프레임 애니메이션 편집기 소개는 `/editor/`에 있습니다.

## 목차

- [핵심 화면](#핵심-화면)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [프로젝트 구조](#프로젝트-구조)
- [문서](#문서)
- [웹 폰트](#웹-폰트)
- [출처](#출처)

## 핵심 화면

| 인트로 (조디악 다이얼)                                                                                                                                    | 인트로 (회전하며 들어가기)                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| ![로마 숫자와 분 눈금, 처음 15분의 크림슨 호를 두른 천문 원반 궤도에 A-01 열두 조합이 놓이고 가운데에 입장하기 버튼이 있는 인트로](docs/images/intro.jpg) | ![다이얼이 시계 방향으로 돌며 커지고 가운데가 원형으로 열려 뒤의 CRIMSON ARC 제목이 드러나는 장면](docs/images/intro-enter.jpg) |

| 첫 화면 (자료 받는 중)                                                                                             | 첫 화면 (마우스를 따라 흐르는 빛)                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| ![베젤 눈금과 크림슨 호가 차오르며 7세그먼트 숫자로 받은 비율을 보여 주는 로딩 화면](docs/images/home-loading.jpg) | ![CRIMSON ARC 큰 제목 글자 안을 크림슨 빛이 흐르고 아래에 제품 이름이 있는 첫 화면](docs/images/home.jpg) |

| Anatomy (360도 회전)                                                                             | Anatomy (분해)                                                                                              |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| ![시계가 돌아 A-01 각인이 있는 케이스백과 설명 카드가 보이는 화면](docs/images/anatomy-turn.jpg) | ![크리스털·베젤·문자판·케이스·무브먼트·케이스백이 앞뒤로 펼쳐진 분해 화면](docs/images/anatomy-explode.jpg) |

| Details (입자 실루엣)                                                                     | Details (마우스에 흩어지는 입자)                                                   |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![은빛과 크림슨 점 수천 개가 시계 모양으로 모인 화면](docs/images/details-silhouette.jpg) | ![점으로 그린 80K 글자가 마우스 주변에서 밀려난 화면](docs/images/details-80k.jpg) |

| Colors (색·재질 구성기)                                                                       | lil-gui 디버그 패널                                                                             |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| ![크림슨 문자판과 블랙 케이스를 노을 조명에 고른 3D 시계와 견본 목록](docs/images/colors.jpg) | ![오른쪽 위에 입자·시퀀스 값과 FPS 그래프가 있는 lil-gui 패널을 연 화면](docs/images/debug.jpg) |

| 성능 비교 (`/bench/`)                                            | 편집기 소개 (`/editor/`)                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![입자 수와 Canvas·DOM·SVG별 FPS를 잰 표](docs/images/bench.jpg) | ![긁힌 크림슨 금속 호와 DRAW IN LAYERS, MOVE IN FRAMES 제목이 있는 0.1.0 첫 화면](docs/images/editor.jpg) |

| 모바일 첫 화면                                                                                                     | 모바일 분해                                                                                              | Storybook                                                                             |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| <img src="docs/images/mobile-home.jpg" alt="좁은 화면에서 두 줄 제목 아래에 제품 소개가 놓인 첫 화면" width="240"> | <img src="docs/images/mobile-anatomy.jpg" alt="좁은 화면 폭에 맞춰 부품이 펼쳐진 분해 화면" width="240"> | ![사양 스토리와 페이지별 컴포넌트 목록이 보이는 Storybook](docs/images/storybook.jpg) |

## 주요 기능

| 구간        | 내용                                                                                                                                                                                                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 인트로      | 로마 숫자·분 눈금·처음 15분의 크림슨 호를 두른 조디악 다이얼 궤도에서 A-01 열두 조합(문자판 4 × 케이스 3, three.js로 미리 그린 AVIF)이 공전. 입장하기·스크롤·화면 누르기로 다이얼이 돌며 다가오고 가운데가 열려 첫 화면으로 들어감. 구간 링크·조합 공유 주소·새로고침·뒤로 가기·이번 탭에서 이미 본 경우·움직임 멈춤·동작 줄이기는 건너뜀 |
| 첫 화면     | OffscreenCanvas Worker가 그리는 로딩 애니메이션(눈금·크림슨 호·7세그먼트 %), 다 받으면 마우스를 lerp로 따라가며 제목 글자 안을 흐르는 빛                                                                                                                                                                                                  |
| Anatomy     | 스크롤 진행도에 맞춘 192장 이미지 시퀀스(AVIF·WebP). 2.8°씩 한 바퀴 돈 뒤 분해, lerp와 이웃 프레임 겹쳐 그리기, 핵심 프레임부터 촘촘하게 받기                                                                                                                                                                                             |
| Details     | `Particle` 클래스로 만든 입자 수천 개가 실루엣·80K·4Hz·42H로 모이고, 마우스와의 거리로 밀려났다가 복원력으로 돌아옴                                                                                                                                                                                                                       |
| Colors      | three.js 시계의 문자판·케이스·스트랩·조명(야광 포함)과 보는 방향을 고르면 색·거칠기·빛이 lerp로 바뀜. 고른 조합은 주소에 담아 링크로 공유하고, 2시·4시 푸셔로 6시 크로노그래프를 멈추고 0으로 되돌림(도는 중이면 플라이백)                                                                                                                |
| Next Model  | 후속 모델 The Scarlet Arc의 런칭 준비 소식. 화면에 들어오면 이름 그대로 선홍색 호를 SVG로 그려 냄                                                                                                                                                                                                                                         |
| 디버그 패널 | 헤더 오른쪽 위 **Debug**: 입자 수·반발력·복원력·마찰, 시퀀스 lerp, DPR 상한, 메인 스레드·Worker FPS 그래프                                                                                                                                                                                                                                |
| 실험실      | `/bench/` Canvas·DOM·SVG 성능 비교, `/editor/` 0.1.0 편집기 소개, `/studio/` 레이어·프레임·GIF 내보내기를 갖춘 픽셀 애니메이션 스튜디오                                                                                                                                                                                                   |
| 공통        | 한글 글꼴을 HTML에서 바로 받는 로딩 화면, 다른 페이지에서 온 `#구간`·새로고침·뒤로 가기 위치 되살리기, 움직임 멈춤·동작 줄이기(멈춘 3D는 바뀔 때만 그림)                                                                                                                                                                                  |

## 기술 스택

![React, TypeScript, Vite, three.js, pnpm, Vitest, GitHub Actions, GitHub](https://skillicons.dev/icons?i=react,ts,vite,threejs,pnpm,vitest,githubactions,github)

| 구분        | 사용 기술                                                                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 프레임워크  | React 19, TypeScript 6, Vite 8 (쇼케이스·편집기 소개·스튜디오·성능 비교·404 다중 페이지)                                                                                |
| 그래픽      | HTML5 Canvas 2D API, OffscreenCanvas + Web Worker, React Three Fiber 9, @react-three/drei 10, three.js                                                                  |
| 상태        | Jotai 3 (구성기 조합·크로노그래프), jotai-location (조합을 공유 주소와 맞춤)                                                                                            |
| 모션        | lenis, lerp·damp 직접 구현, lil-gui                                                                                                                                     |
| 이미지      | AVIF·WebP 시퀀스(sharp로 생성), 직접 구현한 GIF89a 인코더·디코더                                                                                                        |
| 스타일      | CSS Modules, CSS 변수 디자인 토큰, 웹 폰트 Electrolize·JetBrains Mono(@fontsource)·에스코어드림                                                                         |
| 품질        | ESLint (jsx-a11y strict), Prettier, Steiger (FSD), Vitest + Testing Library·React Three Test Renderer, Playwright E2E(Chromium·WebKit) + axe, Lighthouse CI, size-limit |
| 문서 · 배포 | Storybook 11 (addon-a11y), GitHub Pages, GitHub Actions                                                                                                                 |

입자 2만 개를 움직이면 Canvas 2D는 60fps(스크립트 1.7ms)를 지키고 DOM은 20fps, SVG는 26fps로 떨어집니다. 측정 방법과 표, DPR·OffscreenCanvas·`cancelAnimationFrame` 문제 해결은 [Canvas 렌더링 노트](docs/canvas.md)에 있습니다.

## 시작하기

Node.js 26(`.nvmrc`)과 pnpm 12가 필요합니다.

```bash
nvm use
corepack enable pnpm
pnpm install
pnpm dev    # http://localhost:5173 (편집기 소개 /editor/, 스튜디오 /studio/, 성능 비교 /bench/)
```

- **`.env`·비밀값 없이 바로 실행됩니다.** 시계 이미지 시퀀스, 3D 조명, 글꼴이 모두 저장소에 있고 바깥 API·CDN·분석 도구를 쓰지 않습니다(바깥 주소는 저장소 링크와 공유 미리보기 주소뿐).
- **오프라인:** 인터넷이 끊겨도 `pnpm dev`나 `pnpm build && pnpm preview`로 모든 페이지를 볼 수 있습니다. 배포본은 서비스 워커(`dist/sw.js`, 빌드할 때 만듦)가 처음 들어올 때 모든 페이지의 HTML·JS·CSS·글꼴·아이콘을 받아 두어, 한 번 들어온 뒤에는 끊겨도 그대로 뜹니다(본 시퀀스·라인업 이미지도 남겨 둠, 인터넷이 될 때는 늘 새 배포를 받음). Storybook은 서비스 워커가 맡지 않습니다.
- **설치:** 웹 앱 매니페스트가 있어 홈 화면에 설치할 수 있습니다.

| 명령                                  | 설명                                                    |
| ------------------------------------- | ------------------------------------------------------- |
| `pnpm build` / `build:all`            | 프로덕션 빌드 / Storybook(`dist/storybook`) 포함        |
| `pnpm storybook`                      | Storybook 개발 서버 (`http://localhost:6006`)           |
| `pnpm preview`                        | 빌드 결과 미리보기 (`http://localhost:4173`)            |
| `pnpm format:check` / `format`        | Prettier 검사 / 정리                                    |
| `pnpm lint` / `lint:css` / `lint:fsd` | ESLint / Stylelint / FSD(Steiger)                       |
| `pnpm typecheck`                      | 타입 검사                                               |
| `pnpm test` / `test:coverage`         | 단위·컴포넌트 테스트 / 커버리지 기준 검사               |
| `pnpm test:e2e` / `test:visual`       | 프로덕션 빌드 E2E / 화면 비교 (먼저 `build:all`)        |
| `pnpm check`                          | CI와 같은 검사 전부                                     |
| `pnpm size` / `lhci`                  | 번들·시퀀스 용량 예산 / Lighthouse CI                   |
| `pnpm sequence`                       | 시계 이미지 시퀀스 192장 다시 만들기 (AVIF·WebP)        |
| `pnpm lineup`                         | 인트로 다이얼의 A-01 열두 조합 다시 만들기 (AVIF·WebP)  |
| `pnpm screenshots`                    | README 화면·공유 이미지 다시 찍기 (`preview`를 띄운 뒤) |

검사 단계와 CI 구성은 [개발 가이드](docs/DEVELOPMENT.md#테스트와-품질)에 있습니다.

## 프로젝트 구조

```
src/
├─ app/        진입점(쇼케이스·편집기 소개·스튜디오·성능 비교·404), 전역 스타일과 토큰
├─ pages/      home(첫 화면 Worker, 시퀀스, 입자, 구성기, 디버그 패널), editor, studio, bench, render
├─ widgets/    site-header, site-footer
├─ features/   export-artwork(GIF·PNG 내보내기), import-image(열기·스튜디오로 넘기기)
├─ entities/   watch(시계 설정·3D 모델·시퀀스), artwork(레이어·프레임 모델)
└─ shared/     lib(canvas, preload, particles, gif, math, scroll, motion …), ui, config
public/sequence/  시계 이미지 시퀀스 192장 (lg 960px AVIF · sm 540px AVIF·WebP)
public/lineup/    인트로 다이얼의 A-01 열두 조합 (256px AVIF·WebP)
e2e/              Playwright E2E (화면 폭, axe, 키보드, 인트로, 이동·스크롤 위치, 시퀀스·입자·구성기, 편집·내보내기)
scripts/          시퀀스·라인업·README 화면·공유 이미지 생성
```

## 문서

| 문서                                           | 내용                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| [개발 가이드](docs/DEVELOPMENT.md)             | 페이지 구성, 구간별 렌더러, 시계 모델과 시퀀스 생성, 접근성, 테스트, 스크롤 위치 |
| [3D 시계 모델 바꾸기](docs/3D_MODELS.md)       | glTF를 폴더에 넣어 시계 모델 바꾸기, 방향·크기·압축·출처 기록                    |
| [아키텍처](docs/ARCHITECTURE.md)               | 구성, 계층, 렌더링, 저장소, 결정 기록(ADR)                                       |
| [시퀀스 다이어그램](docs/sequence-diagrams.md) | 첫 방문·인트로, 스크롤 시퀀스, 구성기·공유 주소, 스튜디오 인계, 오프라인         |
| [디자인 시스템](docs/DESIGN_SYSTEM.md)         | 색·글꼴·모양 토큰, 공용 컴포넌트                                                 |
| [Canvas 렌더링 노트](docs/canvas.md)           | 왜 Canvas인가, 방식별 성능 비교, DPR·OffscreenCanvas·루프 문제 해결              |
| [배포](docs/DEPLOYMENT.md)                     | 배포 방식, 환경, 배포 전 점검, 되돌리기                                          |
| [운영 런북](docs/RUNBOOK.md)                   | 확인할 곳, 문제별 조치                                                           |
| [보안 정책](SECURITY.md)                       | 제보 방법, 비밀값, 외부 입력·저장소                                              |
| [로드맵](ROADMAP.md)                           | 버전별 흐름과 다음 후보                                                          |
| [버전 기록](CHANGELOG.md)                      | 버전별 변경 내용                                                                 |

## 웹 폰트

- 영문·숫자는 Electrolize(400), 한글은 에스코어드림(400·600·700), 인트로 영문·숫자는 Zen Dots(400), 라벨·숫자는 JetBrains Mono(100~800 가변)입니다.
- 모두 같은 사이트에서 제공하고(바깥 CDN 없음), 저작자·라이선스·원본은 아래 출처 표에 있습니다.
- 에스코어드림은 수정할 수 없는 글꼴이라 받은 파일(woff, 굵기마다 약 350KB)을 그대로 씁니다(`public/fonts/s-core-dream`).
- 글자가 중간에 바뀌지 않게, 다 받을 때까지 베젤이 도는 로딩 화면을 보여 줍니다(8초가 지나면 운영체제 고딕으로 엶). 글꼴은 HTML에서 바로 받기 시작하고(`preload`), 첫 화면 이미지 시퀀스는 글꼴 뒤에 받습니다.
- 버튼·라벨처럼 JetBrains Mono를 쓰는 곳의 한글은 운영체제 글꼴로 보입니다.

## 출처

| 자료                                                              | 저작자                             | 사용 허락                            | 원본                                                                                                                    |
| ----------------------------------------------------------------- | ---------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Electrolize 글꼴 (영문·숫자 제목·본문, 큰 제목, 입자·시계판 글자) | Gaslight                           | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Electrolize) · [Fontsource](https://fontsource.org/fonts/electrolize)  |
| Zen Dots 글꼴 (인트로 영문·숫자)                                  | Yoshimichi Ohira                   | SIL OFL 1.1                          | [Google Fonts](https://fonts.google.com/specimen/Zen+Dots) · [Fontsource](https://fontsource.org/fonts/zen-dots)        |
| 에스코어드림 글꼴 (한글 제목·본문)                                | 에스코어(S-Core)                   | 무료(웹 임베딩 가능, 수정·판매 금지) | [눈누](https://noonnu.cc/font_page/223)                                                                                 |
| JetBrains Mono 글꼴 (라벨·숫자)                                   | The JetBrains Mono Project Authors | SIL OFL 1.1                          | [JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) · [Fontsource](https://fontsource.org/fonts/jetbrains-mono) |
| three.js (3D 시계)                                                | three.js authors                   | MIT                                  | [three.js](https://github.com/mrdoob/three.js)                                                                          |
| React Three Fiber · drei (3D 장면)                                | Poimandres                         | MIT                                  | [react-three-fiber](https://github.com/pmndrs/react-three-fiber) · [drei](https://github.com/pmndrs/drei)               |
| lenis (부드러운 스크롤)                                           | darkroom.engineering               | MIT                                  | [lenis](https://github.com/darkroomengineering/lenis)                                                                   |
| Jotai · jotai-location (구성기 상태)                              | Poimandres · Daishi Kato           | MIT                                  | [jotai](https://github.com/pmndrs/jotai) · [jotai-location](https://github.com/jotaijs/jotai-location)                  |
| lil-gui (디버그 패널)                                             | George Michael Brower              | MIT                                  | [lil-gui](https://github.com/georgealways/lil-gui)                                                                      |
| sharp (시퀀스 이미지 변환)                                        | Lovell Fuller                      | Apache-2.0                           | [sharp](https://github.com/lovell/sharp)                                                                                |

로고, 시계 3D 모델과 이미지 시퀀스, 문자판·베젤·케이스백 인쇄, 아이콘, 편집기 소개와 스튜디오의 샘플 그림, 화면 사진은 이 프로젝트에서 직접 만들었습니다. 받은 glTF 모델로 시계를 바꾸면 위 표에 그 모델의 저작자·라이선스·원본을 더합니다([3D 시계 모델 바꾸기](docs/3D_MODELS.md)).
