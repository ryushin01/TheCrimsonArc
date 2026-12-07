// 사이트 공용 버튼입니다. 버튼(<button>)과 '버튼 모양 링크'(<a>)를 같은 모양으로 제공합니다.
// 누르면 무언가를 '하는' 것은 버튼, 다른 곳으로 '가는' 것은 링크를 써야 화면 낭독기가 올바르게 알려 줍니다(네이티브 요소 우선).

import type { ComponentPropsWithRef, ReactNode } from 'react'
import { cx } from '@/shared/lib/classnames'
import { Icon, type IconName } from '../icon'
import styles from './Button.module.css'

// 버튼 색 종류(리터럴 유니온 타입)
export type ButtonVariant = 'solid' | 'crimson' | 'light' | 'outline' | 'ghost'

// 버튼과 버튼 링크가 함께 쓰는 '모양' 속성
interface ButtonLookProps {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  // 아이콘 이름. 아이콘은 꾸밈이므로 보조기기에서 숨기고 글자가 이름이 됩니다.
  icon?: IconName
  iconPosition?: 'start' | 'end'
  children: ReactNode
}

// 버튼 안쪽(아이콘 + 글자). 버튼과 링크가 함께 씁니다.
// Pick<T, 'a' | 'b'>: T에서 고른 속성만 남긴 타입
function Content({
  icon,
  iconPosition,
  children,
}: Pick<ButtonLookProps, 'icon' | 'iconPosition' | 'children'>) {
  // 아이콘이 있을 때만 만듭니다. 없으면 null(React는 null을 그리지 않음).
  const iconElement = icon ? (
    <Icon
      name={icon}
      size={18}
      className={cx(styles.icon, iconPosition === 'end' && styles.iconEnd)}
    />
  ) : null
  return (
    <>
      {/* 아이콘 위치에 따라 글자 앞이나 뒤에 둡니다. */}
      {iconPosition === 'start' ? iconElement : null}
      <span>{children}</span>
      {iconPosition === 'end' ? iconElement : null}
    </>
  )
}

// 버튼 모양의 클래스 이름을 만듭니다. 다른 요소(label 등)에 버튼 모양만 입힐 때도 씁니다.
export function buttonClassName({
  variant = 'solid',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  className?: string
}): string {
  // CSS Modules: styles.button은 빌드 때 'Button_button_x1y2' 같은 고유 이름으로 바뀌어 다른 파일의 클래스와 겹치지 않습니다.
  return cx(
    styles.button,
    styles[variant],
    size === 'sm' && styles.sm,
    className,
  )
}

// 버튼의 속성 = 모양 속성 + <button>이 받는 모든 속성(onClick, disabled, ref 등).
// ComponentPropsWithRef: React 19에서는 ref도 일반 prop이라 forwardRef 없이 넘길 수 있습니다.
// Omit<T, 'children'>: children은 위에서 ReactNode로 따로 정했으므로 빼고 합칩니다.
export type ButtonProps = ButtonLookProps &
  Omit<ComponentPropsWithRef<'button'>, 'children'>

/** 모서리를 깎은 사이트 공용 버튼 */
export function Button({
  variant,
  size,
  icon,
  iconPosition = 'end',
  className,
  children,
  // type 기본값을 'button'으로: 폼 안에서 type을 빼먹으면 기본값 'submit'이 되어 폼을 보내 버리는 실수를 막습니다.
  type = 'button',
  // `...rest`: 위에서 꺼내지 않은 나머지 속성(onClick, aria-* 등)을 모읍니다.
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, className })}
      // 나머지 속성을 그대로 <button>에 펼쳐 넘깁니다.
      {...rest}
    >
      <Content icon={icon} iconPosition={iconPosition}>
        {children}
      </Content>
    </button>
  )
}

// 버튼 링크의 속성 = 모양 속성 + <a>가 받는 모든 속성(href 등)
export type ButtonLinkProps = ButtonLookProps &
  Omit<ComponentPropsWithRef<'a'>, 'children'>

/** 버튼 모양의 링크(다른 페이지·위치로 이동할 때) */
export function ButtonLink({
  variant,
  size,
  icon,
  iconPosition = 'end',
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <a className={buttonClassName({ variant, size, className })} {...rest}>
      <Content icon={icon} iconPosition={iconPosition}>
        {children}
      </Content>
    </a>
  )
}
