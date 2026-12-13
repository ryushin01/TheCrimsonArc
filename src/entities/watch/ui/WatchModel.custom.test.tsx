// 모델 폴더에 glTF가 있을 때 WatchModel이 그 모델로 바뀌고, 망가졌으면 기본 시계로 돌아가는지 검사합니다.

import ReactThreeTestRenderer from '@react-three/test-renderer'
import { Group, Mesh } from 'three'
import type * as LoadCustomModel from '../lib/load-custom-model'
import { DEFAULT_CONFIG } from '../model/config'
import { handAngles, showcaseTime } from '../model/time'
import { WatchModel } from './WatchModel'

const { load } = vi.hoisted(() => ({ load: vi.fn<() => Promise<Group>>() }))

vi.mock('../model/custom-model-files', () => ({
  CUSTOM_MODEL: { name: 'watch.glb', url: '/watch.glb', resources: new Map() },
}))
vi.mock('../lib/load-custom-model', async (importOriginal) => ({
  ...(await importOriginal<typeof LoadCustomModel>()),
  loadCustomModel: load,
}))

const TIME = showcaseTime()

// 이름이 바늘 규칙(hour·minute)을 따르는 노드가 든 작은 모델
function fakeModel() {
  const root = new Group()
  root.name = 'watch.glb'
  const hour = new Group()
  hour.name = 'Hour_Hand'
  hour.rotation.z = 0.25
  const minute = new Group()
  minute.name = 'minute'
  root.add(new Mesh(), hour, minute)
  return root
}

async function render(element: React.ReactNode) {
  const renderer = await ReactThreeTestRenderer.create(element)
  await ReactThreeTestRenderer.act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return renderer
}

describe('WatchModel (모델 폴더에 glTF가 있을 때)', () => {
  it('기본 시계 대신 그 모델을 그리고, 이름이 바늘인 노드를 시각에 맞춰 돌린다', async () => {
    load.mockResolvedValue(fakeModel())
    const onReady = vi.fn()
    const renderer = await render(
      <WatchModel config={DEFAULT_CONFIG} time={TIME} onReady={onReady} />,
    )
    // 기본 시계는 메시가 수십 개, 바꾼 모델은 하나뿐입니다.
    expect(renderer.scene.findAll((node) => node.type === 'Mesh')).toHaveLength(
      1,
    )
    expect(onReady).toHaveBeenCalledTimes(1)
    await renderer.advanceFrames(1, 0.016)
    const angles = handAngles(TIME)
    const named = (name: string) =>
      renderer.scene.findAll((node) => node.instance.name === name)[0]!
        .instance as Group
    // 모델에 원래 있던 기울기(0.25)를 기준으로 돌립니다.
    expect(named('Hour_Hand').rotation.z).toBeCloseTo(0.25 - angles.hour, 5)
    expect(named('minute').rotation.z).toBeCloseTo(-angles.minute, 5)
    await renderer.unmount()
  })

  it('모델을 불러오지 못하면 코드로 만든 기본 시계를 그린다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    load.mockRejectedValue(new Error('망가진 파일'))
    const onReady = vi.fn()
    const renderer = await render(
      <WatchModel config={DEFAULT_CONFIG} time={TIME} onReady={onReady} />,
    )
    await ReactThreeTestRenderer.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(
      renderer.scene.findAll((node) => node.type === 'Mesh').length,
    ).toBeGreaterThan(10)
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalled()
    vi.restoreAllMocks()
    await renderer.unmount()
  })
})
