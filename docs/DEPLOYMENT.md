# 배포

배포 방법과 하위 경로·구간 주소 설명은 [개발 가이드의 배포](DEVELOPMENT.md#배포)에 있습니다. 이 문서는 환경, 점검 목록, 되돌리기만 다룹니다.

## 환경

| 환경 | 주소                                                                     | 배포 방식                                                           |
| ---- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 운영 | https://ryushin01.github.io/TheCrimsonArc/                               | `main` 푸시마다 `.github/workflows/pages.yml`(문서만 바뀌어도 배포) |
| 운영 | https://ryushin01.github.io/TheCrimsonArc/storybook/                     | 같은 워크플로가 Storybook을 함께 빌드                               |
| 로컬 | http://localhost:5173(`pnpm dev`), http://localhost:4173(`pnpm preview`) | 미리보기 배포는 없음                                                |

환경 변수는 `BASE_PATH`(배포는 `/TheCrimsonArc/`)뿐이고 비밀값은 없습니다. Actions에서 **Run workflow**로 `main`을 수동 배포할 수 있습니다. 다른 브랜치를 고르면 빌드·배포 작업이 건너뜁니다(워크플로의 `main` 조건과 `github-pages` 환경의 브랜치 정책).

## 배포 전 점검

- [ ] `pnpm check`를 통과했습니다(CI도 같은 단계로 돌며 PR이 통과해야 병합).
- [ ] 새 주소·이미지는 `import.meta.env.BASE_URL` 기준입니다(하위 경로에서 맞아야 함).
- [ ] 버전·`CHANGELOG.md`·README 배지가 맞습니다.

## 배포 뒤 확인

- 배포 작업의 마지막 단계가 사이트, `/editor/`, `/studio/`, `/bench/`, `/storybook/`이 200인지 확인하고, 아니면 배포 실행이 실패합니다. 손으로 볼 때는 `curl -I`를 씁니다.
- 병합 직후 'Found 0 artifacts'로 실패하면 Actions에서 다시 실행합니다(배포 작업이 아티팩트가 하나 보일 때까지 기다리도록 이미 고쳐 두었습니다).

## 되돌리기

1. `gh run list --workflow pages.yml`로 직전 정상 배포를 확인합니다.
2. 문제 커밋을 `git revert`한 PR을 만들어 병합하면 `main` 푸시로 다시 배포됩니다. 진행 중인 배포는 취소하지 않으므로(`cancel-in-progress: false`) 끝난 뒤 다음 배포가 이어집니다.
