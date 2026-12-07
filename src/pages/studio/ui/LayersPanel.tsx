// 스튜디오 오른쪽 레이어 패널: 레이어 목록(선택·보이기), 이름·불투명도 편집, 추가·복제·이동·삭제 버튼

import { useId } from 'react'
import { PixelCanvas, getCel } from '@/entities/artwork'
import { LIMITS } from '@/shared/config'
import { Icon } from '@/shared/ui/icon'
import { useStudio, useStudioStore } from '../model/use-studio'
import styles from './LayersPanel.module.css'
import panel from './Panel.module.css'

// 레이어 패널: 상태 저장소를 구독해 그리고, 동작은 저장소의 함수를 부릅니다.
export function LayersPanel() {
  const store = useStudioStore()
  const artwork = useStudio((state) => state.artwork)
  const activeLayerId = useStudio((state) => state.activeLayerId)
  const activeFrameId = useStudio((state) => state.activeFrameId)
  // useId: 레이블 연결과 라디오 그룹 이름에 쓰는 고유 id
  const titleId = useId()
  const nameId = useId()
  const opacityId = useId()
  const radioName = useId()

  // 레이어는 배열 앞쪽이 맨 아래라, 화면에는 위가 맨 위가 되도록 뒤집어 보여 줍니다(원본 배열은 건드리지 않음).
  const layers = [...artwork.layers].reverse()
  const activeIndex = artwork.layers.findIndex(
    (layer) => layer.id === activeLayerId,
  )
  const active = artwork.layers[activeIndex]

  return (
    <section className={panel.panel} aria-labelledby={titleId}>
      <h2 id={titleId} className={panel.title}>
        레이어
        <span>
          {artwork.layers.length}/{LIMITS.maxLayers}
        </span>
      </h2>

      {/* 편집할 레이어는 하나만 고르므로 라디오 그룹입니다. 키보드 화살표로 옮길 수 있습니다. */}
      <fieldset className={panel.group}>
        <legend className="visually-hidden">
          편집할 레이어 (위가 맨 위 레이어)
        </legend>
        <ol className={styles.list}>
          {layers.map((layer) => (
            <li
              key={layer.id}
              className={styles.item}
              data-active={layer.id === activeLayerId}
            >
              <label className={styles.select}>
                <input
                  type="radio"
                  name={radioName}
                  checked={layer.id === activeLayerId}
                  onChange={() => store.selectLayer(layer.id)}
                />
                {/* 레이어 썸네일: 지금 프레임의 그림을 작게 보여 줍니다. */}
                <PixelCanvas
                  data={getCel(artwork, layer.id, activeFrameId) ?? null}
                  width={artwork.width}
                  height={artwork.height}
                  className={styles.thumb}
                />
                <span className={styles.name}>
                  {layer.name}
                  <span className={styles.meta}>
                    {Math.round(layer.opacity * 100)}%
                    {layer.visible ? '' : ' · 숨김'}
                  </span>
                </span>
              </label>
              {/* 보이기 체크박스: 눈 아이콘만 보이므로 '○○ 보이기'를 보이지 않는 글자로 이름 붙입니다. */}
              <label className={styles.visibility} data-off={!layer.visible}>
                <input
                  type="checkbox"
                  checked={layer.visible}
                  onChange={(event) =>
                    store.updateLayer(layer.id, {
                      visible: event.target.checked,
                    })
                  }
                />
                <span className="visually-hidden">{layer.name} 보이기</span>
                <Icon name="eye" size={18} />
              </label>
            </li>
          ))}
        </ol>
      </fieldset>

      {/* 선택한 레이어의 이름·불투명도 편집. 연속으로 바뀌는 값은 레이어 id가 든 키로 묶어 되돌리기를 한 번으로 합니다. */}
      {active ? (
        <div className={panel.group}>
          <div className={panel.field}>
            <label htmlFor={nameId} className={panel.fieldLabel}>
              이름
            </label>
            <input
              id={nameId}
              className={panel.text}
              type="text"
              value={active.name}
              maxLength={24}
              onChange={(event) =>
                store.updateLayer(
                  active.id,
                  { name: event.target.value },
                  `name-${active.id}`,
                )
              }
            />
          </div>
          <div className={panel.field}>
            <label htmlFor={opacityId} className={panel.fieldLabel}>
              불투명도
            </label>
            <div className={panel.range}>
              <input
                id={opacityId}
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(active.opacity * 100)}
                onChange={(event) =>
                  store.updateLayer(
                    active.id,
                    { opacity: Number(event.target.value) / 100 },
                    `opacity-${active.id}`,
                  )
                }
              />
              <output htmlFor={opacityId}>
                {Math.round(active.opacity * 100)}%
              </output>
            </div>
          </div>
        </div>
      ) : null}

      {/* 레이어 동작 버튼: 한도에 닿거나 더 옮길 곳이 없으면 비활성화합니다. */}
      <div className={panel.row}>
        <button
          type="button"
          className={panel.action}
          onClick={() => store.addLayer()}
          disabled={artwork.layers.length >= LIMITS.maxLayers}
        >
          <Icon name="plus" size={16} />
          추가
        </button>
        <button
          type="button"
          className={panel.action}
          onClick={() => store.duplicateLayer()}
          disabled={artwork.layers.length >= LIMITS.maxLayers}
        >
          <Icon name="copy" size={16} />
          복제
        </button>
        <button
          type="button"
          className={panel.action}
          onClick={() => store.moveLayer(1)}
          disabled={activeIndex >= artwork.layers.length - 1}
        >
          <Icon name="chevron-up" size={16} />
          위로
        </button>
        <button
          type="button"
          className={panel.action}
          onClick={() => store.moveLayer(-1)}
          disabled={activeIndex <= 0}
        >
          <Icon name="chevron-down" size={16} />
          아래로
        </button>
        <button
          type="button"
          className={panel.action}
          onClick={() => store.removeLayer()}
          disabled={artwork.layers.length <= 1}
        >
          <Icon name="trash" size={16} />
          삭제
        </button>
      </div>
    </section>
  )
}
