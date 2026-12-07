// Storybook 스토리 'pages/home/Lab': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Lab } from './Lab'

const meta = {
  title: 'pages/home/Lab',
  component: Lab,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Lab>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
