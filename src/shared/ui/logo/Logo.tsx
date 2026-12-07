// 브랜드 로고입니다. 그림 파일 대신 SVG 코드로 그려, 글자색을 따라 바뀌고 어떤 크기에서도 선명합니다.

import { cx } from '@/shared/lib/classnames'
import styles from './Logo.module.css'

// 심볼 크기(px)와 덧붙일 클래스
export interface ArcMarkProps {
  size?: number
  className?: string
}

/**
 * 손목시계 선화(파비콘과 같은 그림). 판 없이 선만 그려 글자색(currentColor)을 따르고, 고회전 구간 같은 호만
 * `--mark-arc`(기본 #8B0000) 색입니다. 꾸밈용이라 보조기기에서 숨깁니다(aria-hidden, 옆 글자가 이름).
 */
export function ArcMark({ size = 32, className }: ArcMarkProps) {
  return (
    <svg
      // viewBox: SVG 안의 좌표계. 512×512 그림에서 가장자리 24를 잘라 낸 영역만 보여 줍니다.
      viewBox="24 24 464 464"
      width={size}
      height={size}
      className={cx(styles.svg, className)}
      aria-hidden="true"
      // focusable="false": 오래된 IE·Edge가 SVG에 Tab 초점을 주던 문제를 막는 관례
      focusable="false"
    >
      {/* 케이스·러그(위아래 고정 다리)·크라운: 선만 그리고(fill none) 글자색으로 */}
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* 위아래 러그와 스트랩 이음 */}
        <path d="M206 104L218 40H294L306 104M206 408L218 472H294L306 408" />
        {/* 케이스 원 */}
        <circle cx="256" cy="256" r="150" />
        {/* 3시 크라운 */}
        <path d="M406 236V276" />
      </g>
      {/* 문자판 안쪽의 크림슨 호(색은 CSS 변수로) */}
      <path
        className={styles.arc}
        d="M158.3 220.4A104 104 0 0 1 353.7 220.4"
        fill="none"
        strokeWidth="16"
        strokeLinecap="round"
      />
      {/* 바늘 하나와 가운데 축 */}
      <path
        d="M256 256L305 171.1"
        stroke="currentColor"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle cx="256" cy="256" r="16" fill="currentColor" />
    </svg>
  )
}

export interface LogoProps {
  className?: string
  markSize?: number
}

/** 심볼과 워드마크. 링크 안에 넣으면 'The Crimson Arc'가 링크 이름이 됩니다. */
export function Logo({ className, markSize = 32 }: LogoProps) {
  return (
    <span className={cx(styles.logo, className)}>
      <ArcMark size={markSize} className={styles.mark} />
      <span className={styles.word} lang="en">
        <span className={styles.the}>The</span> Crimson Arc
      </span>
    </span>
  )
}
