// 3D 무대와 소개 섹션의 지시선이 주고받는 '앵커 좌표' 저장소입니다. 3D 무대가 매 프레임 계산한 화면 좌표를 여기에 쓰고, 지시선(SVG)이 읽습니다. React 상태가 아니라 평범한 객체라 매 프레임 써도 다시 렌더하지 않습니다.

/** 3D 무대가 매 프레임 계산한 화면 좌표. 소개 섹션의 지시선이 이 점을 가리킵니다. */
export const ANCHOR_COUNT = 4

// 앵커 4개의 좌표와 보이는지 여부
const points = Array.from({ length: ANCHOR_COUNT }, () => ({
  x: 0,
  y: 0,
  visible: false,
}))

// 읽기·쓰기·모두 숨기기(3D가 오류로 멈추면 지시선도 사라지게 합니다)
export const anchorStore = {
  get(index: number): Readonly<{ x: number; y: number; visible: boolean }> {
    return points[index]
  },
  set(index: number, x: number, y: number, visible: boolean): void {
    const point = points[index]
    if (!point) return
    point.x = x
    point.y = y
    point.visible = visible
  },
  hideAll(): void {
    for (const point of points) point.visible = false
  },
}
