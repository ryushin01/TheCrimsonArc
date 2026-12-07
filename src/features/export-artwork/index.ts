// export-artwork 기능의 공개 API: 작품을 GIF·PNG·스프라이트 시트로 내보내는 함수와 내보내기 패널 UI

export { encodeGif } from './lib/encode-gif'
export { rgbaToPngBlob } from './lib/png'
export {
  type ExportScale,
  MAX_EXPORT_SIZE,
  artworkToFrames,
  artworkToSpriteSheet,
  availableScales,
} from './lib/prepare-frames'
export {
  type ExportBackground,
  type ExportFormat,
  ExportPanel,
  type ExportPanelProps,
} from './ui/ExportPanel'
