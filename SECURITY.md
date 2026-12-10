# 보안 정책

## 지원 범위

The Crimson Arc는 서버·로그인·사용자 데이터가 없는 정적 웹 쇼케이스(판매하지 않는 개인 프로젝트)입니다. 보안 수정은 `main`의 최신 버전에만 합니다.

## 취약점 제보

- 저장소 Security 탭 → Report a vulnerability(비공개 제보)로 알려 주세요. 공개 이슈에 취약점 내용을 쓰지 마세요.
- 제보에는 영향 범위, 재현 순서, 확인한 버전(`package.json`의 `version`)을 포함해 주세요.

## 비밀값

- 이 저장소는 비밀값을 쓰지 않습니다. 환경 변수는 `BASE_PATH`(하위 경로 빌드, 공개 값)뿐입니다.
- `.env`와 `VITE_*` 변수에 비밀값을 넣지 않습니다(클라이언트 번들에 들어갑니다). 유료 API 키를 쓰지 않습니다.
- 워크플로의 `permissions`는 CI가 `contents: read`이고, 체크아웃은 `persist-credentials: false`를 유지합니다.

## 외부 입력과 브라우저 저장소

- 실행 중 바깥 API·CDN·분석 도구를 부르지 않습니다. 글꼴·이미지·모델이 모두 사이트 안 파일이고, 오프라인 E2E(`e2e/offline.spec.ts`)가 바깥 요청 0건을 확인합니다.
- 구성기 조합 공유 주소(`?dial=…` 등)와 스튜디오로 가져오는 이미지, 저장값은 검사한 뒤 씁니다.
- `ryushin01.github.io`를 다른 프로젝트와 함께 쓰므로 브라우저 저장소 키는 `crimson-arc:`로 시작하고 IndexedDB 이름은 `crimson-arc`입니다. IndexedDB에는 Blob 대신 ArrayBuffer를 저장합니다.
- GitHub Pages는 응답 헤더를 바꿀 수 없어, 콘텐츠 보안 정책(CSP)은 프로덕션 빌드가 모든 HTML에 `<meta http-equiv="Content-Security-Policy">`로 넣습니다(`vite.config.ts`의 `CONTENT_SECURITY_POLICY`, 1.2.1). `frame-ancestors`·`X-Frame-Options` 같은 헤더 전용 항목은 여전히 붙이지 못합니다. Storybook은 따로 빌드해 넣지 않습니다.

## 서비스 워커

`scripts/service-worker.js`를 원본으로 빌드가 `dist/sw.js`를 만듭니다. 범위 밖 요청과 `storybook/`은 맡지 않고, 캐시 이름은 `crimson-arc:sw-`로 시작합니다.

## 의존성

- Dependabot PR은 그대로 병합하지 않고 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다.
- 하위 의존성 보안 경고는 `pnpm-workspace.yaml`의 `overrides`로 고친 버전에 맞춥니다.
- 에스코어드림 글꼴은 수정할 수 없어 받은 파일(`public/fonts/s-core-dream`)을 그대로 씁니다.
