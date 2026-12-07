// Storybook 스토리 'pages/editor/EditorPage': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditorPage } from './EditorPage'

const meta = {
  title: 'pages/editor/EditorPage',
  component: EditorPage,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof EditorPage>

export default meta
type Story = StoryObj<typeof meta>

/** 0.1.0의 프레임 애니메이션 편집기 소개 페이지 전체 */
export const Default: Story = {}
