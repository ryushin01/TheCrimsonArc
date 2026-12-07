// watch 엔티티의 공개 API(입구). 시계의 데이터(선택지·시각·크로노그래프·분해·시퀀스)와 3D 모델·조명을 내보냅니다.
// 다른 층은 이 파일만 import하고(FSD), 안쪽 파일 이름이 바뀌어도 이 파일만 고치면 됩니다.

export {
  ARC_COLOR,
  CASE_IDS,
  CASES,
  type CaseId,
  CRIMSON_ARC_MINUTES,
  DEFAULT_CONFIG,
  DIAL_IDS,
  DIALS,
  type DialId,
  LIGHT_IDS,
  LIGHTS,
  type LightId,
  STRAP_IDS,
  STRAPS,
  type StrapId,
  type WatchConfig,
} from './model/config'
export {
  CHRONO_COUNTER_MS,
  type ChronoAngles,
  type ChronoState,
  chronoAngles,
  chronoElapsed,
  formatChrono,
  frozenChrono,
  resetChrono,
  syncedChrono,
  toggleChrono,
} from './model/chrono'
export {
  EXPLODE_CENTER_SHIFT,
  type WatchPart,
  explodeOffset,
} from './model/explode'
export {
  LINEUP,
  LINEUP_IMAGE_SIZE,
  type LineupEntry,
  type LineupFormat,
  lineupImageUrl,
  lineupLabel,
} from './model/lineup'
export {
  EXPLODE_START,
  type FrameState,
  SEQUENCE_FRAMES,
  SEQUENCE_SIZES,
  type SequenceFormat,
  type SequenceSize,
  TURN_FRAMES,
  frameState,
  pickSequenceSize,
  sequenceFrameUrl,
  sequenceSource,
} from './model/sequence'
export {
  BEATS_PER_SECOND,
  type HandAngles,
  handAngles,
  showcaseTime,
} from './model/time'
export {
  type PusherPresses,
  WATCH_SCALE,
  WatchModel,
  type WatchModelProps,
  getWatchGeometries,
} from './ui/WatchModel'
export { WatchLighting, type WatchLightingProps } from './ui/WatchLighting'
