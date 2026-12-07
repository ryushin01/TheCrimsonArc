// 스튜디오 전역 부수 효과 훅 세 개: 재생, 되돌리기 단축키, 떠날 때 확인

import { useEffect, useRef } from 'react'
import { useFrameLoop } from '@/shared/lib/frame-loop'
import type { StudioStore } from '../model/studio-store'
import { useStudio } from '../model/use-studio'

// 재생 중이면 FPS에 맞춰 프레임을 넘깁니다.
/** 재생 중이면 FPS에 맞춰 프레임을 넘깁니다. */
export function usePlayback(store: StudioStore): void {
  const playing = useStudio((state) => state.playing)
  // 누적 시간: 프레임 간격을 넘을 때마다 한 프레임씩 넘기고 나머지를 이월합니다(프레임이 몰려도 속도가 일정).
  const clock = useRef(0)
  useFrameLoop((dt) => {
    const step = 1 / store.get().artwork.fps
    clock.current += dt
    // 화면이 한참 멈췄다 돌아와도 밀린 프레임 수만큼 정확히 넘깁니다.
    while (clock.current >= step) {
      clock.current -= step
      store.stepFrame(1)
    }
  }, playing)
}

// 글자를 입력하는 칸인지: 입력 중에는 되돌리기 단축키를 가로채지 않습니다.
function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLInputElement &&
        ['text', 'number', 'search', 'email', 'url'].includes(target.type)))
  )
}

// Ctrl(⌘)+Z 되돌리기, Ctrl(⌘)+Shift+Z·Ctrl+Y 다시 하기. 글자 입력 칸에서는 브라우저 기본 동작을 둡니다.
/** Ctrl(⌘)+Z 되돌리기, Ctrl(⌘)+Shift+Z·Ctrl+Y 다시 하기. 글자 입력 칸에서는 브라우저 기본 동작을 둡니다. */
export function useHistoryShortcuts(store: StudioStore): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      if (isTextField(event.target)) return
      // 대화상자가 열려 있으면 단축키를 쓰지 않습니다.
      if (document.querySelector('dialog[open]')) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) store.redo()
        else store.undo()
      } else if (key === 'y') {
        event.preventDefault()
        store.redo()
      }
    }
    const listeners = new AbortController()
    document.addEventListener('keydown', onKeyDown, {
      signal: listeners.signal,
    })
    return () => listeners.abort()
  }, [store])
}

// 바꾼 것이 있으면 페이지를 떠나기 전에 브라우저가 확인하게 합니다.
/** 바꾼 것이 있으면 페이지를 떠나기 전에 브라우저가 확인하게 합니다. */
export function useLeaveGuard(): void {
  const dirty = useStudio((state) => state.dirty)
  useEffect(() => {
    if (!dirty) return
    // beforeunload에서 preventDefault를 부르면 브라우저가 '나갈까요?' 확인을 띄웁니다(문구는 브라우저가 정함).
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    const listeners = new AbortController()
    window.addEventListener('beforeunload', onBeforeUnload, {
      signal: listeners.signal,
    })
    return () => listeners.abort()
  }, [dirty])
}
