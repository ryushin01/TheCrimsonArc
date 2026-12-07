// NotFoundPage의 동작을 사용자가 보는 결과(역할·이름으로 찾은 요소) 기준으로 검사합니다.

import { render, screen } from '@testing-library/react'
import { NotFoundPage } from './NotFoundPage'

describe('NotFoundPage', () => {
  it('제목과 돌아갈 링크를 보여 준다', () => {
    render(<NotFoundPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName(
      '404: Frame not found',
    )
    expect(screen.getByRole('link', { name: '첫 화면으로' })).toHaveAttribute(
      'href',
      '/',
    )
    expect(screen.getByRole('main')).toBeInTheDocument()
  })
})
