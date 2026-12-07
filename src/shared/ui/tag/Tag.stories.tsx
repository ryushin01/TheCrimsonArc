// Storybook 스토리 'shared/Tag': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tag } from './Tag'

const meta = {
  title: 'shared/Tag',
  component: Tag,
  args: { index: '01', children: 'Layers', tone: 'ink' },
} satisfies Meta<typeof Tag>

export default meta
type Story = StoryObj<typeof meta>

export const Ink: Story = {}
export const Crimson: Story = {
  args: { tone: 'crimson', index: '02', children: 'Frames' },
}
export const WithoutIndex: Story = {
  args: { index: undefined, children: 'Animation studio' },
}
export const Light: Story = {
  args: { tone: 'light', children: 'Specs' },
  globals: { backgrounds: { value: 'maroon' } },
}
