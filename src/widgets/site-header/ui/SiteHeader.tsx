// 사이트 머리글: 본문 바로가기, 로고, 주 메뉴, 움직임 정지 버튼, 강조 링크, 좁은 화면 메뉴 버튼과 펼침 메뉴. 접근성 규칙(WCAG 2.2)을 따릅니다.

import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { type NavItem, ROUTES } from '@/shared/config'
import { useMotion } from '@/shared/lib/motion'
import { ButtonLink } from '@/shared/ui/button'
import { Icon, type IconName } from '@/shared/ui/icon'
import { Logo } from '@/shared/ui/logo'
import { useHeaderTone, useScrolled } from '../lib/use-header-tone'
import styles from './SiteHeader.module.css'

// 페이지가 정하는 값들. nav·cta는 데이터로 받아 머리글이 페이지를 몰라도 됩니다.
export interface SiteHeaderProps {
  /** 지금 페이지 (첫 화면 로고 링크의 aria-current에 씁니다) */
  page: 'home' | 'editor' | 'studio' | 'other'
  /** 주 메뉴 항목 */
  nav: readonly NavItem[]
  /** 오른쪽 강조 링크. current면 지금 페이지로 표시합니다. */
  cta?: NavItem & { current?: boolean; icon?: IconName }
  /** 강조 링크 앞에 넣을 페이지 전용 버튼 (디버그 패널 열기 등) */
  actions?: ReactNode
  /** 본문 바로가기가 가리킬 아이디 */
  mainId?: string
  /** 자동으로 움직이는 연출이 있는 페이지에서만 정지 버튼을 보여 줍니다. */
  showMotionToggle?: boolean
  /** 처음부터 어두운 바탕 위에 놓이는지 */
  dark?: boolean
}

export function SiteHeader({
  page,
  nav,
  cta,
  actions,
  mainId = 'main',
  showMotionToggle = false,
  dark = false,
}: SiteHeaderProps) {
  // 메뉴가 열렸는지. 나머지 useId는 레이블·패널 연결(aria-labelledby·aria-controls)에 쓰는 고유 id입니다.
  const [menuOpen, setMenuOpen] = useState(false)
  const navTitleId = useId()
  const panelId = useId()
  const panelTitleId = useId()
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const observedTone = useHeaderTone()
  const scrolled = useScrolled()
  const { paused, setPaused } = useMotion()
  // 처음부터 어두운 바탕이면 감지 결과보다 우선합니다.
  const tone = dark ? 'dark' : observedTone

  // Esc로 닫을 때 초점이 메뉴 안에 있었으면 메뉴 버튼으로 돌려줍니다. (닫힌 메뉴에 초점이 남아 사라지지 않게)
  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const focusInside = panelRef.current?.contains(document.activeElement)
      setMenuOpen(false)
      if (focusInside) menuButtonRef.current?.focus()
    }
    const listeners = new AbortController()
    document.addEventListener('keydown', onKeyDown, {
      signal: listeners.signal,
    })
    return () => listeners.abort()
  }, [menuOpen])

  // 메뉴 링크 목록 렌더러: 넓은 화면 메뉴와 좁은 화면 펼침 메뉴가 같은 목록을 씁니다. onNavigate는 펼침 메뉴를 닫는 데 씁니다.
  const links = (onNavigate?: () => void) => (
    <ul className={styles.list}>
      {nav.map((item) => (
        <li key={item.href} className={styles.item}>
          <a className={styles.link} href={item.href} onClick={onNavigate}>
            {/* 영어 이름은 lang="en"으로 알리고, 한글 설명은 화면에서 숨기되 스크린 리더는 읽게 합니다(visually-hidden). */}
            <span lang="en">{item.label}</span>
            {item.title ? (
              <>
                {' '}
                <span className="visually-hidden">({item.title})</span>
              </>
            ) : null}
          </a>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      {/* 본문 바로가기: Tab을 처음 누르면 나타나 반복되는 메뉴를 건너뜁니다(WCAG 2.4.1). */}
      <a className="skip-link" href={`#${mainId}`}>
        본문 바로가기
      </a>
      {/* data-tone·data-scrolled 속성으로 CSS가 색과 배경을 바꿉니다(클래스 조합 폭발을 피함). */}
      <header
        className={styles.header}
        data-tone={tone}
        data-scrolled={scrolled || dark}
      >
        {/* 로고 링크: 첫 화면이면 aria-current="page"로 지금 위치를 알립니다. */}
        <a
          href={ROUTES.home}
          className={styles.home}
          aria-current={page === 'home' ? 'page' : undefined}
        >
          <Logo />
        </a>

        {/* 넓은 화면의 주 메뉴. 좁은 화면에서는 숨기고 메뉴 버튼 뒤의 펼침 메뉴(panel)를 씁니다. */}
        <nav className={styles.nav} aria-labelledby={navTitleId}>
          <h2 id={navTitleId} className="visually-hidden">
            주 메뉴
          </h2>
          {links()}
        </nav>

        {/* 오른쪽 묶음: 움직임 정지 · 페이지 전용 버튼 · 강조 링크 · 메뉴 버튼 */}
        <div className={styles.actions}>
          {showMotionToggle ? (
            <button
              type="button"
              className={styles.motion}
              onClick={() => setPaused(!paused)}
            >
              <Icon name={paused ? 'play' : 'pause'} size={16} />
              <span className={styles.motionText}>
                {paused ? '움직임 재생' : '움직임 멈춤'}
              </span>
            </button>
          ) : null}
          {actions}
          {cta ? (
            <ButtonLink
              href={cta.href}
              size="sm"
              variant="solid"
              icon={cta.icon ?? 'arrow-up-right'}
              className={styles.studioLink}
              aria-current={cta.current ? 'page' : undefined}
            >
              <span className={styles.studioLabel} lang="en">
                {cta.label}
              </span>
              {cta.title ? (
                <>
                  {' '}
                  <span className="visually-hidden">({cta.title})</span>
                </>
              ) : null}
            </ButtonLink>
          ) : null}
          {/* 메뉴 버튼: aria-expanded로 열림 상태를, aria-controls로 조절하는 패널을 알립니다. */}
          <button
            ref={menuButtonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={menuOpen}
            aria-controls={panelId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={18} />
            메뉴
          </button>
        </div>

        {/* 좁은 화면의 펼침 메뉴는 문서 순서상 메뉴 버튼 바로 뒤에 둡니다. 버튼에서 Tab을 누르면 메뉴 링크로 이어집니다. */}
        <nav
          id={panelId}
          ref={panelRef}
          className={styles.panel}
          aria-labelledby={panelTitleId}
          hidden={!menuOpen}
        >
          <h2 id={panelTitleId} className="visually-hidden">
            주 메뉴
          </h2>
          {links(() => setMenuOpen(false))}
        </nav>
      </header>
    </>
  )
}
