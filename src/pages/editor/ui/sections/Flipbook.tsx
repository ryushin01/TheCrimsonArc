// '프레임' 구간의 데모: 샘플 작품의 프레임을 스크롤로 넘기는 플립북(스크럽)입니다. '자동 재생'과 어니언 스킨(앞뒤 프레임 비춤)을 켤 수 있습니다.

import { useMemo, useRef, useState } from 'react'
import {
  FrameThumbnail,
  PixelCanvas,
  compositeFrame,
  getCel,
} from '@/entities/artwork'
import { useFrameLoop } from '@/shared/lib/frame-loop'
import { mapRange } from '@/shared/lib/math'
import { blendOver, tint } from '@/shared/lib/pixel'
import { useInView, useMediaQuery } from '@/shared/lib/viewport'
import { Button } from '@/shared/ui/button'
import { chapterProgress, useChapter } from '../../model/chapters'
import { getSampleArtwork } from '../../lib/sample'
import styles from './Flipbook.module.css'

// 두 자리 숫자로 맞춥니다(1 → '01').
const pad = (value: number) => String(value).padStart(2, '0')

/** 스크롤하면 프레임이 넘어가는 플립북. 자동 재생과 어니언 스킨을 켤 수 있습니다. */
export function Flipbook() {
  // 샘플 작품과 프레임 수. 샘플은 모듈에 한 번만 그려 둔 것을 나눠 씁니다.
  const sample = getSampleArtwork()
  const count = sample.frames.length
  const [index, setIndex] = useState(0)
  const [onion, setOnion] = useState(true)
  const [playing, setPlaying] = useState(false)
  // 화면 요소와 재생 시계는 ref에 둡니다. 시계가 바뀌어도 다시 그릴 필요가 없기 때문입니다.
  const root = useRef<HTMLDivElement>(null)
  const clock = useRef(0)
  const inView = useInView(root)
  // 넓은 화면은 섹션이 고정된 동안, 좁은 화면은 플립북이 화면을 지나가는 동안 프레임을 넘깁니다.
  const pinned = useMediaQuery('(min-width: 961px)')
  useChapter('flipbook', root)

  // 매 프레임: 자동 재생이면 fps 간격마다 다음 프레임으로, 아니면 스크롤 진행도로 프레임을 고릅니다.
  useFrameLoop((dt) => {
    if (playing) {
      clock.current += dt
      const step = 1 / sample.fps
      if (clock.current >= step) {
        // 나머지(%)로 시계를 되돌려 남은 시간이 다음 프레임으로 이월됩니다.
        clock.current %= step
        setIndex((current) => (current + 1) % count)
      }
      return
    }
    // 스크롤 진행도로 프레임을 고릅니다. (스크럽: 책장을 손으로 넘기듯 스크롤 위치가 곧 프레임)
    // 스크롤 진행도로 프레임을 고릅니다. (스크럽)
    const progress = pinned
      ? chapterProgress('frames', 'pinned')
      : mapRange(chapterProgress('flipbook', 'through'), 0.3, 0.8, 0, 1)
    const next = Math.min(count - 1, Math.floor(progress * count))
    // 같은 값이면 이전 값을 그대로 돌려줘 React가 다시 그리지 않게 합니다.
    setIndex((current) => (current === next ? current : next))
  }, inView)

  // useMemo: 프레임·어니언 스킨이 바뀔 때만 합성을 다시 계산합니다.
  const display = useMemo(() => {
    const frame = sample.frames[index]
    const base = compositeFrame(sample, frame.id)
    if (!onion) return base
    // 움직이는 혜성 레이어만 앞(빨강)·뒤(파랑) 프레임을 비춰 보입니다.
    // 움직이는 혜성 레이어만 앞(빨강)·뒤(파랑) 프레임을 비춰 보입니다.
    const comet = sample.layers[sample.layers.length - 1].id
    const previous = getCel(
      sample,
      comet,
      sample.frames[(index - 1 + count) % count].id,
    )
    const next = getCel(sample, comet, sample.frames[(index + 1) % count].id)
    const current = getCel(sample, comet, frame.id)
    if (previous) blendOver(base, tint(previous, [255, 122, 144]), 0.6)
    if (next) blendOver(base, tint(next, [126, 196, 255]), 0.6)
    if (current) blendOver(base, current)
    return base
  }, [sample, index, onion, count])

  return (
    <div ref={root} className={styles.flipbook}>
      {/* 플립북 화면: 캔버스에는 읽을 수 있는 이름(label)을 붙이고, 프레임 번호 표시는 장식이라 숨깁니다. */}
      <div className={styles.screen}>
        <PixelCanvas
          data={display}
          width={sample.width}
          height={sample.height}
          className={styles.canvas}
          label={`샘플 애니메이션 ${count}프레임 중 ${index + 1}번째 프레임${onion ? ', 앞뒤 프레임 비춰 보기 켜짐' : ''}`}
        />
        <p className={styles.counter} aria-hidden="true">
          <span className={styles.current}>{pad(index + 1)}</span>
          <span className={styles.total}>/ {pad(count)} frames</span>
        </p>
      </div>
      {/* 프레임 썸네일 줄은 눈으로만 보는 장식이라 스크린 리더에서 숨깁니다(현재 프레임은 캔버스 이름이 알림). */}
      <ol className={styles.strip} aria-hidden="true">
        {sample.frames.map((frame, i) => (
          <li key={frame.id} data-current={i === index}>
            <FrameThumbnail artwork={sample} frameId={frame.id} />
          </li>
        ))}
      </ol>
      <div className={styles.controls}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={onion}
            onChange={(event) => setOnion(event.target.checked)}
          />
          어니언 스킨 (앞뒤 프레임 비춰 보기)
        </label>
        <Button
          size="sm"
          variant="outline"
          icon={playing ? 'stop' : 'play'}
          iconPosition="start"
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? '재생 멈춤' : '자동 재생'}
        </Button>
        <p className={styles.timing}>
          {sample.fps} fps · 프레임당 {Math.round(1000 / sample.fps)}ms
        </p>
      </div>
    </div>
  )
}
