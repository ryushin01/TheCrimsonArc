# 디자인 시스템

토큰은 `src/app/styles/tokens.css`의 CSS 변수이고 스타일은 CSS Modules입니다. 글꼴 로딩은 `fonts.css`·`font-loader.css`, 기본값은 `base.css`에 있습니다.

## 색

| 토큰                                 | 값                               | 쓰임                                   |
| ------------------------------------ | -------------------------------- | -------------------------------------- |
| `--c-paper` / `--c-paper-deep`       | `#eeebe6` / `#e3ddd5`            | 밝은 바탕                              |
| `--c-maroon` / `--c-night`           | `#3a0a1c` / `#16070d`            | 어두운 바탕(스튜디오는 `--c-night`)    |
| `--c-ink` / `--c-ink-soft`           | `#2a0714` / `#5b3440`            | 밝은 바탕 위 글자(8.8:1 이상)          |
| `--c-on-dark` / `--c-on-dark-soft`   | `#fff` / `#e6c9d1`               | 어두운 바탕 위 글자                    |
| `--c-crimson` / `--c-crimson-bright` | `#b3203a` / `#d23350`            | 강조(브랜드 빨강)                      |
| `--c-scarlet`                        | `#ff2400`                        | 후속 모델 선홍색(어두운 바탕 위 5.1:1) |
| `--c-line` / `--c-line-strong`       | `rgb(42 7 20 / 16%)` / `#8a6f78` | 선(입력 칸 테두리는 3:1 이상)          |

## 글꼴·모양·움직임

- 제목·본문은 Electrolize + 에스코어드림(`--font-display`, `--font-body`), 숫자·코드는 JetBrains Mono Variable(`--font-mono`). 에스코어드림은 수정할 수 없어 받은 파일 그대로 씁니다. 인트로만 `--font-display`를 Zen Dots + 투혼경남체(통파일)로 덮어 씁니다.
- 모서리는 `--radius: 4px`, 깎은 사각형은 `--notch`와 `--clip-notch`. 간격은 `--gutter`, 머리글 높이 `--header-h`.
- 움직임은 `--ease-out`, `--ease-in-out`. '움직임 멈춤'과 운영체제 동작 줄이기를 따릅니다.

## 공용 컴포넌트(`src/shared/ui`)

`button`, `dialog`, `display-heading`, `error-boundary`, `icon`, `logo`, `tag`. `error-boundary`를 뺀 컴포넌트 옆에 Storybook 스토리(addon-a11y)가 있고 `e2e/storybook.spec.ts`가 모든 스토리를 axe로 검사합니다.

접근성 기준은 [개발 가이드](development.md#접근성-wai-aria-12--kwcag-22)에 있습니다.
