// 섹션의 큰 영문 제목(두 줄, 둘째 줄 들여쓰기)입니다. 모양은 CSS Modules가, 의미(h1~h3)는 as 속성이 정합니다.

import { Fragment } from 'react'
import { cx } from '@/shared/lib/classnames'
import styles from './DisplayHeading.module.css'

// 제목 속성. as로 heading 단계를 고릅니다(문서 구조에 맞는 단계를 써야 보조기기 목차가 맞음).
export interface DisplayHeadingProps {
  as?: 'h1' | 'h2' | 'h3'
  /** 줄마다 하나씩. 둘째 줄부터 번갈아 들여 씁니다. */
  lines: readonly string[]
  /** 화면에는 숨기고 제목 이름 앞에 붙일 말(예: 브랜드 이름). 화면 낭독기는 '브랜드 이름 + 제목'으로 읽습니다. */
  prefix?: string
  id?: string
  tone?: 'ink' | 'light' | 'crimson'
  align?: 'start' | 'center'
  // 영문 제목이라 기본 lang="en". 화면 낭독기가 영어 발음으로 읽습니다.
  lang?: string
  className?: string
}

/** 영문 대문자 두 줄 제목(둘째 줄 앞에 선) */
export function DisplayHeading({
  // `as: Heading`: 구조 분해하면서 이름을 바꿉니다. JSX에서 대문자로 시작해야 변수(컴포넌트)로 읽히므로 Heading으로 받습니다.
  as: Heading = 'h2',
  lines,
  prefix,
  id,
  tone = 'ink',
  align = 'start',
  lang = 'en',
  className,
}: DisplayHeadingProps) {
  return (
    <Heading
      id={id}
      lang={lang}
      className={cx(
        styles.heading,
        styles[tone],
        align === 'center' && styles.center,
        className,
      )}
    >
      {prefix ? (
        <>
          {/* visually-hidden: 화면에는 안 보이지만 화면 낭독기는 읽는 전역 클래스(base.css) */}
          <span className="visually-hidden">{prefix}</span>{' '}
        </>
      ) : null}
      {lines.map((line, index) => (
        // Fragment: 감싸는 요소 없이 여러 자식을 묶습니다. 목록이라 key가 필요해 <></> 대신 씁니다.
        <Fragment key={line}>
          {/* 줄 사이 공백이 있어야 화면 낭독기가 단어를 붙여 읽지 않습니다. */}
          {index > 0 ? ' ' : null}
          {/* 홀수 번째 줄(index % 2 === 1)만 들여 씁니다. */}
          <span className={cx(styles.line, index % 2 === 1 && styles.indent)}>
            {line}
          </span>
        </Fragment>
      ))}
    </Heading>
  )
}
