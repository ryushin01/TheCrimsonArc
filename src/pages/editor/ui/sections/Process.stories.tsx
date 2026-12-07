// Storybook 스토리 'pages/editor/Process': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Process } from './Process'

const meta = {
  title: 'pages/editor/Process',
  component: Process,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Process>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
