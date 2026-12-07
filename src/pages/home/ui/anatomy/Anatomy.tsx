// '분해(Anatomy)' 구간: 스크롤하는 만큼 시계가 한 바퀴 돌고 부품이 펼쳐지는 이미지 시퀀스(192장)를 캔버스에 그립니다. 구간이 화면에 sticky로 고정된 채 스크롤 진행도가 프레임 번호가 됩니다.

import { useEffect, useRef } from 'react'
import { SEQUENCE_FRAMES } from '@/entities/watch'
import { clamp } from '@/shared/lib/math'
import { motionStore } from '@/shared/lib/motion'
import { mountCanvasStage } from '../../lib/canvas-stage'
import { sequenceFrames, sequenceDrawSize } from '../../lib/sequence-frames'
import { SequencePlayer } from '../../lib/sequence-player'
import { ANATOMY_CAPTIONS } from '../../model/content'
import { tuning } from '../../model/tuning'
import { SectionHead } from '../SectionHead'
import styles from './Anatomy.module.css'

// 총 프레임 수를 세 자리 문자열로 만들어 둡니다('192').
const TOTAL = String(SEQUENCE_FRAMES).padStart(3, '0')

/** 스크롤 진행도에 맞춰 시계가 한 바퀴 돈 뒤 부품이 펼쳐지는 이미지 시퀀스 */
export function Anatomy() {
  // 캔버스·카운터·진행 막대·설명 목록은 매 프레임 직접 바꾸므로 ref로 잡습니다(React 상태로 두면 매 프레임 다시 그려 느림).
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const counterRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const captionsRef = useRef<HTMLOListElement>(null)

  // 이펙트 하나에서 플레이어·무대·스크롤 리스너를 만들고 한꺼번에 정리합니다.
  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!section || !canvas || !context) return

    // 시퀀스 플레이어: 받아 둔 프레임 목록으로 그립니다. 새 프레임이 들어오면 다시 그리게 합니다.
    const player = new SequencePlayer(sequenceFrames.frames)
    let size = { width: 1, height: 1, dpr: 1 }
    const stopFrames = sequenceFrames.subscribe(() => player.invalidate())

    // 설명 글 요소들(data-from~data-to 진행도 구간에서 켜집니다).
    const captions = Array.from(
      captionsRef.current?.querySelectorAll<HTMLElement>('[data-from]') ?? [],
    )
    let lastFrame = -1
    // 지금 화면에 보이는 위치를 0~1 진행도로 바꿉니다.
    const shownProgress = () =>
      player.position / Math.max(1, player.frameCount - 1)
    // 매 프레임: ① 구간의 스크롤 진행도를 계산 ② 플레이어를 목표로 부드럽게 이동 ③ 캔버스에 그리기 ④ 설명 글·프레임 카운터·진행 막대 갱신
    const frame = (dt: number) => {
      const rect = section.getBoundingClientRect()
      // 구간 높이에서 화면 높이를 뺀 만큼이 '고정되어 스크롤되는 거리'입니다.
      const range = rect.height - window.innerHeight
      const progress = range > 0 ? clamp(-rect.top / range) : 0
      player.setProgress(progress)
      player.update(dt, tuning.sequence.lerp, motionStore.get().reduced)
      player.draw(context, size.width, size.height, {
        crossfade: tuning.sequence.crossfade,
        size: sequenceDrawSize(size.width, size.height, shownProgress()),
      })
      const shown = shownProgress()
      // 지금 진행도가 설명의 구간 안이면 data-active로 켭니다(CSS가 나타내고 숨깁니다). 값이 달라질 때만 DOM을 건드립니다.
      for (const caption of captions) {
        const active =
          shown >= Number(caption.dataset.from) &&
          shown < Number(caption.dataset.to)
        if (caption.dataset.active !== String(active)) {
          caption.dataset.active = String(active)
        }
      }
      // 프레임 카운터 글자는 번호가 바뀔 때만 갱신합니다.
      const frame = Math.round(player.position) + 1
      if (frame !== lastFrame && counterRef.current) {
        lastFrame = frame
        counterRef.current.textContent = String(frame).padStart(3, '0')
      }
      // CSS 변수 --progress로 진행 막대 길이를 정합니다(React 상태 없이 직접 설정).
      barRef.current?.style.setProperty('--progress', shown.toFixed(4))
    }
    // 크기·DPR을 맞추고, 구간이 보이는 동안만 그립니다.
    const stopStage = mountCanvasStage(canvas, context, {
      visibilityTarget: section,
      onResize: (next) => {
        size = next
        player.invalidate()
      },
      onFrame: frame,
    })

    // 나머지 프레임은 사용자가 스크롤을 시작하면 받습니다. (가만히 첫 화면만 보는 방문자는 핵심 프레임만 받음)
    const scrollListener = new AbortController()
    const loadRest = () => {
      if (window.scrollY <= 0) return
      sequenceFrames.loadRest()
      scrollListener.abort()
    }
    window.addEventListener('scroll', loadRest, {
      passive: true,
      signal: scrollListener.signal,
    })
    loadRest()

    return () => {
      stopStage()
      scrollListener.abort()
      stopFrames()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="anatomy"
      className={styles.anatomy}
      data-theme="dark"
      aria-labelledby="anatomy-title"
    >
      {/* 화면에 고정(sticky)되는 무대: 스크롤하는 동안 이 안의 캔버스와 글이 제자리에 있습니다. */}
      <div className={styles.sticky}>
        {/* 캔버스는 시각용이라 role="img"와 이름으로 장면을 글로 설명합니다. */}
        <div
          className={styles.visual}
          role="img"
          aria-label="A-01이 스크롤에 따라 한 바퀴 돌아 케이스백을 보여 준 뒤, 크리스털·베젤·문자판·케이스·무브먼트·케이스백 순으로 앞뒤로 펼쳐지는 장면"
        >
          <canvas ref={canvasRef} className={styles.canvas} />
        </div>
        {/* 구간 제목과 소개 */}
        <div className={styles.head}>
          <SectionHead
            id="anatomy-title"
            eyebrow="01 · Anatomy"
            title="한 바퀴 돌고, 펼쳐 보기"
            lead={`스크롤하는 만큼 ${SEQUENCE_FRAMES}장의 이미지 시퀀스가 넘어갑니다.`}
          />
        </div>
        {/* 부품 설명 목록: 글은 처음부터 문서에 있어 스크린 리더가 읽고, 켜고 끄는 것은 CSS 효과입니다. */}
        <ol ref={captionsRef} className={styles.captions}>
          {ANATOMY_CAPTIONS.map((caption) => (
            <li
              key={caption.id}
              className={styles.caption}
              data-from={caption.from}
              data-to={caption.to}
              data-side={caption.side}
              data-active="false"
            >
              <p className={styles.kicker} lang="en">
                {caption.kicker}
              </p>
              <h3 className={styles.captionTitle}>{caption.title}</h3>
              <p className={styles.body}>{caption.body}</p>
            </li>
          ))}
        </ol>
        {/* 프레임 번호 표시는 장식(aria-hidden)입니다. */}
        <p className={styles.meter} aria-hidden="true">
          <span lang="en">Frame</span> <span ref={counterRef}>001</span>
          <span className={styles.total}>/ {TOTAL}</span>
          <span ref={barRef} className={styles.bar} />
        </p>
      </div>
    </section>
  )
}
