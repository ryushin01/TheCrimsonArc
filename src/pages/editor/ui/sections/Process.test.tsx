// Process의 동작을 사용자가 보는 결과(역할·이름으로 찾은 요소) 기준으로 검사합니다.

import { render, screen } from '@testing-library/react'
import { Process } from './Process'

describe('Process', () => {
  it('네 단계 목차가 각 섹션으로 연결된다', () => {
    render(<Process />)
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#layers',
      '#frames',
      '#export',
      '#open',
    ])
  })
})
