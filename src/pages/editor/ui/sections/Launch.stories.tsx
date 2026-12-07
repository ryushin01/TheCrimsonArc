// Storybook 스토리 'pages/editor/Launch': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Launch } from './Launch'

const meta = {
  title: 'pages/editor/Launch',
  component: Launch,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Launch>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
