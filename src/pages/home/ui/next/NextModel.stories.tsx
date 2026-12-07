// Storybook 스토리 'pages/home/NextModel': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { NextModel } from './NextModel'

const meta = {
  title: 'pages/home/NextModel',
  component: NextModel,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof NextModel>

export default meta
type Story = StoryObj<typeof meta>

/** 화면에 들어오면 선홍색 호가 왼쪽부터 그려지고 호 위의 점이 나타납니다. */
export const Default: Story = {}
