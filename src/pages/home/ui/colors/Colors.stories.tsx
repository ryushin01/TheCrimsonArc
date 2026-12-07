// Storybook 스토리 'pages/home/Colors': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Provider } from 'jotai'
import { Colors } from './Colors'

const meta = {
  title: 'pages/home/Colors',
  component: Colors,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <Provider>
        <Story />
      </Provider>
    ),
  ],
} satisfies Meta<typeof Colors>

export default meta
type Story = StoryObj<typeof meta>

/** 견본을 고르면 three.js 시계의 색·거칠기·야광이 lerp로 바뀝니다. */
export const Default: Story = {}
