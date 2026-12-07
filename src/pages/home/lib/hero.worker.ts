// 첫 화면 캔버스를 그리는 Web Worker입니다. 캔버스를 OffscreenCanvas로 넘겨받아 메인 스레드와 따로 그립니다. 메인과는 postMessage로만 통신합니다(HeroMessage 받고 HeroReply 보냄).

import { FpsMeter, createFrameLoop } from '@/shared/lib/canvas'
import {
  type HeroMessage,
  type HeroReply,
  HeroRenderer,
  applyHeroMessage,
} from './hero-renderer'

// 첫 화면 캔버스는 OffscreenCanvas로 넘겨받아 Worker에서 그립니다.
// 메인 스레드가 시퀀스·입자·3D로 바빠도 로딩 애니메이션과 빛 효과가 끊기지 않습니다.
// Worker 안의 상태: 그리는 객체, 화면에 보이는지, 프레임 측정기
let renderer: HeroRenderer | null = null
let visible = true
const meter = new FpsMeter()
let lastReport = 0

// 메인 스레드에 보내는 함수
const post = (message: HeroReply) => self.postMessage(message)

// 매 프레임 그리고, 0.5초마다 FPS와 가장 느린 프레임 시간을 메인에 알립니다(디버그 패널 표시용).
const loop = createFrameLoop((dt, now) => {
  renderer?.frame(dt)
  meter.tick(now)
  if (now - lastReport > 500) {
    lastReport = now
    post({ type: 'fps', fps: meter.fps, worstMs: meter.worstMs })
  }
})

// 메인에서 온 메시지: init(캔버스 넘겨받기) → visible(화면 표시 여부) → 그 밖의 설정 변경은 렌더러에 전달
self.onmessage = (event: MessageEvent<HeroMessage>) => {
  const message = event.data
  if (message.type === 'init') {
    // OffscreenCanvas에서 2D 컨텍스트를 얻고, 보조 캔버스는 OffscreenCanvas로 만들어 줍니다(Worker에는 document가 없음).
    const context = message.canvas.getContext('2d')
    if (!context) return
    renderer = new HeroRenderer(
      message.canvas,
      context,
      () => new OffscreenCanvas(1, 1),
    )
    renderer.setSettings(message.settings)
    renderer.setPaused(message.paused)
    renderer.resize(message.width, message.height, message.dpr)
    loop.start()
    return
  }
  if (message.type === 'visible') {
    visible = message.visible
    if (visible) loop.start()
    else loop.stop()
    return
  }
  if (renderer) applyHeroMessage(renderer, message)
}
