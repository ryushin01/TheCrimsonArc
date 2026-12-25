# 아키텍처

## 시스템 개요

서버가 없는 정적 웹 앱입니다. Vite 8이 다중 페이지 HTML을 빌드하고, 브라우저에서 React 19가 화면을, Canvas 2D(OffscreenCanvas + Web Worker)와 three.js(React Three Fiber)가 시계 이미지·입자·3D를 그립니다.

페이지는 `/`(쇼케이스), `/editor/`, `/studio/`, `/bench/`, `404.html` 다섯이고 라우터 라이브러리는 쓰지 않습니다. `/render/`(`pages/render`)는 시퀀스 이미지 생성용이라 배포에 없습니다. 주소별 HTML·진입점 표는 [개발 가이드](DEVELOPMENT.md#페이지와-진입점)에 있습니다.

## 계층(FSD v2.1)

`app` → `pages` → `widgets` → `features` → `entities` → `shared` 순서입니다.

- **app**: 진입점(`entries`), 전역 스타일(`styles`: 글꼴, 토큰, 기본값)
- **pages**: 한 페이지에서만 쓰는 코드. 시계 쇼케이스의 섹션·렌더러·Worker, 편집기 소개의 섹션·3D 무대, 스튜디오의 편집기 UI·상태
- **widgets**: 모든 페이지가 함께 쓰는 머리글(`actions` 자리에 페이지 전용 버튼)과 바닥글
- **features**: 편집기 소개와 스튜디오가 함께 쓰는 내보내기(`export-artwork`)와 가져오기(`import-image`)
- **entities**: 시계 `watch`(설정·시각·분해 위치·시퀀스 주소, three.js 모델과 조명), 작품 `artwork`
- **shared**: `lib`(canvas, frame-loop, preload, particles, gif, pixel, math, scroll, motion, pointer, viewport, fonts, storage …), `ui`, `config`

`pnpm lint:fsd`(Steiger)가 층 규칙, 공개 API(`index.ts`), 슬라이스 간 import를 검사합니다. `package.json`의 `sideEffects`에 CSS와 `src/app`만 두어, 공개 API가 내보내는 3D 모델처럼 쓰지 않는 것은 번들에서 빠집니다.

## 렌더링

- 캔버스는 DPR에 맞추고, 오프스크린 렌더링은 Web Worker에서 하며, 루프는 `cancelAnimationFrame`으로 정리합니다([Canvas 렌더링 노트](canvas.md)).
- 구성기 3D는 움직임을 멈추거나 동작 줄이기면 바뀔 때만 그립니다(`frameloop="demand"`). 구성기 상태는 Jotai(`jotai-location`으로 주소와 동기화)로 관리합니다.
- 스크롤은 lenis, 첫 화면 인트로는 네이티브 `<dialog>`입니다.

## 데이터와 저장소

- 시계 이미지 시퀀스 192장과 인트로 다이얼 열두 조합은 스크립트(`pnpm sequence`, `pnpm lineup`)가 만들어 `public/`에 둡니다. 서버 요청은 없습니다.
- 브라우저 저장소는 `crimson-arc:` 키(`sessionStorage`의 스크롤 위치 등)와 IndexedDB `crimson-arc`(편집기 소개에서 스튜디오로 넘기는 파일을 잠시 보관)뿐입니다.
- 서비스 워커(`scripts/service-worker.js` → 빌드가 `dist/sw.js` 생성)가 한 번 방문 뒤 오프라인 동작을 맡습니다.

## 배포 구조

GitHub Pages에 `main` 푸시마다 배포합니다. 자세히는 [배포](DEPLOYMENT.md)에 있습니다.

## 주요 흐름

첫 방문·인트로, 스크롤 시퀀스, 구성기 조합과 공유 주소, 편집기에서 스튜디오로 넘기기, 오프라인은 [시퀀스 다이어그램](sequence-diagrams.md)에 순서대로 그렸습니다.

## 결정 기록

- [ADR-001: Vite 다중 페이지 + React 19, Canvas·OffscreenCanvas 렌더링, GitHub Pages 정적 배포](adr/001-vite-react-canvas-showcase.md)
