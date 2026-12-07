// 작품을 GIF·PNG·스프라이트 시트로 만들어 미리 보고 내려받는 패널입니다. 홍보 페이지의 체험과 스튜디오의 내보내기 창이 함께 씁니다.
// 흐름: 옵션 선택 → '만들기'(submit) → 프레임 준비 → 인코딩(GIF는 Worker) → Blob → 미리보기 주소(URL.createObjectURL) → 내려받기 링크

import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import type { Artwork } from '@/entities/artwork'
import { cx } from '@/shared/lib/classnames'
import { formatBytes, toFileName } from '@/shared/lib/download'
import { Button, buttonClassName } from '@/shared/ui/button'
import { encodeGif } from '../lib/encode-gif'
import { rgbaToPngBlob } from '../lib/png'
import {
  type ExportScale,
  artworkToFrames,
  artworkToSpriteSheet,
  availableScales,
} from '../lib/prepare-frames'
import styles from './ExportPanel.module.css'

// 내보내기 형식과 배경 선택지
export type ExportFormat = 'gif' | 'png' | 'sheet'
export type ExportBackground = 'none' | 'white' | 'night'

const FORMAT_LABELS: Record<ExportFormat, string> = {
  gif: 'GIF 애니메이션',
  png: 'PNG 현재 프레임',
  sheet: 'PNG 스프라이트 시트',
}

// 배경 선택지: color가 null이면 투명으로 둡니다.
const BACKGROUNDS: ReadonlyArray<{
  value: ExportBackground
  label: string
  color: string | null
}> = [
  { value: 'none', label: '투명', color: null },
  { value: 'white', label: '흰색', color: '#ffffff' },
  { value: 'night', label: '검은색', color: '#0f0308' },
]

// 만들어진 결과(미리보기 주소·크기·팔레트 등)
interface ExportResult {
  url: string
  fileName: string
  format: ExportFormat
  size: number
  width: number
  height: number
  frameCount: number
  colorCount: number | null
  palette: string[]
}

// 진행 상태: 유휴 / 만드는 중(0~1) / 끝남 / 실패. 하나의 값으로 묶어 '동시에 참'이 될 수 없는 상태를 막습니다(판별 유니온).
type Status =
  | { kind: 'idle' }
  | { kind: 'working'; progress: number }
  | { kind: 'done'; message: string }
  | { kind: 'error'; message: string }

// 부모가 주는 값: 작품과, 형식·배율·배경의 시작값
export interface ExportPanelProps {
  artwork: Artwork
  /** PNG 한 장으로 내보낼 프레임 (기본: 첫 프레임) */
  frameId?: string
  formats?: readonly ExportFormat[]
  defaultScale?: ExportScale
  defaultBackground?: ExportBackground
  /** 확장자를 뺀 파일 이름 */
  fileName?: string
  tone?: 'light' | 'dark'
}

// GIF 팔레트(바이트 배열)를 CSS 색 문자열 목록으로 바꿉니다.
function toHex(palette: Uint8Array, count: number): string[] {
  const colors: string[] = []
  for (let i = 0; i < count; i += 1) {
    const [r, g, b] = palette.subarray(i * 3, i * 3 + 3)
    colors.push(`rgb(${r} ${g} ${b})`)
  }
  return colors
}

/** 작품을 GIF·PNG로 만들어 미리 보고 내려받는 패널 */
export function ExportPanel({
  artwork,
  frameId,
  formats = ['gif'],
  defaultScale = 4,
  defaultBackground = 'none',
  fileName = 'crimson-arc',
  tone = 'light',
}: ExportPanelProps) {
  const scales = availableScales(artwork)
  const [format, setFormat] = useState<ExportFormat>(formats[0] ?? 'gif')
  const [scale, setScale] = useState<ExportScale>(defaultScale)
  const [background, setBackground] =
    useState<ExportBackground>(defaultBackground)
  const [loop, setLoop] = useState(true)
  const [dither, setDither] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [result, setResult] = useState<ExportResult | null>(null)
  const busy = useRef(false)
  /** 만드는 중인 작업. 패널이 사라지면(스튜디오 내보내기 창을 닫는 등) 그만둡니다. */
  const job = useRef<AbortController | null>(null)
  const groupId = useId()

  // 선택한 배율이 작품 크기로는 못 쓰는 값이면 가능한 가장 큰 배율로 바꿔 씁니다.
  const effectiveScale = scales.includes(scale) ? scale : (scales.at(-1) ?? 1)
  const isGif = format === 'gif'

  // useEffect의 정리 함수: 결과가 바뀌거나 패널이 사라질 때 이전 미리보기 주소를 해제해 메모리를 돌려줍니다.
  // 새 결과를 만들거나 패널이 사라지면 이전 미리보기 주소를 놓아줍니다.
  useEffect(() => {
    if (!result) return
    return () => URL.revokeObjectURL(result.url)
  }, [result])

  // 만드는 도중 패널이 사라지면 Worker를 멈추고, 끝난 결과로 주소를 만들지 않습니다.
  // 패널이 사라질 때 진행 중인 작업을 취소합니다.
  useEffect(() => () => job.current?.abort(), [])

  // '만들기' 제출: 형식에 따라 프레임을 준비하고 파일(Blob)로 만듭니다.
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // 빠르게 두 번 눌러도 한 번만 만들도록 렌더와 상관없는 잠금을 씁니다.
    if (busy.current) return
    busy.current = true
    const controller = new AbortController()
    job.current = controller
    setStatus({ kind: 'working', progress: 0 })
    const color =
      BACKGROUNDS.find((option) => option.value === background)?.color ?? null
    try {
      let blob: Blob
      let width: number
      let height: number
      let frameCount = artwork.frames.length
      let colorCount: number | null = null
      let palette: string[] = []

      // GIF: 프레임을 준비해 Worker로 인코딩하고 진행률을 상태에 반영합니다. loop 0은 무한 반복입니다.
      if (format === 'gif') {
        const prepared = artworkToFrames(artwork, {
          scale: effectiveScale,
          background: color,
        })
        const encoded = await encodeGif(
          {
            width: prepared.width,
            height: prepared.height,
            frames: prepared.frames,
            loop: loop ? 0 : undefined,
            dither,
          },
          (progress) => setStatus({ kind: 'working', progress }),
          controller.signal,
        )
        blob = new Blob([encoded.bytes as Uint8Array<ArrayBuffer>], {
          type: 'image/gif',
        })
        width = prepared.width
        height = prepared.height
        colorCount = encoded.colorCount + (encoded.transparent ? 1 : 0)
        palette = toHex(encoded.palette, encoded.colorCount)
        // PNG 한 장: 지정한 프레임(없으면 첫 프레임)만 준비해 PNG로 만듭니다.
      } else if (format === 'png') {
        const target = frameId ?? artwork.frames[0].id
        const prepared = artworkToFrames(artwork, {
          scale: effectiveScale,
          background: color,
          frameIds: [target],
        })
        blob = await rgbaToPngBlob(
          prepared.frames[0].rgba,
          prepared.width,
          prepared.height,
        )
        width = prepared.width
        height = prepared.height
        frameCount = 1
        // 스프라이트 시트: 모든 프레임을 가로로 이은 PNG
      } else {
        const sheet = artworkToSpriteSheet(artwork, {
          scale: effectiveScale,
          background: color,
        })
        blob = await rgbaToPngBlob(sheet.rgba, sheet.width, sheet.height)
        width = sheet.width
        height = sheet.height
      }

      // 그사이 패널이 사라졌으면 결과를 버립니다. (놓아줄 곳이 없는 미리보기 주소를 만들지 않음)
      // 그사이 패널이 사라졌으면 결과를 버립니다. (놓아줄 곳이 없는 미리보기 주소를 만들지 않음)
      if (controller.signal.aborted) return
      const name = toFileName(
        format === 'sheet' ? `${fileName}-sheet` : fileName,
        format === 'gif' ? 'gif' : 'png',
      )
      setResult({
        url: URL.createObjectURL(blob),
        fileName: name,
        format,
        size: blob.size,
        width,
        height,
        frameCount,
        colorCount,
        palette,
      })
      setStatus({
        kind: 'done',
        message: `${FORMAT_LABELS[format]}을 만들었습니다. ${formatBytes(blob.size)}${
          colorCount === null ? '' : `, 팔레트 ${colorCount}색`
        }. 아래에서 미리 보고 내려받으세요.`,
      })
      // 취소로 끝난 것은 오류로 알리지 않고, 진짜 실패만 원인과 해결 방법을 알립니다.
    } catch (error) {
      if (controller.signal.aborted) return
      const reason = error instanceof Error ? error.message : String(error)
      setStatus({
        kind: 'error',
        message: `파일을 만들지 못했습니다. (${reason}) 배율을 낮춰 다시 시도하세요.`,
      })
      // 성공이든 실패든 잠금을 풀고, 내 작업이면 작업 표시를 지웁니다.
    } finally {
      busy.current = false
      if (job.current === controller) job.current = null
    }
  }

  // 진행 중인지(버튼 비활성·진행률 표시용)
  const working = status.kind === 'working'

  return (
    <form className={cx(styles.panel, styles[tone])} onSubmit={onSubmit}>
      {/* 옵션 영역: 형식·배율·배경은 네이티브 라디오를 fieldset+legend로 묶어 스크린 리더가 그룹 이름을 읽습니다. */}
      <div className={styles.options}>
        {formats.length > 1 ? (
          <fieldset className={styles.group}>
            <legend className={styles.legend}>형식</legend>
            <div className={styles.choices}>
              {formats.map((value) => (
                <label
                  key={value}
                  className={styles.choice}
                  data-checked={format === value}
                >
                  <input
                    className={styles.choiceInput}
                    type="radio"
                    name={`${groupId}-format`}
                    value={value}
                    checked={format === value}
                    onChange={() => setFormat(value)}
                  />
                  {FORMAT_LABELS[value]}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        {/* 배율 선택: 작품 크기로 만들 수 있는 정수배만 보여 줍니다. */}
        <fieldset className={styles.group}>
          <legend className={styles.legend}>배율</legend>
          <div className={styles.choices}>
            {scales.map((value) => (
              <label
                key={value}
                className={styles.choice}
                data-checked={effectiveScale === value}
              >
                <input
                  className={styles.choiceInput}
                  type="radio"
                  name={`${groupId}-scale`}
                  value={value}
                  checked={effectiveScale === value}
                  onChange={() => setScale(value)}
                />
                ×{value}{' '}
                <span className={styles.choiceHint}>
                  ({artwork.width * value}×{artwork.height * value})
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* 배경 선택 */}
        <fieldset className={styles.group}>
          <legend className={styles.legend}>배경</legend>
          <div className={styles.choices}>
            {BACKGROUNDS.map((option) => (
              <label
                key={option.value}
                className={styles.choice}
                data-checked={background === option.value}
              >
                <input
                  className={styles.choiceInput}
                  type="radio"
                  name={`${groupId}-background`}
                  value={option.value}
                  checked={background === option.value}
                  onChange={() => setBackground(option.value)}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* GIF에서만 쓰는 옵션: 반복·디더링(색을 점으로 섞어 적은 색으로 사진을 표현하는 기법) */}
        {isGif ? (
          <div className={styles.checks}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={loop}
                onChange={(event) => setLoop(event.target.checked)}
              />
              무한 반복
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={dither}
                onChange={(event) => setDither(event.target.checked)}
              />
              디더링 (색이 많은 사진에 알맞음)
            </label>
          </div>
        ) : null}
      </div>

      {/* 실행 영역: 만들기 버튼, 진행률, 상태 안내 */}
      <div className={styles.actions}>
        <Button
          type="submit"
          variant="crimson"
          icon="sparkle"
          disabled={working}
        >
          {isGif ? 'GIF 만들기' : 'PNG 만들기'}
        </Button>
        {/* <progress>: 네이티브 진행 막대. 스크린 리더가 값을 읽습니다. */}
        {working ? (
          <progress
            className={styles.progress}
            aria-label="만드는 중"
            value={status.progress}
            max={1}
          />
        ) : null}
        <p
          role="status"
          className={cx(styles.status, status.kind === 'error' && styles.error)}
        >
          {status.kind === 'working'
            ? `${FORMAT_LABELS[format]}을 만드는 중입니다.`
            : status.kind === 'done' || status.kind === 'error'
              ? status.message
              : ''}
        </p>
      </div>

      {/* 결과 미리보기와 정보, 내려받기 링크. 미리보기 대체 텍스트에 크기와 프레임 수를 담습니다. */}
      {result ? (
        <figure className={styles.result}>
          <div className={styles.preview}>
            <img
              src={result.url}
              width={result.width}
              height={result.height}
              alt={`만든 ${FORMAT_LABELS[result.format]} 미리보기, ${result.width}×${result.height}픽셀, 프레임 ${result.frameCount}장`}
            />
          </div>
          <figcaption>
            <dl className={styles.stats}>
              <div>
                <dt>파일 크기</dt>
                <dd>{formatBytes(result.size)}</dd>
              </div>
              <div>
                <dt>해상도</dt>
                <dd>
                  {result.width}×{result.height}
                </dd>
              </div>
              <div>
                <dt>프레임</dt>
                <dd>{result.frameCount}장</dd>
              </div>
              {result.colorCount === null ? null : (
                <div>
                  <dt>팔레트</dt>
                  <dd>{result.colorCount}색</dd>
                </div>
              )}
            </dl>
            {/* 팔레트 견본은 장식이라 스크린 리더에서 숨깁니다(색 수는 위 목록에 글로 있음). */}
            {result.palette.length > 0 ? (
              <div className={styles.palette} aria-hidden="true">
                {result.palette.map((color, index) => (
                  <span
                    key={`${color}-${index}`}
                    className={styles.swatch}
                    style={{ background: color }}
                  />
                ))}
              </div>
            ) : null}
            {/* 내려받기: 버튼처럼 보이는 링크(download 속성). 이동이 아니라 파일 저장이므로 링크가 맞는 요소입니다. */}
            <a
              href={result.url}
              download={result.fileName}
              className={buttonClassName({
                variant: tone === 'dark' ? 'light' : 'solid',
                size: 'sm',
              })}
            >
              <span>{result.fileName} 내려받기</span>
            </a>
          </figcaption>
        </figure>
      ) : null}
    </form>
  )
}
