// Storybook 스토리 'widgets/SiteFooter': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { SiteFooter } from './SiteFooter'

const meta = {
  title: 'widgets/SiteFooter',
  component: SiteFooter,
  args: { page: 'home' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SiteFooter>

export default meta
type Story = StoryObj<typeof meta>

export const Home: Story = {}
export const OtherPage: Story = { args: { page: 'other' } }
