// 견본이 있는 라디오 선택 묶음: 구성기의 문자판·케이스 같은 항목 하나를 그립니다. 제네릭(T)이라 항목마다 정확한 id 타입을 지킵니다.

import type { CSSProperties } from 'react'
import styles from './OptionGroup.module.css'

// 선택지 하나: id·이름·견본 색
export interface Option<T extends string> {
  id: T
  name: string
  /** 견본 색 (두 색이면 반씩 칠합니다) */
  swatch?: readonly [string] | readonly [string, string]
}

// 묶음이 받는 값: 제목(legend), 라디오 이름, 선택지 목록, 지금 값, 바뀔 때 부르는 함수
export interface OptionGroupProps<T extends string> {
  legend: string
  name: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
}

/** 견본 색이 있는 라디오 묶음. 네이티브 라디오라 화살표 키로 고를 수 있습니다. */
export function OptionGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: OptionGroupProps<T>) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {/* 견본 선택지: 라디오 입력은 시각적으로 숨기고 label 전체가 클릭 영역입니다. 선택 모양은 :has 대신 data-checked로 그립니다(Chromium 재그리기 문제). */}
      <div className={styles.options}>
        {options.map((option) => (
          <label
            key={option.id}
            className={styles.option}
            data-checked={value === option.id}
          >
            <input
              type="radio"
              className={styles.radio}
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            {/* 견본 색 칩: CSS 변수(--swatch-a·b)로 색을 넘깁니다. 장식이라 스크린 리더에서는 숨깁니다(이름은 옆 글). */}
            {option.swatch ? (
              <span
                className={styles.swatch}
                style={
                  {
                    '--swatch-a': option.swatch[0],
                    '--swatch-b': option.swatch[1] ?? option.swatch[0],
                  } as CSSProperties
                }
                aria-hidden="true"
              />
            ) : null}
            <span className={styles.name}>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
