// 폴더에 넣은 glTF(.glb·.gltf) 모델을 불러와 기본 시계와 같은 크기·위치로 맞추는 파일입니다.
// GLTFLoader와 Meshopt 디코더는 모델이 있을 때만 늦게 받아(동적 import) 모델이 없으면 번들·첫 화면에 영향이 없습니다.

import { Box3, Group, type Object3D } from 'three'
import {
  type CustomModelSource,
  customModelFit,
  resolveCustomResource,
} from '../model/custom-model'

// 주소별 불러오기 약속. 여러 장면(구성기·렌더)이 한 번만 받고, 각자 clone해서 씁니다.
const cache = new Map<string, Promise<Group>>()

/** 모델을 불러와 가로 46mm·가운데 원점으로 맞춘 그룹을 돌려줍니다(실패하면 거부). */
export function loadCustomModel(source: CustomModelSource): Promise<Group> {
  let pending = cache.get(source.url)
  if (!pending) {
    pending = load(source)
    cache.set(source.url, pending)
  }
  return pending
}

async function load(source: CustomModelSource): Promise<Group> {
  const [{ GLTFLoader }, { MeshoptDecoder }, { LoadingManager }] =
    await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      import('three'),
    ])
  const manager = new LoadingManager()
  // .gltf가 부르는 watch.bin·텍스처를 Vite가 해시를 붙여 내준 주소로 바꿉니다.
  manager.setURLModifier((url) => resolveCustomResource(url, source.resources))
  const loader = new GLTFLoader(manager)
    // gltfpack·gltf-transform의 meshopt 압축 모델도 읽습니다(디코더가 JS 안에 있어 오프라인에서도 됨).
    .setMeshoptDecoder(MeshoptDecoder)
    // 작은 .gltf는 data: 주소로 들어올 수 있어, 상대 자료 기준을 './'로 고정해 위 이름 찾기로 넘깁니다.
    .setResourcePath('./')
  const gltf = await loader.loadAsync(source.url)
  // 기본 시계처럼 그림자를 드리우고 받습니다.
  gltf.scene.traverse((object) => {
    if ('isMesh' in object && object.isMesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  // 단위가 달라도 같은 크기가 되도록, 경계 상자로 배율·위치를 정해 감싸는 그룹에 줍니다.
  const fit = customModelFit(new Box3().setFromObject(gltf.scene))
  const root = new Group()
  root.name = source.name
  root.add(gltf.scene)
  root.scale.setScalar(fit.scale)
  root.position.set(fit.offset.x, fit.offset.y, fit.offset.z)
  return root
}

/** 바늘로 돌릴 노드: 이름이 hour·minute·second(뒤에 hand 허용, 대소문자 무시)인 것 */
export interface CustomHands {
  hour?: Object3D
  minute?: Object3D
  second?: Object3D
}

const HAND_NAME = /^(hour|minute|second)s?[_\s-]?(hand)?$/i

/** 모델 안에서 바늘 노드를 찾습니다(첫 번째만). 없으면 그 바늘은 움직이지 않습니다. */
export function findCustomHands(root: Object3D): CustomHands {
  const hands: CustomHands = {}
  root.traverse((object) => {
    const match = HAND_NAME.exec(object.name)
    const kind = match?.[1]?.toLowerCase()
    if (kind === 'hour' || kind === 'minute' || kind === 'second')
      hands[kind] ??= object
  })
  return hands
}
