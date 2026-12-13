// 폴더에 넣은 glTF 모델을 고르고, 딸린 자료 주소를 잇고, 크기·위치를 맞추는 규칙을 검사합니다.

import {
  CUSTOM_MODEL_WIDTH_MM,
  customModelFit,
  pickCustomModel,
  resolveCustomResource,
} from './custom-model'

const DIR = '/models/'

describe('pickCustomModel', () => {
  it('모델 파일이 없으면 null(코드로 만든 기본 시계)', () => {
    expect(pickCustomModel({})).toBeNull()
    expect(pickCustomModel({ [`${DIR}texture.png`]: '/a.png' })).toBeNull()
  })

  it('watch.glb를 watch.gltf와 다른 이름보다 먼저 고른다', () => {
    const source = pickCustomModel({
      [`${DIR}a-other.glb`]: '/assets/a.glb',
      [`${DIR}watch.gltf`]: '/assets/watch.gltf',
      [`${DIR}watch.glb`]: '/assets/watch.glb',
    })
    expect(source?.url).toBe('/assets/watch.glb')
    expect(source?.name).toBe('watch.glb')
  })

  it('watch.*가 없으면 이름순 첫 .glb·.gltf를 쓰고 대소문자를 가리지 않는다', () => {
    const source = pickCustomModel({
      [`${DIR}Zulu.GLTF`]: '/assets/z.gltf',
      [`${DIR}Pilot.GLB`]: '/assets/p.glb',
    })
    expect(source?.name).toBe('Pilot.GLB')
  })

  it('나머지 파일(.bin·텍스처)은 파일 이름 → 빌드 주소로 모아 둔다', () => {
    const source = pickCustomModel({
      [`${DIR}watch.gltf`]: '/assets/watch-1.gltf',
      [`${DIR}watch.bin`]: '/assets/watch-2.bin',
      [`${DIR}dial.png`]: 'data:image/png;base64,AAAA',
    })
    expect(source?.resources.get('watch.bin')).toBe('/assets/watch-2.bin')
    expect(source?.resources.get('dial.png')).toBe('data:image/png;base64,AAAA')
  })
})

describe('resolveCustomResource', () => {
  const resources = new Map([
    ['watch.bin', '/assets/watch-2.bin'],
    ['dial face.png', '/assets/dial-3.png'],
  ])

  it('glTF가 가리키는 상대 주소를 빌드된 주소로 바꾼다', () => {
    expect(
      resolveCustomResource('http://localhost/assets/watch.bin', resources),
    ).toBe('/assets/watch-2.bin')
    expect(
      resolveCustomResource(
        'http://localhost/assets/dial%20face.png',
        resources,
      ),
    ).toBe('/assets/dial-3.png')
  })

  it('모르는 주소·data:·blob: 주소는 그대로 둔다', () => {
    expect(resolveCustomResource('data:application/octet,AA', resources)).toBe(
      'data:application/octet,AA',
    )
    expect(resolveCustomResource('blob:http://x/1', resources)).toBe(
      'blob:http://x/1',
    )
    expect(resolveCustomResource('/assets/other.bin', resources)).toBe(
      '/assets/other.bin',
    )
  })
})

describe('customModelFit', () => {
  it('가로(x) 폭을 기본 시계 폭(mm)에 맞추고 상자 가운데를 원점에 둔다', () => {
    // 단위가 m인 모델: 가로 0.046, 가운데 (0.01, 0.02, 0.003)
    const fit = customModelFit({
      min: { x: -0.013, y: -0.08, z: -0.004 },
      max: { x: 0.033, y: 0.12, z: 0.01 },
    })
    expect(fit.scale).toBeCloseTo(CUSTOM_MODEL_WIDTH_MM / 0.046)
    expect(fit.offset.x).toBeCloseTo(-0.01 * fit.scale)
    expect(fit.offset.y).toBeCloseTo(-0.02 * fit.scale)
    expect(fit.offset.z).toBeCloseTo(-0.003 * fit.scale)
  })

  it('폭이 0이거나 비어 있는 상자면 크기를 바꾸지 않는다', () => {
    const empty = customModelFit({
      min: { x: Infinity, y: Infinity, z: Infinity },
      max: { x: -Infinity, y: -Infinity, z: -Infinity },
    })
    expect(empty).toEqual({ scale: 1, offset: { x: 0, y: 0, z: 0 } })
    const flat = customModelFit({
      min: { x: 1, y: 0, z: 0 },
      max: { x: 1, y: 2, z: 0 },
    })
    expect(flat.scale).toBe(1)
  })
})
