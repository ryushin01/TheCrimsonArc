// Storybook 스토리 'pages/home/DebugPanel': 상태별 모습을 따로 보고 axe 접근성 검사(e2e/storybook.spec.ts)를 받습니다.

import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { DebugPanel, DebugToggle } from './DebugPanel'

function Demo({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  return (
    <div style={{ color: '#fff' }}>
      <DebugToggle
        open={open}
        panelId="story-debug"
        onToggle={() => setOpen((value) => !value)}
      />
      <DebugPanel id="story-debug" open={open} />
    </div>
  )
}

const meta = {
  title: 'pages/home/DebugPanel',
  component: Demo,
  args: { initiallyOpen: false },
  globals: { backgrounds: { value: 'studio' } },
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}

/** 입자·시퀀스·첫 화면·DPR 값과 FPS 그래프가 있는 lil-gui 패널 */
export const Open: Story = { args: { initiallyOpen: true } }
