// 스튜디오 왼쪽 도구 패널: 그리기 도구, 색, 붓 크기, 격자 보기. 라디오·색 입력·range 같은 네이티브 입력만 써서 키보드와 보조기기가 그대로 됩니다.

import { type CSSProperties, useId } from 'react'
import { Icon, type IconName } from '@/shared/ui/icon'
import { PALETTE } from '../lib/palette'
import { TOOL_KEYS, TOOL_LABELS } from '../lib/tools'
import type { Tool } from '../model/studio-store'
import { useStudio, useStudioStore } from '../model/use-studio'
import panel from './Panel.module.css'
import styles from './ToolPanel.module.css'

// 도구 목록(아이콘 이름과 짝)
const TOOLS: ReadonlyArray<{ tool: Tool; icon: IconName }> = [
  { tool: 'pen', icon: 'pen' },
  { tool: 'eraser', icon: 'eraser' },
  { tool: 'fill', icon: 'fill' },
  { tool: 'picker', icon: 'picker' },
]

export function ToolPanel() {
  const store = useStudioStore()
  const tool = useStudio((state) => state.tool)
  const color = useStudio((state) => state.color)
  const brushSize = useStudio((state) => state.brushSize)
  const grid = useStudio((state) => state.grid)
  // useId: 레이블 연결(htmlFor·aria-labelledby)과 라디오 그룹 이름에 쓰는 고유 id
  const titleId = useId()
  const sizeId = useId()
  const name = useId()

  // 도구는 한 번에 하나만 고르므로 라디오 그룹(fieldset)입니다. 단축키 글자는 장식(aria-hidden)이고 이름은 도구 이름입니다.
  return (
    <section className={panel.panel} aria-labelledby={titleId}>
      <h2 id={titleId} className={panel.title}>
        도구
      </h2>

      <fieldset className={panel.group}>
        <legend className="visually-hidden">그리기 도구</legend>
        {/* 도구 라디오들. 선택 모양은 :has 대신 data-checked로 그립니다(Chromium 재그리기 문제). */}
        <div className={styles.tools}>
          {TOOLS.map((item) => (
            <label
              key={item.tool}
              className={styles.tool}
              data-checked={tool === item.tool}
            >
              <input
                type="radio"
                name={`${name}-tool`}
                value={item.tool}
                checked={tool === item.tool}
                onChange={() => store.setTool(item.tool)}
              />
              <Icon name={item.icon} size={18} />
              <span>{TOOL_LABELS[item.tool]}</span>
              <kbd className={styles.key} aria-hidden="true">
                {TOOL_KEYS[item.tool]}
              </kbd>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={panel.group}>
        <legend className={panel.legend}>색</legend>
        {/* 색 견본: 색만 있는 버튼은 눈에 보이지 않는 글자(visually-hidden)로 이름을 붙입니다. */}
        <div className={styles.swatches}>
          {PALETTE.map((swatch) => (
            <label
              key={swatch.color}
              className={styles.swatch}
              data-checked={color === swatch.color}
              style={{ '--swatch': swatch.color } as CSSProperties}
            >
              <input
                type="radio"
                name={`${name}-color`}
                value={swatch.color}
                checked={color === swatch.color}
                onChange={() => store.setColor(swatch.color)}
              />
              <span className="visually-hidden">{swatch.name}</span>
            </label>
          ))}
        </div>
        {/* 견본에 없는 색은 브라우저 색 선택기로 고릅니다. */}
        <label className={styles.custom}>
          <input
            type="color"
            value={color}
            onChange={(event) => store.setColor(event.target.value)}
          />
          직접 고르기
          <code>{color}</code>
        </label>
      </fieldset>

      {/* 붓 크기: 슬라이더와 값 표시(<output>). output의 htmlFor로 입력과 연결합니다. */}
      <div className={panel.field}>
        <label htmlFor={sizeId} className={panel.fieldLabel}>
          붓 크기
        </label>
        <div className={panel.range}>
          <input
            id={sizeId}
            type="range"
            min={1}
            max={8}
            value={brushSize}
            onChange={(event) => store.setBrushSize(Number(event.target.value))}
          />
          <output htmlFor={sizeId}>{brushSize}px</output>
        </div>
      </div>

      <label className={panel.check}>
        <input
          type="checkbox"
          checked={grid}
          onChange={(event) => store.setGrid(event.target.checked)}
        />
        픽셀 격자 보기
      </label>
    </section>
  )
}
