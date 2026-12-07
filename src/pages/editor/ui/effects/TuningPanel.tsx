// ?debug 튜닝 패널: lil-gui(작은 디버그용 조절판)로 3D 무대의 색·재질·움직임·분위기 값을 실시간으로 바꿉니다. 패널 코드는 처음 열 때만 내려받습니다(동적 import).

import type GUI from 'lil-gui'
import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '@/shared/ui/icon'
import { type TuningParams, tuningStore } from '../../model/tuning'
import styles from './TuningPanel.module.css'

// 주소에 ?gui가 있으면 열린 채로 시작합니다. 주소를 읽다 오류가 나면 닫힌 채로 둡니다.
function initiallyOpen(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('gui')
  } catch {
    return false
  }
}

/**
 * 3D 무대 값을 바꿔 보는 lil-gui 패널. 처음 열 때만 lil-gui를 불러옵니다.
 * 주소에 ?gui를 붙이면 열린 채로 시작합니다.
 */
export function TuningPanel() {
  // 열림 상태와 패널이 담길 요소, lil-gui 인스턴스
  const [open, setOpen] = useState(initiallyOpen)
  const host = useRef<HTMLDivElement>(null)
  const gui = useRef<GUI | null>(null)
  const panelId = useId()

  useEffect(() => {
    // 열렸는데 아직 만들지 않았을 때만 lil-gui를 내려받아 만듭니다. cancelled는 내려받는 도중 닫히면 만들지 않게 하는 표시입니다.
    if (!open || gui.current) return
    let cancelled = false
    void import('lil-gui').then(({ default: LilGUI }) => {
      const container = host.current
      if (cancelled || !container || gui.current) return
      // lil-gui가 바꿀 값을 담는 객체: 처음 값은 저장소의 현재 값입니다.
      const params: TuningParams = { ...tuningStore.get() }
      // 항목마다 값이 바뀔 때 저장소에 반영하는 함수를 만드는 도우미
      const set =
        <K extends keyof TuningParams>(key: K) =>
        (value: TuningParams[K]) =>
          tuningStore.set({ [key]: value } as Partial<TuningParams>)

      const panel = new LilGUI({
        container,
        title: 'Arc tuning · lil-gui',
        width: 300,
      })
      // 폴더 세 개(호·움직임·분위기)에 항목을 추가합니다. add(객체, 속성, 최소, 최대, 간격)이 슬라이더를 만듭니다.
      const arc = panel.addFolder('호 (Arc)')
      arc
        .addColor(params, 'arcColor')
        .name('앞 조각 색')
        .onChange(set('arcColor'))
      arc
        .addColor(params, 'arcDeepColor')
        .name('뒤 조각 색')
        .onChange(set('arcDeepColor'))
      arc
        .add(params, 'sliceCount', 2, 8, 1)
        .name('조각(레이어) 수')
        .onChange(set('sliceCount'))
      arc
        .add(params, 'metalness', 0, 1, 0.01)
        .name('금속성')
        .onChange(set('metalness'))
      arc
        .add(params, 'roughness', 0, 1, 0.01)
        .name('거칠기')
        .onChange(set('roughness'))
      arc
        .add(params, 'clearcoat', 0, 1, 0.01)
        .name('클리어코트')
        .onChange(set('clearcoat'))
      arc
        .add(params, 'scratch', 0, 1, 0.01)
        .name('흠집 세기')
        .onChange(set('scratch'))

      const motion = panel.addFolder('움직임 (Motion)')
      motion
        .add(params, 'spinSpeed', 0, 1.5, 0.01)
        .name('흔들림 속도')
        .onChange(set('spinSpeed'))
      motion
        .add(params, 'tilt', 0, 2, 0.01)
        .name('마우스 기울기')
        .onChange(set('tilt'))
      motion
        .add(params, 'pointerLerp', 1, 14, 0.1)
        .name('마우스 lerp 빠르기')
        .onChange(set('pointerLerp'))
      motion
        .add(params, 'extraGap', 0, 0.6, 0.01)
        .name('조각 간격 더하기')
        .onChange(set('extraGap'))

      const atmosphere = panel.addFolder('분위기 (Atmosphere)')
      atmosphere
        .add(params, 'sparkles')
        .name('반짝이')
        .onChange(set('sparkles'))
      atmosphere
        .add(params, 'sparkleCount', 0, 200, 1)
        .name('반짝이 수')
        .onChange(set('sparkleCount'))
      atmosphere.add(params, 'grid').name('바닥 격자').onChange(set('grid'))
      atmosphere
        .add(params, 'grain', 0, 0.4, 0.01)
        .name('그레인')
        .onChange(set('grain'))
      atmosphere
        .add(params, 'glow', 0, 1.5, 0.01)
        .name('빛 번짐')
        .onChange(set('glow'))

      // 기본값으로 되돌리기 버튼: 패널 표시와 저장소를 함께 초기화합니다.
      panel
        .add(
          {
            reset: () => {
              panel.reset()
              tuningStore.reset()
            },
          },
          'reset',
        )
        .name('기본값으로 되돌리기')
      gui.current = panel
    })
    return () => {
      cancelled = true
    }
  }, [open])

  // 컴포넌트가 사라질 때 lil-gui를 지웁니다.
  useEffect(
    () => () => {
      gui.current?.destroy()
      gui.current = null
    },
    [],
  )

  return (
    <div className={styles.tuning}>
      {/* 패널이 들어갈 영역: 닫혀 있으면 숨깁니다(hidden). 이름(aria-label)을 붙여 스크린 리더가 구역으로 알립니다. */}
      <section
        id={panelId}
        ref={host}
        className={styles.host}
        aria-label="3D 튜닝 패널"
        hidden={!open}
      />
      {/* 열기·닫기 버튼: aria-expanded로 상태를, aria-controls로 조절하는 패널을 알립니다. */}
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="sliders" size={16} />
        튜닝
      </button>
    </div>
  )
}
