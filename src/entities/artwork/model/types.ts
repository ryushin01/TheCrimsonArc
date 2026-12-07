// 픽셀 애니메이션 작품의 데이터 모양(타입)입니다. 스튜디오·소개 페이지·내보내기가 모두 이 모양을 씁니다.

// 레이어 하나: 이름·보임 여부·불투명도(그림 자체는 Artwork.cels에 따로 둡니다)
export interface Layer {
  id: string
  name: string
  visible: boolean
  /** 불투명도 0~1 */
  opacity: number
}

// 프레임 하나(애니메이션의 한 장). 그림은 레이어별로 cels에 있어 여기에는 id만 둡니다.
export interface Frame {
  id: string
}

/**
 * 레이어 × 프레임으로 이루어진 픽셀 애니메이션.
 * 셀(cel)은 한 레이어의 한 프레임 그림이고, 바뀔 때마다 새 버퍼로 바꿔 끼웁니다(불변). 그래서 되돌리기는 이전 객체를 되살리기만 하면 됩니다.
 */
export interface Artwork {
  width: number
  height: number
  fps: number
  /** 0번이 맨 아래 */
  // readonly: 배열을 직접 push·splice하지 못하게 막아 불변 갱신을 강제합니다.
  layers: readonly Layer[]
  frames: readonly Frame[]
  /** `${layerId}/${frameId}` → RGBA 픽셀. 없으면 투명(빈 셀은 저장하지 않아 메모리를 아낍니다). */
  cels: Readonly<Record<string, Uint8ClampedArray>>
}
