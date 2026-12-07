// 그리기 도구(펜·지우개·채우기·스포이트)를 픽셀 버퍼에 적용하는 순수 함수들입니다. 화면(DOM)과 상태를 몰라 단위 테스트하기 쉽습니다.

import {
  type PixelBuffer,
  type Rgba,
  TRANSPARENT,
  floodFill,
  hexToRgba,
  line,
  rgbaToHex,
  stamp,
} from '@/shared/lib/pixel'
import type { Tool } from '../model/studio-store'

// 도구 이름(화면 표시용)
export const TOOL_LABELS: Record<Tool, string> = {
  pen: '펜',
  eraser: '지우개',
  fill: '채우기',
  picker: '스포이트',
}

// 캔버스에 초점이 있을 때만 동작하는 한 글자 단축키 (KWCAG 6.1.4)
/** 캔버스에 초점이 있을 때만 동작하는 한 글자 단축키 (KWCAG 6.1.4) */
export const TOOL_KEYS: Record<Tool, string> = {
  pen: 'B',
  eraser: 'E',
  fill: 'G',
  picker: 'I',
}

// 캔버스 위 좌표(픽셀 단위)
export interface Point {
  x: number
  y: number
}

// 작업 버퍼에 도구를 한 번 적용합니다. 펜·지우개는 앞 점(from)과 선으로 잇습니다.
/**
 * 작업 버퍼에 도구를 한 번 적용합니다. 펜·지우개는 앞 점(from)과 선으로 잇습니다.
 * 바뀐 것이 있으면 true
 */
export function applyTool(
  buffer: PixelBuffer,
  tool: Tool,
  color: string,
  size: number,
  at: Point,
  from: Point | null,
): boolean {
  // 스포이트는 그리지 않고 색만 고르므로 바꾼 것이 없습니다.
  if (tool === 'picker') return false
  if (tool === 'fill') return floodFill(buffer, at.x, at.y, hexToRgba(color))
  // 지우개는 투명으로 칠하는 것과 같습니다.
  const paint: Rgba = tool === 'eraser' ? TRANSPARENT : hexToRgba(color)
  // 빠르게 끌면 점이 듬성듬성 찍히므로 앞 점과 선으로 이어 끊김을 없앱니다.
  if (from) line(buffer, from.x, from.y, at.x, at.y, size, paint)
  else stamp(buffer, at.x, at.y, size, paint)
  return true
}

// 합친 그림에서 (x, y)의 색. 투명하면 null
/** 합친 그림에서 (x, y)의 색. 투명하면 null */
export function pickColor(
  composite: Uint8ClampedArray,
  width: number,
  height: number,
  at: Point,
): string | null {
  if (at.x < 0 || at.y < 0 || at.x >= width || at.y >= height) return null
  // RGBA는 한 픽셀이 4칸이라 (줄×가로+칸)×4가 그 픽셀의 시작 위치입니다.
  const i = (at.y * width + at.x) * 4
  if (composite[i + 3] === 0) return null
  return rgbaToHex([composite[i], composite[i + 1], composite[i + 2], 255])
}
