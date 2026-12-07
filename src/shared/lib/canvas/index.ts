// canvas 슬라이스의 공개 API: 캔버스 크기 맞추기, 프레임 루프, FPS 측정.

export {
  type CanvasSize,
  type CanvasSizeObserver,
  fitCanvas,
  getDpr,
  observeCanvasSize,
} from './canvas'
// 매 프레임 그리는 루프(requestAnimationFrame 감싸기)
export {
  type FrameLoop,
  type FrameScheduler,
  createFrameLoop,
  defaultScheduler,
} from './loop'
// 화면 구석의 FPS 그래프
export { type FpsGraphStyle, FpsMeter, drawFpsGraph } from './fps-meter'
