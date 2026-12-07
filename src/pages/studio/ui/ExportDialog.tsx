// 스튜디오의 내보내기 창: 공용 Dialog 안에 export-artwork 기능의 패널을 넣습니다.

import { ExportPanel } from '@/features/export-artwork'
import { Dialog } from '@/shared/ui/dialog'
import { useStudio } from '../model/use-studio'

export interface ExportDialogProps {
  open: boolean
  onClose: () => void
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const artwork = useStudio((state) => state.artwork)
  const frameId = useStudio((state) => state.activeFrameId)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="내보내기"
      description="GIF 애니메이션, 지금 프레임 PNG, 모든 프레임을 이은 스프라이트 시트 PNG로 내려받습니다. 숨긴 레이어는 빠집니다."
      tone="dark"
      size="wide"
    >
      {/* 닫혀 있을 때는 패널을 그리지 않아, 열 때마다 처음 상태로 시작하고 열려 있는 동안만 작업을 합니다. */}
      {open ? (
        <ExportPanel
          artwork={artwork}
          frameId={frameId}
          formats={['gif', 'png', 'sheet']}
          defaultScale={4}
          fileName="crimson-arc-studio"
          tone="dark"
        />
      ) : null}
    </Dialog>
  )
}
