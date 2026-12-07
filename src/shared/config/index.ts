// shared/config 슬라이스의 공개 API(입구)입니다.
// FSD(Feature-Sliced Design)에서는 다른 층이 슬라이스 안쪽 파일을 직접 import하지 않고 이 index.ts만 거칩니다.
// 그래서 안쪽 파일 이름을 바꿔도 이 파일만 고치면 되고, Steiger(pnpm lint:fsd)가 이 규칙을 검사합니다.
// `type HomeSection`처럼 type을 붙이면 타입만 내보내 실행 코드(번들)에는 남지 않습니다.

export {
  EDITOR_SECTIONS,
  type HomeSection,
  LIMITS,
  type NavItem,
  PRODUCT_SECTIONS,
  ROUTES,
  SITE,
  sectionNav,
} from './site'
