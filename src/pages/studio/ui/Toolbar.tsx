// 스튜디오 맨 위 도구 모음: 제목·작품 정보, 새로 만들기·열기·가져오기·되돌리기·다시 하기·내보내기 버튼

import { useRef } from 'react'
import { ACCEPT_ATTRIBUTE } from '@/features/import-image'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { useStudio, useStudioStore } from '../model/use-studio'
import panel from './Panel.module.css'
import styles from './Toolbar.module.css'

// 동작은 부모(StudioPage)가 정하고 이 컴포넌트는 버튼만 그립니다.
export interface ToolbarProps {
  busy: boolean
  /** 열기·가져오기 실패 안내 (원인과 방법) */
  error: string | null
  onNew: () => void
  onOpenFile: (file: File) => void
  onPlaceFile: (file: File) => void
  onExport: () => void
}

export function Toolbar({
  busy,
  error,
  onNew,
  onOpenFile,
  onPlaceFile,
  onExport,
}: ToolbarProps) {
  const store = useStudioStore()
  const artwork = useStudio((state) => state.artwork)
  const canUndo = useStudio((state) => state.past.length > 0)
  const canRedo = useStudio((state) => state.future.length > 0)
  // 숨긴 <input type=file> 둘: 하나는 작품 열기용, 하나는 레이어 가져오기용입니다.
  const openInput = useRef<HTMLInputElement>(null)
  const placeInput = useRef<HTMLInputElement>(null)

  // 고른 파일을 꺼내 처리하고, 같은 파일을 다시 골라도 change가 일어나도록 입력을 비웁니다.
  const take = (input: HTMLInputElement, handler: (file: File) => void) => {
    const file = input.files?.[0]
    input.value = ''
    if (file) handler(file)
  }

  // 작업 이력이 있을 때만 되돌리기·다시 하기 버튼을 켭니다(disabled).
  return (
    <div className={styles.toolbar}>
      <div className={styles.heading}>
        <h1 className={styles.title} lang="en">
          Studio
        </h1>
        <p className={styles.meta}>
          {artwork.width}×{artwork.height} · {artwork.fps}fps · 레이어{' '}
          {artwork.layers.length} · 프레임 {artwork.frames.length}
        </p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={panel.action} onClick={onNew}>
          <Icon name="file-new" size={16} />
          새로 만들기
        </button>
        <button
          type="button"
          className={panel.action}
          disabled={busy}
          onClick={() => openInput.current?.click()}
        >
          <Icon name="upload" size={16} />
          열기
        </button>
        <button
          type="button"
          className={panel.action}
          disabled={busy}
          onClick={() => placeInput.current?.click()}
        >
          <Icon name="image" size={16} />
          레이어로 가져오기
        </button>
        <button
          type="button"
          className={panel.action}
          disabled={!canUndo}
          onClick={() => store.undo()}
        >
          <Icon name="undo" size={16} />
          되돌리기
        </button>
        <button
          type="button"
          className={panel.action}
          disabled={!canRedo}
          onClick={() => store.redo()}
        >
          <Icon name="redo" size={16} />
          다시 하기
        </button>
        <Button
          size="sm"
          variant="crimson"
          icon="download"
          iconPosition="start"
          onClick={onExport}
        >
          내보내기
        </Button>
      </div>
      <input
        ref={openInput}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        hidden
        onChange={(event) => take(event.target, onOpenFile)}
      />
      <input
        ref={placeInput}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        hidden
        onChange={(event) => take(event.target, onPlaceFile)}
      />
      <p role="alert" className={styles.error}>
        {error ?? ''}
      </p>
    </div>
  )
}
