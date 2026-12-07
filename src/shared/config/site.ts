// 사이트 전체가 함께 쓰는 설정(이름, 주소, 메뉴 섹션, 문서 한도)을 한곳에 모은 파일입니다.
// 값을 여러 곳에 흩어 쓰지 않고 여기서만 바꾸면 모든 화면에 반영됩니다.

// Vite가 빌드할 때 BASE_PATH로 정한 하위 경로를 넣어 주는 값입니다. ('/' 또는 '/TheCrimsonArc/')
// GitHub Pages는 https://ryushin01.github.io/TheCrimsonArc/ 처럼 하위 경로에 올라가므로
// 주소를 만들 때 '/editor/' 대신 늘 BASE를 앞에 붙여야 링크가 깨지지 않습니다.
const BASE = import.meta.env.BASE_URL

// `as const`를 붙이면 값이 바뀌지 않는 읽기 전용 객체가 되고, 타입도 string이 아니라 'The Crimson Arc' 같은 글자 그대로가 됩니다.
export const SITE = {
  name: 'The Crimson Arc',
  shortName: 'Crimson Arc',
  description: '호를 그리는 크림슨 베젤의 가상 기계식 파일럿 워치',
  url: 'https://ryushin01.github.io/TheCrimsonArc',
  repositoryUrl: 'https://github.com/ryushin01/TheCrimsonArc',
  // Storybook은 빌드 결과(dist/storybook)가 같은 사이트의 /storybook/ 아래에 함께 올라갑니다.
  storybookUrl: `${BASE}storybook/index.html`,
  author: '류창선',
  year: 2026,
} as const

// 페이지 주소 모음. 페이지마다 따로 만든 HTML(다중 페이지 앱)이라 라우터 라이브러리 없이 일반 링크로 이동합니다.
export const ROUTES = {
  home: BASE,
  editor: `${BASE}editor/`,
  studio: `${BASE}studio/`,
  bench: `${BASE}bench/`,
} as const

// interface는 객체의 모양(어떤 키에 어떤 타입이 오는지)을 적는 TypeScript 문법입니다.
export interface HomeSection {
  id: string
  /** 메뉴에 보이는 영문 이름 */
  label: string
  /** 화면 낭독기에 덧붙여 읽어 줄 한글 설명 */
  title: string
}

/**
 * 첫 화면(시계 쇼케이스)의 섹션 목록. id는 섹션 요소의 id이자 '#anatomy' 같은 링크의 목적지입니다.
 * `readonly HomeSection[]`는 배열을 실수로 push·splice하지 못하게 막는 읽기 전용 배열 타입입니다.
 */
export const PRODUCT_SECTIONS: readonly HomeSection[] = [
  { id: 'anatomy', label: 'Anatomy', title: '360도 분해' },
  { id: 'details', label: 'Details', title: '핵심 기능' },
  { id: 'colors', label: 'Colors', title: '색·재질' },
  { id: 'specs', label: 'Specs', title: '사양' },
]

/** 편집기 소개 페이지(/editor/)의 섹션 목록 */
export const EDITOR_SECTIONS: readonly HomeSection[] = [
  { id: 'layers', label: 'Layers', title: '레이어' },
  { id: 'frames', label: 'Frames', title: '프레임' },
  { id: 'export', label: 'Export', title: 'GIF 내보내기' },
  { id: 'open', label: 'Open', title: '이미지 열기' },
]

export interface NavItem {
  href: string
  /** 화면에 보이는 영문 이름 */
  label: string
  /** 화면 낭독기에 덧붙여 읽을 한글 설명. 이름 뒤의 `?`는 없어도 되는(선택) 속성이라는 뜻입니다. */
  title?: string
}

/**
 * 섹션 목록을 메뉴 항목(NavItem) 배열로 바꿉니다.
 * 다른 페이지에서 첫 화면의 섹션으로 가야 하면 pagePath(예: ROUTES.home)를 앞에 붙여 '/TheCrimsonArc/#colors'를 만듭니다.
 */
export function sectionNav(
  sections: readonly HomeSection[],
  pagePath?: string,
): NavItem[] {
  // map은 배열의 각 항목을 바꿔 같은 길이의 새 배열을 돌려줍니다. 원래 배열은 그대로입니다.
  return sections.map((section) => ({
    // `??`(널 병합)는 왼쪽이 null·undefined일 때만 오른쪽 값을 씁니다. 빈 문자열('')은 그대로 둡니다.
    href: `${pagePath ?? ''}#${section.id}`,
    label: section.label,
    title: section.title,
  }))
}

/**
 * 스튜디오(그리기)와 편집기 소개 페이지가 함께 쓰는 문서 한도.
 * 한쪽만 바꿔 '소개에는 48프레임, 실제로는 24프레임'처럼 어긋나지 않도록 한곳에 둡니다.
 */
export const LIMITS = {
  // 그림 한 변의 최대·최소 픽셀 수
  maxSize: 256,
  minSize: 8,
  // 레이어 최대 개수
  maxLayers: 8,
  // 프레임(애니메이션 장) 최대 개수
  maxFrames: 48,
  // 재생 속도(초당 프레임) 범위
  minFps: 1,
  maxFps: 24,
  // 되돌리기 기록을 몇 단계까지 남길지. 늘리면 메모리를 그만큼 더 씁니다.
  historyDepth: 50,
  // 가져올 수 있는 이미지 파일 최대 크기(15MB). 곱셈으로 적어 두면 단위가 한눈에 보입니다.
  maxFileBytes: 15 * 1024 * 1024,
} as const
