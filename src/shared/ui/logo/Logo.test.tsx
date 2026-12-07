// Logo의 동작을 사용자가 보는 결과(역할·이름으로 찾은 요소) 기준으로 검사합니다.

import { render, screen } from '@testing-library/react'
import { Logo } from './Logo'

describe('Logo', () => {
  it('링크 안에서 워드마크가 이름이 되고 심볼은 보조기기에서 숨긴 꾸밈이다', () => {
    const { container } = render(
      <a href="/">
        <Logo />
      </a>,
    )
    expect(screen.getByRole('link')).toHaveAccessibleName('The Crimson Arc')
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })
})
