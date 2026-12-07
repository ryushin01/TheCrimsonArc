// 섹션 제목 위에 붙는 작은 라벨입니다(번호 + 영문 이름 + 막대 장식).

import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/classnames'
import styles from './Tag.module.css'

export interface TagProps {
  /** 앞에 붙는 번호(예: '01') */
  index?: string
  children: ReactNode
  tone?: 'ink' | 'crimson' | 'light'
  /** 라벨 글자의 언어(화면 낭독기 발음) */
  lang?: string
  className?: string
}

/** 섹션 제목 위의 작은 라벨: [01][LAYERS]|| */
export function Tag({
  index,
  children,
  tone = 'ink',
  lang = 'en',
  className,
}: TagProps) {
  return (
    <p className={cx(styles.tag, styles[tone], className)}>
      {/* 번호가 있을 때만 그립니다. `조건 ? 요소 : null`은 JSX에서 조건부로 그리는 흔한 방법입니다. */}
      {index ? <span className={styles.index}>{index}</span> : null}
      <span className={styles.label} lang={lang}>
        {children}
      </span>
      {/* 오른쪽 막대 장식은 뜻이 없으므로 보조기기에서 숨깁니다. */}
      <span className={styles.bars} aria-hidden="true" />
    </p>
  )
}
