// 필름 그레인: 이미지 파일 없이 캔버스로 만든 잡음 타일을 배경으로 반복해 거친 필름 느낌을 냅니다.

import { useEffect, useRef } from 'react'
import { useTuningValue } from '../../model/tuning'
import styles from './Grain.module.css'

/** Canvas 2D로 잡음 타일을 한 번 그려 배경으로 반복합니다. */
function createNoiseTile(size = 180): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return null
  const image = context.createImageData(size, size)
  // 고정 씨앗의 난수식(선형 합동 생성기)이라 항상 같은 잡음이 나옵니다.
  let seed = 7
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const value = 96 + (seed >>> 24) * 0.62
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)
  // 캔버스를 이미지 주소(data URL)로 만들어 CSS 배경으로 씁니다.
  return canvas.toDataURL('image/png')
}

// 그레인 요소: 세기(opacity)는 튜닝 패널 값을 따릅니다.
export function Grain() {
  const ref = useRef<HTMLDivElement>(null)
  const opacity = useTuningValue('grain')

  useEffect(() => {
    // 처음 한 번만 잡음 타일을 만들어 배경으로 붙입니다.
    const url = createNoiseTile()
    if (url && ref.current) ref.current.style.backgroundImage = `url(${url})`
  }, [])

  return (
    <div
      ref={ref}
      className={styles.grain}
      style={{ opacity }}
      aria-hidden="true"
    />
  )
}
