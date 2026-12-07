// Storybook 스토리 'pages/studio/StudioPage': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { StudioPage } from './StudioPage'

const meta = {
  title: 'pages/studio/StudioPage',
  component: StudioPage,
  parameters: { layout: 'fullscreen' },
  globals: { backgrounds: { value: 'studio' } },
} satisfies Meta<typeof StudioPage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
