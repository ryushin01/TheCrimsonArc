# ADR-001: Vite 다중 페이지 + React 19, Canvas·OffscreenCanvas 렌더링, GitHub Pages 정적 배포

- 상태: 채택
- 날짜: 2026-11-13(0.1.0 첫 버전 기준)

## 1. 배경

가상의 기계식 파일럿 워치를 소개하는 스크롤·마우스 반응형 쇼케이스를 개인 프로젝트로 공개해야 합니다. 서버·로그인·유료 API 없이 열려야 하고, 큰 이미지 시퀀스·입자·3D 구성기가 부드럽게 돌아야 하며, 한 번 방문하면 오프라인에서도 보여야 합니다.

## 2. 검토한 대안

[docs/canvas.md](../canvas.md)에 Canvas·DOM·SVG 성능 비교(`/bench/`)를 두고 비교했습니다. 라우터 라이브러리를 쓰는 SPA와 서버 렌더링 배포도 대안이었습니다.

## 3. 결정

- Vite 8 다중 페이지(`/`, `/editor/`, `/studio/`, `/bench/`, `404.html`), 라우터 라이브러리 없음, React 19
- 이미지 시퀀스·입자는 HTML5 Canvas 2D(OffscreenCanvas + Web Worker), 구성기 3D는 React Three Fiber·drei·three.js
- FSD v2.1 구조를 Steiger로 검사, 스타일은 CSS Modules + CSS 변수 토큰
- GitHub Pages에 정적으로 배포(`pages.yml`), 서비스 워커로 오프라인 동작

## 4. 선택 이유

- 정적 호스팅이면 서버 비용·비밀값이 없습니다.
- Canvas·Worker는 수천 개 입자와 시퀀스 재생에서 DOM·SVG보다 프레임이 안정적이었습니다([docs/canvas.md](../canvas.md#성능-비교)).
- 페이지가 네 곳뿐이라 다중 페이지 HTML만으로 충분하고 라우터를 번들에 넣지 않아도 됩니다.

## 5. 트레이드오프

- 캔버스·3D 내용은 접근성 트리에 없으므로 `role="img"` 이름이나 `aria-hidden` + 같은 내용의 본문을 함께 둬야 합니다([docs/DEVELOPMENT.md](../DEVELOPMENT.md#접근성-wai-aria-12--kwcag-22)).
- GitHub Pages는 응답 헤더를 바꿀 수 없어 보안 헤더를 붙이지 못하고, 하위 경로(`/TheCrimsonArc/`)라 모든 주소를 `BASE_URL` 기준으로 만들어야 합니다.
- CI의 헤드리스 Chromium은 소프트웨어 WebGL(SwiftShader)이라 3D 프레임·Lighthouse 성능 점수는 경고만 걸 수 있습니다.
