# 운영 런북

운영은 GitHub Pages의 정적 사이트(https://ryushin01.github.io/TheCrimsonArc/)입니다. 서버·DB가 없어 운영 문제는 배포 실패, 배포 직후 옛 화면, 하위 경로 주소 문제로 한정됩니다.

## 확인할 곳

| 무엇                                  | 어디서                                                                                                 |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 배포 상태                             | `gh run list --workflow pages.yml`, Actions의 **Pages** 워크플로                                       |
| 사이트·편집기·스튜디오·Storybook 응답 | `curl -I https://ryushin01.github.io/TheCrimsonArc/`(`/editor/`, `/studio/`, `/bench/`, `/storybook/`) |
| CI                                    | `gh pr checks`, Actions의 **CI** 워크플로                                                              |

## 심각도

| 등급 | 예                                    | 조치                |
| ---- | ------------------------------------- | ------------------- |
| 높음 | 사이트가 열리지 않거나 첫 화면이 멈춤 | 바로 되돌리기(아래) |
| 중간 | 한 페이지·구성기만 오작동             | 수정 PR             |
| 낮음 | 문구·표시 문제                        | 다음 배포           |

## 되돌리기

[DEPLOYMENT.md](DEPLOYMENT.md#되돌리기)의 순서를 따릅니다. 되돌린 뒤 주소가 200인지 확인합니다.

## 자주 생기는 문제

### 배포가 'Found 0 artifacts'로 실패

- Pages 배포 작업이 올린 직후 아티팩트가 목록에 보이지 않을 때 생긴 문제입니다. 지금은 배포 작업이 아티팩트가 하나 보일 때까지 기다립니다. 그래도 실패하면 Actions에서 **Run workflow**로 다시 배포합니다.

### 첫 화면이 'LOADING' 근처에서 멈춤

- 글꼴(에스코어드림)을 다 받은 뒤 화면을 보여 줍니다. 오프라인 다시 방문에서 멈췄다면 서비스 워커 캐시(`crimson-arc:sw-*`)를 확인합니다. 브라우저 개발자 도구의 Application에서 서비스 워커를 해제하고 새로고침하면 새 버전을 받습니다.

### 하위 경로에서 이미지·글꼴이 404

- 빌드에 `BASE_PATH=/TheCrimsonArc/`가 빠졌는지, 주소를 `import.meta.env.BASE_URL` 기준으로 만들었는지 확인합니다(`shared/config`의 `ROUTES`, `sequenceFrameUrl`).

### 새로고침·뒤로 가기에서 스크롤 위치가 어긋남

- `useScrollRestoration`(`shared/lib/scroll`)이 맡습니다. 동작과 WebKit 차이는 [개발 가이드](development.md#구간-주소와-스크롤-위치)에 있습니다.

### 화면 비교(test:visual)가 CI에서만 실패

- 기준 이미지는 Linux Playwright 컨테이너 결과물입니다. 화면을 의도해서 바꿨다면 `pnpm test:visual --update-snapshots`로 다시 만들거나, CI 실패 아티팩트 `visual-report`의 `e2e/__screenshots__`를 받아 커밋합니다([개발 가이드](development.md#품질-검사)).

## 사후 분석

문제를 수습한 뒤 원인·영향·조치를 PR 본문과 `CHANGELOG.md`에 남기고, 재발 방지 테스트를 함께 넣습니다.
