// '핵심 기능(Details)' 구간: 입자 수천 개가 단계마다 시계 실루엣·숫자 글자로 모이고, 마우스·손가락을 피해 흩어졌다가 돌아옵니다. 로직은 ParticleScene에, 여기서는 연결과 단계 감지를 맡습니다.

import { useEffect, useRef, useState } from 'react'
import { useMotion } from '@/shared/lib/motion'
import { useFontsReady } from '@/shared/lib/fonts'
import { mountCanvasStage } from '../../lib/canvas-stage'
import { ParticleScene } from '../../lib/particle-scene'
import { sequenceFrames } from '../../lib/sequence-frames'
import { DETAIL_STEPS } from '../../model/content'
import { SectionHead } from '../SectionHead'
import styles from './Details.module.css'

// 입자 글자에 쓰는 글꼴이 준비됐는지 기다릴 목록
const FONTS = ['700 64px "Electrolize"'] as const

/** 단계마다 수천 개의 입자가 시계 실루엣·숫자로 모이고, 마우스를 피해 흩어졌다가 돌아옵니다. */
export function Details() {
  // 지금 보이는 단계(0부터). 단계 글이 화면 가운데를 지나갈 때 바뀝니다.
  const [active, setActive] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stepsRef = useRef<HTMLOListElement>(null)
  const sceneRef = useRef<ParticleScene | null>(null)
  const { reduced } = useMotion()
  const fontsReady = useFontsReady(FONTS)

  // 무대·캔버스를 한 번만 만들고, 크기 맞춤·그리기·마우스 입력을 연결합니다. 정리 함수가 모두 해제합니다.
  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!stage || !canvas || !context) return
    const scene = new ParticleScene(DETAIL_STEPS)
    sceneRef.current = scene

    // 크기·DPR을 맞추고, 무대가 보이는 동안만 그립니다.
    const stopStage = mountCanvasStage(canvas, context, {
      visibilityTarget: stage,
      onResize: (next) => scene.resize(next.width, next.height),
      onFrame: (dt) => scene.frame(context, dt),
    })
    // 시계 실루엣은 시퀀스의 첫 프레임에서 뽑습니다. 아직 못 받았으면 도착했을 때 알려 받아 다시 만듭니다.
    scene.setSilhouette(sequenceFrames.frames[0] ?? null)
    const stopFrames = sequenceFrames.subscribe((index) => {
      if (index === 0) scene.setSilhouette(sequenceFrames.frames[0] ?? null)
    })

    // 마우스 좌표를 캔버스 안쪽 좌표로 바꿔 입자 장면에 알립니다.
    const toLocal = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      scene.pointer.x = event.clientX - rect.left
      scene.pointer.y = event.clientY - rect.top
    }
    const onMove = (event: PointerEvent) => {
      toLocal(event)
      scene.pointer.active = true
    }
    const onLeave = () => {
      scene.pointer.active = false
    }
    // 손가락은 떼면 사라지므로 마우스와 달리 바로 놓아 줍니다.
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === 'touch') onLeave()
    }
    // AbortController의 signal 하나로 리스너 다섯 개를 한꺼번에 뗍니다.
    const listeners = new AbortController()
    const { signal } = listeners
    canvas.addEventListener('pointermove', onMove, { passive: true, signal })
    canvas.addEventListener('pointerdown', onMove, { passive: true, signal })
    canvas.addEventListener('pointerleave', onLeave, { signal })
    canvas.addEventListener('pointercancel', onLeave, { signal })
    canvas.addEventListener('pointerup', onUp, { signal })

    return () => {
      stopStage()
      stopFrames()
      listeners.abort()
      sceneRef.current = null
    }
  }, [])

  // 글꼴이 준비되면 글자 모양을 다시 만듭니다.
  useEffect(() => {
    if (fontsReady) sceneRef.current?.refreshShapes()
  }, [fontsReady])

  // 단계가 바뀌면 입자 모양을 바꿉니다. 동작 줄이기에서는 날아가는 연출 없이 바로 자리 잡습니다.
  useEffect(() => {
    sceneRef.current?.show(active, { animate: !reduced })
  }, [active, reduced])

  // 화면 가운데를 지나는 단계를 지금 단계로 삼습니다.
  useEffect(() => {
    const items = Array.from(
      stepsRef.current?.querySelectorAll<HTMLElement>('[data-step]') ?? [],
    )
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            setActive(Number(entry.target.dataset.step))
          }
        }
      },
      // rootMargin -45%: 화면 위·아래 45%를 빼 가운데 10% 띠에 걸린 단계만 감지합니다.
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const item of items) observer.observe(item)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      id="details"
      className={styles.details}
      data-theme="dark"
      aria-labelledby="details-title"
    >
      {/* 구간 제목과 소개 */}
      <div className={styles.intro}>
        <SectionHead
          id="details-title"
          eyebrow="02 · Details"
          title="숫자로 보는 A-01"
          lead="입자 수천 개가 단계마다 다른 모양으로 모입니다. 마우스나 손가락을 올리면 흩어졌다가 제자리로 돌아옵니다."
        />
      </div>
      <div className={styles.layout}>
        {/* 입자 캔버스: role="img"에 지금 단계의 글자를 이름으로 줍니다. 입자 자체는 읽을 정보가 없는 시각 효과입니다. */}
        <div
          ref={stageRef}
          className={styles.stage}
          role="img"
          aria-label={`입자로 그린 ${DETAIL_STEPS[active]?.glyphs ?? 'A-01 시계 실루엣'}`}
        >
          <canvas ref={canvasRef} className={styles.canvas} />
        </div>
        {/* 단계 설명 목록: aria-current="step"으로 지금 단계를 알립니다. */}
        <ol ref={stepsRef} className={styles.steps}>
          {DETAIL_STEPS.map((step, index) => (
            <li
              key={step.id}
              className={styles.step}
              data-step={index}
              aria-current={index === active ? 'step' : undefined}
            >
              <p className={styles.kicker} lang="en">
                <span className={styles.index}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                {step.kicker}
              </p>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.body}>{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
