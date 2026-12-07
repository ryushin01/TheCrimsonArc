// Storybook 스토리 'pages/editor/Specs': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Specs } from './Specs'

const meta = {
  title: 'pages/editor/Specs',
  component: Specs,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Specs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
