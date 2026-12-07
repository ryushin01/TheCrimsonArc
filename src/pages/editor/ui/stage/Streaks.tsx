// '작동 원리' 구간의 빛줄기: 150개의 가는 막대를 화면 가운데에서 쏟아지듯 움직입니다. InstancedMesh로 한 번의 그리기 호출에 모두 그려 가볍습니다.

import { type Ref, useImperativeHandle, useMemo } from 'react'
import {
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
} from 'three'

// 부모(ArcScene)가 부르는 갱신 함수의 모양. ref로 넘겨 React 상태 없이 매 프레임 호출합니다.
export interface StreaksHandle {
  /** intensity 0이면 숨깁니다. paused면 제자리에 멈춥니다. */
  update(dt: number, intensity: number, paused: boolean): void
}

// 빛줄기 수와 가까운 끝(NEAR)·먼 끝(FAR)의 z 위치
const COUNT = 150
const NEAR = 7
const FAR = -42

// 렌더마다 같은 배치가 나오도록 씨앗값으로 만드는 의사 난수
/** 렌더마다 같은 배치가 나오도록 씨앗값으로 만드는 의사 난수 */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

// 화면 가운데에서 바깥으로 쏟아지는 빛줄기 (작동 원리 섹션의 '가속' 연출)
/** 화면 가운데에서 바깥으로 쏟아지는 빛줄기 (작동 원리 섹션의 '가속' 연출) */
// React 19: 함수 컴포넌트가 ref를 일반 prop처럼 받습니다(forwardRef 불필요).
export function Streaks({ ref }: { ref?: Ref<StreaksHandle> }) {
  // 메시와 막대 150개의 위치·길이·속도를 한 번만 만듭니다.
  const { mesh, items } = useMemo(() => {
    const random = seeded(42)
    const geometry = new BoxGeometry(0.014, 0.014, 1)
    const material = new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    // InstancedMesh: 같은 모양을 여러 개 한 번에 그립니다. 화면 밖에서도 그리도록 frustumCulled를 끕니다(막대가 길어 잘못 가려지는 것을 막음).
    const instanced = new InstancedMesh(geometry, material, COUNT)
    instanced.frustumCulled = false
    instanced.visible = false
    const crimson = new Color('#d23350')
    const white = new Color('#ffffff')
    const list = Array.from({ length: COUNT }, (_, index) => {
      const angle = random() * Math.PI * 2
      const radius = 1.2 + random() * 6
      // 일곱 개마다 하나는 크림슨, 나머지는 흰색
      instanced.setColorAt(index, index % 7 === 0 ? crimson : white)
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius * 0.7,
        z: FAR + random() * (NEAR - FAR),
        length: 0.8 + random() * 2.6,
        speed: 14 + random() * 22,
      }
    })
    return { mesh: instanced, items: list }
  }, [])

  // useImperativeHandle: 부모가 쓸 update 함수를 ref로 내보냅니다.
  useImperativeHandle(ref, () => {
    const dummy = new Object3D()
    const material = mesh.material as MeshBasicMaterial
    return {
      // 강도(intensity)가 거의 0이면 숨기고, 아니면 앞으로 다가오게 이동·늘립니다. 끝(NEAR)을 지나면 먼 끝으로 되돌려 끝없이 쏟아지는 것처럼 보입니다.
      update(dt, intensity, paused) {
        if (intensity < 0.01) {
          mesh.visible = false
          return
        }
        mesh.visible = true
        material.opacity = Math.min(1, intensity * 1.1)
        items.forEach((item, index) => {
          if (!paused) {
            item.z += item.speed * dt * (0.4 + intensity)
            if (item.z > NEAR) item.z = FAR
          }
          dummy.position.set(item.x, item.y, item.z)
          dummy.scale.set(1, 1, item.length * (0.5 + intensity * 1.5))
          dummy.updateMatrix()
          mesh.setMatrixAt(index, dummy.matrix)
        })
        // 행렬을 바꿨으니 GPU에 다시 올리라고 알립니다.
        mesh.instanceMatrix.needsUpdate = true
      },
    }
  }, [mesh, items])

  // <primitive>: 미리 만든 three.js 객체를 그대로 장면에 넣습니다.
  return <primitive object={mesh} />
}
