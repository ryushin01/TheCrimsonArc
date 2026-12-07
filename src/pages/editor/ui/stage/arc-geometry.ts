// 크림슨 호(아치)의 3D 모양을 만드는 파일: 반원 띠 모양 하나를 두께만큼 뽑아(ExtrudeGeometry) 만듭니다. 이 조각을 여러 장 겹쳐 레이어를 표현합니다.

import { ExtrudeGeometry, Shape } from 'three'

// 안쪽·바깥 반지름과 한 장의 두께
export const ARC_INNER = 1.0
export const ARC_OUTER = 1.62
export const SLICE_DEPTH = 0.13
/** 호의 무게 중심이 원점에 오도록 내리는 거리 */
export const ARC_OFFSET_Y = -0.78

// 위쪽 반원 띠(아치)를 두께 있게 뽑아 낸 한 장 (레이어 하나에 해당)
/** 위쪽 반원 띠(아치)를 두께 있게 뽑아 낸 한 장 (레이어 하나에 해당) */
export function createArcSliceGeometry(): ExtrudeGeometry {
  // 외곽선: 바깥 반원(0→π) → 직선 → 안쪽 반원(π→0, 시계 방향) → 닫기
  const shape = new Shape()
  shape.absarc(0, 0, ARC_OUTER, 0, Math.PI, false)
  shape.lineTo(-ARC_INNER, 0)
  shape.absarc(0, 0, ARC_INNER, Math.PI, 0, true)
  shape.closePath()
  // bevel(모서리 깎기)로 가장자리가 빛을 받아 반짝이게 합니다.
  const geometry = new ExtrudeGeometry(shape, {
    depth: SLICE_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.028,
    bevelSegments: 4,
    curveSegments: 72,
  })
  // 호의 무게 중심이 원점에 오게 내리고, 두께의 반만큼 뒤로 옮겨 가운데를 맞춥니다.
  geometry.translate(0, ARC_OFFSET_Y, -SLICE_DEPTH / 2)
  geometry.computeVertexNormals()
  return geometry
}
