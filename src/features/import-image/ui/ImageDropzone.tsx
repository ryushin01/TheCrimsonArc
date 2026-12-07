// 이미지를 끌어다 놓거나 버튼으로 고르는 영역입니다. 끌어다 놓기는 마우스 보조 수단이고, 키보드·보조기기는 '파일 고르기' 버튼으로 같은 일을 합니다(WCAG 2.2: 끌기 동작의 대안).

import { type DragEvent, type ReactNode, useId, useRef, useState } from 'react'
import { cx } from '@/shared/lib/classnames'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { ACCEPTED_LABEL, ACCEPT_ATTRIBUTE } from '../lib/read-image'
import styles from './ImageDropzone.module.css'

// 부모가 파일 처리와 안내 문구를 정합니다. 이 컴포넌트는 화면과 입력만 맡습니다.
export interface ImageDropzoneProps {
  onFile: (file: File) => void
  busy?: boolean
  /** 읽기 실패 안내 (원인과 고치는 방법) */
  error?: string | null
  tone?: 'light' | 'dark'
  title?: string
  hint?: string
  buttonLabel?: string
  /** 파일 고르기 옆에 둘 버튼 */
  children?: ReactNode
  className?: string
}

/** 이미지 파일을 끌어다 놓거나 버튼으로 고르는 영역 */
export function ImageDropzone({
  onFile,
  busy = false,
  error = null,
  tone = 'light',
  title = '이미지를 여기에 끌어다 놓으세요',
  hint = `${ACCEPTED_LABEL}, 15 MB 이하`,
  buttonLabel = '파일 고르기',
  children,
  className,
}: ImageDropzoneProps) {
  // 숨긴 <input type=file>을 버튼이 대신 눌러 줍니다. 겉모습을 마음대로 꾸미려는 흔한 방법입니다.
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  // useId: 서버·클라이언트에서 같은 고유 id를 만들어 설명 연결(aria-describedby)에 씁니다.
  const hintId = useId()

  // 첫 파일만 받고, 처리 중이면 무시합니다.
  const take = (files: FileList | null | undefined) => {
    const file = files?.[0]
    if (file && !busy) onFile(file)
  }

  // 파일을 끌 때만 놓을 수 있게 막지 않습니다(preventDefault가 있어야 drop이 일어남).
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDragging(true)
  }

  // 자식 요소로 옮겨 가며 생기는 leave는 무시하고 영역 밖으로 나갈 때만 강조를 끕니다.
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
      setDragging(false)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    take(event.dataTransfer.files)
  }

  return (
    // 끌어다 놓기는 마우스 전용 보조 수단이고, 키보드로는 '파일 고르기' 버튼을 씁니다.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className={cx(styles.zone, styles[tone], className)}
      data-dragging={dragging}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <Icon name="upload" size={28} className={styles.icon} />
      <p className={styles.title}>{title}</p>
      <p id={hintId} className={styles.hint}>
        {hint}
      </p>
      <div className={styles.actions}>
        <Button
          variant={tone === 'dark' ? 'light' : 'solid'}
          size="sm"
          icon="image"
          iconPosition="start"
          disabled={busy}
          aria-describedby={hintId}
          onClick={() => input.current?.click()}
        >
          {busy ? '여는 중…' : buttonLabel}
        </Button>
        {children}
      </div>
      {/* 보이지 않는 파일 입력: hidden으로 숨기고 위 버튼이 대신 엽니다. */}
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        hidden
        onChange={(event) => {
          take(event.target.files)
          // 같은 파일을 다시 골라도 change가 일어나도록 비웁니다.
          event.target.value = ''
        }}
      />
      {/* role="alert": 오류 문구가 생기면 스크린 리더가 바로 읽습니다. 빈 문단을 항상 두어 처음부터 알림 영역으로 등록해 둡니다. */}
      <p role="alert" className={styles.error}>
        {error ?? ''}
      </p>
    </div>
  )
}
