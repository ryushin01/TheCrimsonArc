// 픽셀 그림(RGBA 배열)을 캔버스에 그리는 컴포넌트입니다. 원래 해상도(예: 64×64)로 그린 뒤 CSS로 키워서 또렷한 도트로 보여 줍니다.

import { type CSSProperties, useEffect, useRef } from 'react'
import { cx } from '@/shared/lib/classnames'
import styles from './PixelCanvas.module.css'

export interface PixelCanvasProps {
  /** width×height×4 RGBA. null이면 비웁니다. */
  data: Uint8ClampedArray | null
  width: number
  height: number
  /** 화면 낭독기용 설명. 없으면 꾸밈으로 보고 숨깁니다. */
  label?: string
  checkerboard?: boolean
  className?: string
  style?: CSSProperties
}

/** 픽셀 그림을 원래 해상도로 그리고 CSS로 또렷하게(image-rendering: pixelated) 키워 보여 줍니다. */
export function PixelCanvas({
  data,
  width,
  height,
  label,
  checkerboard = false,
  className,
  style,
}: PixelCanvasProps) {
  // 캔버스 요소를 가리키는 ref. React 19에서는 ref가 일반 prop이라 따로 감쌀 필요가 없습니다.
  const ref = useRef<HTMLCanvasElement>(null)

  // 그림 데이터가 바뀔 때만 다시 그립니다.
  useEffect(() => {
    const context = ref.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, width, height)
    // 길이가 맞는 데이터만 그립니다(크기가 바뀌는 순간의 잠깐 어긋남을 막음).
    if (data && data.length === width * height * 4) {
      context.putImageData(
        // ImageData는 ArrayBuffer로 만든 배열만 받으므로 타입을 좁혀 줍니다.
        new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height),
        0,
        0,
      )
    }
  }, [data, width, height])

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={cx(styles.canvas, checkerboard && styles.checker, className)}
      // aspectRatio를 style로 줘서 CSS 크기를 바꿔도 비율이 유지됩니다.
      style={{ aspectRatio: `${width} / ${height}`, ...style }}
      // label이 있으면 이미지 역할(role="img")과 이름을 붙이고, 없으면 보조기기에서 숨깁니다.
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}
