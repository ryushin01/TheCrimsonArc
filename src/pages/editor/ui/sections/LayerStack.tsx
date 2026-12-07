// '레이어' 구간의 데모: 샘플 작품의 레이어를 3D로 펼쳐 보여 주고, 켜고 끄면 합친 결과가 바로 바뀝니다. 3D는 CSS(rotateX·rotateZ)로 만들어 별도 3D 라이브러리가 필요 없습니다.

import { type CSSProperties, useMemo, useRef, useState } from 'react'
import {
  PixelCanvas,
  compositeFrame,
  getCel,
  updateLayer,
} from '@/entities/artwork'
import { useFrameLoop } from '@/shared/lib/frame-loop'
import { clamp, damp } from '@/shared/lib/math'
import { useMotion } from '@/shared/lib/motion'
import { pointerStore } from '@/shared/lib/pointer'
import { useInView } from '@/shared/lib/viewport'
import { getSampleArtwork } from '../../lib/sample'
import styles from './LayerStack.module.css'

// 보여 줄 프레임 번호(0부터 센 일곱 번째 프레임)
const FRAME_INDEX = 6

/** 샘플 작품의 레이어를 3D로 펼쳐 보이고, 레이어를 켜고 끄면 합친 결과가 바로 바뀝니다. */
export function LayerStack() {
  const sample = getSampleArtwork()
  const frameId = sample.frames[FRAME_INDEX].id
  // 레이어 id → 보이는지. 처음엔 모두 보입니다. 함수로 넘겨 첫 렌더 때만 만듭니다.
  const [visible, setVisible] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(sample.layers.map((layer) => [layer.id, true])),
  )
  const [spread, setSpread] = useState(true)
  const stage = useRef<HTMLDivElement>(null)
  const stack = useRef<HTMLDivElement>(null)
  const tilt = useRef({ x: 0, y: 0 })
  const inView = useInView(stage)
  const { reduced } = useMotion()

  // useMemo: 켜고 끈 상태를 작품에 반영해 합성합니다. 켜고 끈 값이 바뀔 때만 다시 계산합니다.
  const composite = useMemo(() => {
    let artwork = sample
    for (const layer of sample.layers) {
      artwork = updateLayer(artwork, layer.id, {
        visible: visible[layer.id] ?? true,
      })
    }
    return compositeFrame(artwork, frameId)
  }, [sample, frameId, visible])

  // 마우스가 무대 어디에 있는지에 따라 쌓인 레이어가 lerp로 천천히 기울어집니다.
  // 마우스가 무대 어디에 있는지에 따라 쌓인 레이어가 lerp로 천천히 기울어집니다.
  useFrameLoop((dt) => {
    const element = stack.current
    const box = stage.current?.getBoundingClientRect()
    if (!element || !box) return
    const pointer = pointerStore.get()
    // 마우스 위치를 -1~1 비율로 바꿉니다. 마우스가 없으면(터치 등) 0.
    const tx = pointer.active
      ? clamp(((pointer.clientX - box.left) / box.width) * 2 - 1, -1, 1)
      : 0
    const ty = pointer.active
      ? clamp(((pointer.clientY - box.top) / box.height) * 2 - 1, -1, 1)
      : 0
    // 동작 줄이기에서는 기울기 세기를 줄입니다.
    const strength = reduced ? 4 : 12
    tilt.current.x = damp(tilt.current.x, tx * strength, 5, dt)
    tilt.current.y = damp(tilt.current.y, ty * strength, 5, dt)
    element.style.transform = `rotateX(${(56 - tilt.current.y).toFixed(2)}deg) rotateZ(${(-38 + tilt.current.x).toFixed(2)}deg)`
  }, inView)

  // 보이는 레이어 이름 목록(스크린 리더용 이름과 결과 이름에 씁니다)
  const visibleNames = sample.layers
    .filter((layer) => visible[layer.id])
    .map((layer) => layer.name)
  // 레이어는 배열 앞쪽이 맨 아래라, 체크 목록은 위가 맨 위가 되도록 뒤집습니다.
  const order = [...sample.layers].reverse()

  return (
    <div className={styles.demo}>
      {/* 3D 무대: role="img"와 이름으로 스크린 리더에 현재 상태를 한 문장으로 전합니다. */}
      <div
        ref={stage}
        className={styles.stage}
        role="img"
        aria-label={`레이어 ${sample.layers.length}장을 ${spread ? '펼쳐' : '겹쳐'} 놓은 모습. 보이는 레이어: ${visibleNames.join(', ') || '없음'}`}
      >
        {/* 쌓인 레이어 묶음: CSS 변수(--gap·--mid)로 간격을 정해 펼침/겹침을 CSS가 그립니다. */}
        <div
          ref={stack}
          className={styles.stack}
          style={
            {
              '--gap': spread ? '64px' : '3px',
              '--mid': (sample.layers.length - 1) / 2,
            } as CSSProperties
          }
        >
          {sample.layers.map((layer, index) => (
            <div
              key={layer.id}
              className={styles.plane}
              style={{ '--i': index } as CSSProperties}
              data-hidden={!visible[layer.id]}
            >
              <PixelCanvas
                data={getCel(sample, layer.id, frameId) ?? null}
                width={sample.width}
                height={sample.height}
              />
              <span className={styles.planeTag} aria-hidden="true">
                0{index + 1} {layer.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 합친 결과와 레이어 체크 목록 */}
      <div className={styles.side}>
        <figure className={styles.result}>
          <PixelCanvas
            data={composite}
            width={sample.width}
            height={sample.height}
            checkerboard
            label={`합친 결과: ${visibleNames.join(', ') || '보이는 레이어 없음'}`}
          />
          <figcaption>합친 결과</figcaption>
        </figure>

        {/* 네이티브 체크박스를 fieldset으로 묶어 보이기를 켜고 끕니다. */}
        <fieldset className={styles.group}>
          <legend className={styles.legend}>보이는 레이어</legend>
          {order.map((layer) => {
            const index = sample.layers.indexOf(layer)
            return (
              <label key={layer.id} className={styles.check}>
                <input
                  type="checkbox"
                  checked={visible[layer.id] ?? true}
                  onChange={(event) =>
                    setVisible((current) => ({
                      ...current,
                      [layer.id]: event.target.checked,
                    }))
                  }
                />
                <span className={styles.layerIndex}>0{index + 1}</span>
                {layer.name}
              </label>
            )
          })}
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={spread}
              onChange={(event) => setSpread(event.target.checked)}
            />
            레이어 펼쳐 보기
          </label>
        </fieldset>
      </div>
    </div>
  )
}
