// Storybook 스토리 'pages/editor/LayerStack': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayerStack } from './LayerStack'

const meta = {
  title: 'pages/editor/LayerStack',
  component: LayerStack,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 760 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LayerStack>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
