// 사이트 공용 대화상자입니다. 직접 만든 div 모달 대신 HTML의 <dialog>와 showModal()을 씁니다.
// showModal()로 열면 브라우저가 알아서 ① 뒤 페이지를 누를 수 없게(inert) 하고 ② Tab 초점을 대화상자 안에 가두고 ③ Esc로 닫아 줍니다.
// 그래서 이 컴포넌트는 '열고 닫기'와 '닫힌 뒤 연 버튼으로 초점 돌려주기'만 맡습니다(WCAG 2.4.3 초점 순서).

import { type ReactNode, useEffect, useEffectEvent, useId, useRef } from 'react'
import { cx } from '@/shared/lib/classnames'
import { Icon } from '../icon'
import styles from './Dialog.module.css'

// 대화상자 속성. open을 부모가 정하는 '제어 컴포넌트'입니다.
export interface DialogProps {
  open: boolean
  // 닫힐 때(닫기 버튼, Esc, 바깥에서 open=false) 부릅니다.
  onClose: () => void
  title: string
  // 제목 아래 설명(aria-describedby로 연결되어 화면 낭독기가 제목과 함께 읽음)
  description?: ReactNode
  children: ReactNode
  /** 확인·취소만 받는 차단형이면 alertdialog(화면 낭독기가 더 강하게 알림) */
  role?: 'dialog' | 'alertdialog'
  tone?: 'light' | 'dark'
  size?: 'md' | 'wide'
}

/**
 * 네이티브 <dialog>와 showModal()로 여는 대화상자.
 * 초점 가두기, Esc 닫기, 배경 비활성화는 브라우저가 맡고, 닫으면 연 버튼으로 초점을 돌려줍니다.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  role = 'dialog',
  tone = 'light',
  size = 'md',
}: DialogProps) {
  // useRef: 렌더 사이에 값을 기억하되 바뀌어도 다시 그리지 않는 상자. 여기서는 <dialog> 요소를 가리킵니다.
  const ref = useRef<HTMLDialogElement>(null)
  // 대화상자를 연 요소(닫힌 뒤 초점을 돌려줄 곳)
  const opener = useRef<HTMLElement | null>(null)
  // Safari는 마우스로 누른 버튼에 초점을 주지 않아 activeElement가 body로 남습니다.
  // 그래서 마지막으로 누른 대화형 요소를 따로 기억해 두었다가, 그때는 그 요소로 초점을 돌려줍니다.
  const lastTrigger = useRef<HTMLElement | null>(null)
  // useId: 서버·클라이언트에서 같은, 페이지 안에서 겹치지 않는 id를 만듭니다. aria-labelledby 연결에 씁니다.
  const titleId = useId()
  const descriptionId = useId()
  // useEffectEvent: 닫힘 이벤트에서 '그때의 최신 onClose'를 부르는 함수. 의존성에 넣지 않아도 되어 리스너를 매 렌더 다시 붙이지 않습니다.
  const notifyClose = useEffectEvent(() => onClose())

  // 문서 전체 클릭을 캡처 단계(capture: true, 자식보다 먼저)에서 들어 '마지막으로 누른 대화형 요소'를 기억합니다.
  useEffect(() => {
    const controller = new AbortController()
    const remember = (event: MouseEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest(
              'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            )
          : null
      // 대화상자 안의 클릭은 '연 요소'가 아니므로 기억하지 않습니다.
      if (target instanceof HTMLElement && !ref.current?.contains(target)) {
        lastTrigger.current = target
      }
    }
    document.addEventListener('click', remember, {
      capture: true,
      signal: controller.signal,
    })
    // 정리: abort()로 리스너를 뗍니다.
    return () => controller.abort()
  }, [])

  // open prop이 바뀌면 실제 <dialog>를 열거나 닫습니다(React 상태 → DOM 맞추기).
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      // 지금 초점이 있는 요소를 '연 요소'로 기억합니다. body에 있으면(Safari 마우스) 마지막으로 누른 요소를 씁니다.
      const active = document.activeElement
      opener.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : lastTrigger.current
      dialog.showModal()
      // data-autofocus가 붙은 첫 입력 칸으로 초점을 옮깁니다(없으면 브라우저 기본: 첫 컨트롤).
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // 대화상자가 어떤 방법으로든 닫히면(close 이벤트) 부모에게 알리고 연 요소로 초점을 돌려줍니다.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const controller = new AbortController()
    const handleClose = () => {
      notifyClose()
      const target = opener.current
      opener.current = null
      // isConnected: 그 요소가 아직 문서에 붙어 있는지. 사라진 요소에는 초점을 줄 수 없습니다.
      if (target?.isConnected) target.focus()
    }
    dialog.addEventListener('close', handleClose, { signal: controller.signal })
    return () => controller.abort()
  }, [])

  return (
    <dialog
      ref={ref}
      // alertdialog일 때만 role을 붙입니다(<dialog>는 기본이 dialog 역할).
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      // aria-modal: 보조기기에 '이 창 밖은 지금 쓸 수 없다'고 알립니다.
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      // tone·size에 따라 클래스를 더합니다. `size === 'wide' && styles.wide`는 거짓이면 false라 cx가 걸러 냅니다.
      className={cx(
        styles.dialog,
        styles[tone],
        size === 'wide' && styles.wide,
      )}
    >
      <div className={styles.panel}>
        <div className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            ) : null}
          </div>
          {/* 닫기 버튼: 아이콘뿐이라 aria-label로 이름을 붙입니다. 누르면 <dialog>.close()가 close 이벤트를 보내 위 정리가 이어집니다. */}
          <button
            type="button"
            className={styles.close}
            aria-label="닫기"
            onClick={() => ref.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </dialog>
  )
}
