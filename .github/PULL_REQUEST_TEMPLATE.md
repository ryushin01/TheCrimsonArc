## 요약

<!-- 무엇을 왜 바꿨는지 1~3줄 -->

## 변경 사항

-

## 화면 변경 (있을 때)

<!-- 전/후 스크린샷. 화면 비교 기준 이미지(e2e/__screenshots__)를 바꿨다면 그 사실도 적어 주세요 -->

## 확인

- [ ] `pnpm check`(check:static · check:build · test:e2e · test:visual · lhci)를 로컬에서 통과했습니다.
- [ ] 버그 수정이면 고치기 전에 실패하는 테스트를 넣었습니다.
- [ ] 새 화면·상태는 키보드 조작과 axe 검사를 확인했고, 오프라인 E2E(`e2e/offline.spec.ts`)에도 더했습니다.
- [ ] 주소는 `import.meta.env.BASE_URL` 기준으로 만들어 하위 경로 배포에서도 맞습니다.
- [ ] 비밀값·`.env`를 커밋하지 않았고 `eslint-disable`·`--no-verify`로 검사를 피하지 않았습니다.
- [ ] 버전을 올렸으면 `package.json`·README 배지·`CHANGELOG.md`를 맞췄습니다.
