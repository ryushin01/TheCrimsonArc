// /studio/ 페이지: 픽셀 애니메이션 스튜디오 화면 전체를 조립합니다. 상태는 studio-store에, 그리기 도구는 lib/tools에, 화면 조각은 이 폴더의 컴포넌트에 나눠 두었고 여기서는 연결만 합니다.

import { useCallback, useEffect, useState } from 'react'
import { createArtwork } from '@/entities/artwork'
import {
  HANDOFF_PARAM,
  importedToArtwork,
  placeImageAsLayer,
  readImageFile,
  receiveHandedOffImage,
} from '@/features/import-image'
import { EDITOR_SECTIONS, ROUTES, sectionNav } from '@/shared/config'
import { SiteHeader } from '@/widgets/site-header'
import {
  useHistoryShortcuts,
  useLeaveGuard,
  usePlayback,
} from '../lib/use-studio-effects'
import type { StudioStore } from '../model/studio-store'
import { useStudio, useStudioStore } from '../model/use-studio'
import { CanvasView } from './CanvasView'
import { ExportDialog } from './ExportDialog'
import { LayersPanel } from './LayersPanel'
import { NewArtworkDialog } from './NewArtworkDialog'
import { StudioProvider } from './StudioProvider'
import styles from './StudioPage.module.css'
import { Timeline } from './Timeline'
import { ToolPanel } from './ToolPanel'
import { Toolbar } from './Toolbar'

// 화면 낭독기 알림: 상태 저장소의 message가 바뀔 때마다 보이지 않게 읽어 줍니다.
function Announcer() {
  const message = useStudio((state) => state.message)
  const messageId = useStudio((state) => state.messageId)
  // 같은 문장이 이어져도 다시 읽히도록 보이지 않는 글자(영폭 공백)를 번갈아 붙입니다.
  // 같은 문장이 이어져도 다시 읽히도록 보이지 않는 글자를 번갈아 붙입니다.
  return (
    <p role="status" className="visually-hidden">
      {message ? `${message}${messageId % 2 ? '​' : ''}` : ''}
    </p>
  )
}

// 상태 줄: 크기·프레임·레이어·되돌리기 단계와 '작업은 이 브라우저에만 있다'는 안내
function StatusBar() {
  const artwork = useStudio((state) => state.artwork)
  const frameIndex = useStudio((state) =>
    state.artwork.frames.findIndex((frame) => frame.id === state.activeFrameId),
  )
  const layer = useStudio((state) =>
    state.artwork.layers.find((item) => item.id === state.activeLayerId),
  )
  const past = useStudio((state) => state.past.length)
  return (
    <p className={styles.status}>
      <span>
        {artwork.width}×{artwork.height}px
      </span>
      <span>
        프레임 {frameIndex + 1}/{artwork.frames.length}
      </span>
      <span>레이어 ‘{layer?.name}’</span>
      <span>되돌리기 {past}단계</span>
      <span>작업은 이 브라우저에만 있습니다. 떠나기 전에 내보내세요.</span>
    </p>
  )
}

// 스튜디오 화면 본체: 가져오기 흐름과 대화상자 열림 상태를 맡습니다.
function StudioScreen() {
  const store: StudioStore = useStudioStore()
  const [newOpen, setNewOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  usePlayback(store)
  useHistoryShortcuts(store)
  useLeaveGuard()

  // 이미지 가져오기: 'open'은 작품 전체를 바꾸고 'layer'는 새 레이어로 얹습니다. 실패하면 원인을 한국어로 보여 줍니다.
  const importFile = useCallback(
    async (file: File, mode: 'open' | 'layer', origin = '') => {
      setBusy(true)
      setError(null)
      try {
        const image = await readImageFile(file)
        const resized =
          image.width !== image.originalWidth
            ? ` (원본 ${image.originalWidth}×${image.originalHeight}에서 줄임)`
            : ''
        // 새 작품으로 열기: 되돌리기로 이전 작품을 되찾을 수 있게 replaceArtwork를 씁니다.
        if (mode === 'open') {
          store.replaceArtwork(
            importedToArtwork(image),
            `${origin}‘${file.name}’을(를) 열었습니다. ${image.width}×${image.height}${resized}, 프레임 ${image.frames.length}장.`,
          )
          return
        }
        const state = store.get()
        const result = placeImageAsLayer(
          state.artwork,
          image,
          state.activeFrameId,
        )
        // 레이어가 한도에 닿아 못 얹으면 안내합니다.
        if (!result.layerId) {
          setError(
            '레이어가 가득 찼습니다. 레이어를 하나 지운 뒤 다시 가져와 주세요.',
          )
          return
        }
        store.commit(result.artwork, {
          message: `‘${file.name}’을(를) 새 레이어로 놓았습니다${resized}. 프레임 ${result.placedFrames}장에 들어갔습니다.`,
        })
        store.selectLayer(result.layerId)
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason))
      } finally {
        setBusy(false)
      }
    },
    [store],
  )

  // 홍보 페이지에서 '스튜디오에서 이어 그리기'를 눌러 넘어오면 주소에 ?open이 붙어 있습니다. 주소는 바로 지우고(새로고침 시 다시 열지 않도록) 맡겨 둔 파일을 받아 엽니다.
  // 홍보 페이지의 '스튜디오에서 이어 그리기'로 넘어온 이미지를 엽니다.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.has(HANDOFF_PARAM)) return
    params.delete(HANDOFF_PARAM)
    const query = params.toString()
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}`,
    )
    void receiveHandedOffImage().then((file) => {
      if (file) void importFile(file, 'open', '홍보 페이지에서 넘긴 ')
      else
        store.announce('넘겨받은 이미지가 없습니다. [열기]로 직접 열어 주세요.')
    })
  }, [importFile, store])

  return (
    <>
      <SiteHeader
        page="studio"
        dark
        nav={sectionNav(EDITOR_SECTIONS, ROUTES.editor)}
        cta={{
          href: ROUTES.studio,
          label: 'Studio',
          title: '스튜디오',
          current: true,
        }}
      />
      <main id="main" className={styles.studio}>
        <Toolbar
          busy={busy}
          error={error}
          onNew={() => setNewOpen(true)}
          onOpenFile={(file) => void importFile(file, 'open')}
          onPlaceFile={(file) => void importFile(file, 'layer')}
          onExport={() => setExportOpen(true)}
        />
        <div className={styles.workspace}>
          <ToolPanel />
          <CanvasView onDropFile={(file) => void importFile(file, 'layer')} />
          <LayersPanel />
        </div>
        <Timeline />
        <StatusBar />
        <Announcer />
      </main>
      <NewArtworkDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={({ width, height, fps }) => {
          store.replaceArtwork(
            createArtwork({ width, height, fps }),
            `${width}×${height} 새 작품을 만들었습니다. 되돌리기로 이전 작품을 되찾을 수 있습니다.`,
          )
          setNewOpen(false)
        }}
      />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  )
}

// Provider로 감싸 저장소를 만들고 화면에 나눠 줍니다.
export function StudioPage() {
  return (
    <StudioProvider>
      <StudioScreen />
    </StudioProvider>
  )
}
