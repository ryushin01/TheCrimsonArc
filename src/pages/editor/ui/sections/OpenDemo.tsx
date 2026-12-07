// '열기' 구간의 데모: 이미지(또는 샘플 사진)를 열어 픽셀 아트로 줄여 비교하고, 결과를 스튜디오로 넘겨 이어 그립니다. 파일은 브라우저 밖으로 나가지 않습니다.

import { useId, useMemo, useRef, useState } from 'react'
import { PixelCanvas } from '@/entities/artwork'
import { encodeGif, rgbaToPngBlob } from '@/features/export-artwork'
import {
  HANDOFF_PARAM,
  ImageDropzone,
  type ImportedImage,
  handOffImage,
  readImageFile,
} from '@/features/import-image'
import { ROUTES } from '@/shared/config'
import { Button } from '@/shared/ui/button'
import { pixelate } from '../../lib/pixelate'
import { createSamplePhoto } from '../../lib/sample-photo'
import styles from './OpenDemo.module.css'

// 픽셀 크기 선택지(긴 변)
const SIZES = [32, 48, 64, 96] as const

/** 기존 이미지를 열어 픽셀 아트로 줄여 보고, 스튜디오로 넘겨 이어 그립니다. */
export function OpenDemo() {
  // 열어 온 이미지, 선택한 크기·색 수, 처리 중·오류·안내 상태
  const [image, setImage] = useState<ImportedImage | null>(null)
  const [size, setSize] = useState<(typeof SIZES)[number]>(64)
  const [colors, setColors] = useState(16)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  // 스튜디오로 넘기는 중인지: 두 번 눌러도 한 번만 넘기려는 잠금입니다(렌더와 무관해 ref).
  const handing = useRef(false)
  const groupId = useId()
  const rangeId = useId()

  // useMemo: 이미지·크기·색 수가 바뀔 때만 픽셀 아트로 다시 변환합니다.
  const art = useMemo(
    () => (image ? pixelate(image, size, colors) : null),
    [image, size, colors],
  )

  // 파일을 열어 256px 안으로 줄여 읽습니다. 실패하면 원인과 방법이 든 오류를 보여 줍니다.
  const open = async (file: File) => {
    setBusy(true)
    setError(null)
    setStatus('')
    try {
      const next = await readImageFile(file, { maxSize: 256 })
      setImage(next)
      setStatus(
        `‘${file.name}’을(를) 열었습니다. ${next.originalWidth}×${next.originalHeight}${
          next.animated ? `, 프레임 ${next.frames.length}장` : ''
        }`,
      )
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  // 샘플 사진을 그려 같은 흐름으로 엽니다.
  const openSample = async () => {
    try {
      await open(await createSamplePhoto())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    }
  }

  // 스튜디오로 넘기기: 움직이는 이미지는 GIF로, 정지 이미지는 PNG로 파일을 만들어 IndexedDB에 맡기고 /studio/?open=1로 이동합니다.
  const continueInStudio = async () => {
    if (!art || !image || handing.current) return
    handing.current = true
    setBusy(true)
    try {
      let file: File
      if (art.frames.length > 1) {
        const { bytes } = await encodeGif({
          width: art.width,
          height: art.height,
          frames: art.frames.map((rgba) => ({
            rgba: rgba.slice(),
            delayMs: 1000 / image.fps,
          })),
          loop: 0,
        })
        file = new File(
          [bytes as Uint8Array<ArrayBuffer>],
          `${image.name}-pixel.gif`,
          { type: 'image/gif' },
        )
      } else {
        const blob = await rgbaToPngBlob(art.frames[0], art.width, art.height)
        file = new File([blob], `${image.name}-pixel.png`, {
          type: 'image/png',
        })
      }
      if (!(await handOffImage(file))) {
        throw new Error(
          '브라우저 저장소를 쓸 수 없어 넘기지 못했습니다. 스튜디오에서 [열기]로 직접 열어 주세요.',
        )
      }
      // 성공하면 페이지를 떠나므로 잠금은 실패했을 때만 풉니다.
      // 성공하면 페이지를 떠나므로 잠금은 실패했을 때만 풉니다.
      window.location.assign(`${ROUTES.studio}?${HANDOFF_PARAM}=1`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      handing.current = false
      setBusy(false)
    }
  }

  return (
    <div className={styles.demo}>
      {/* 파일 올리기 영역(끌어다 놓기·고르기)과 샘플 버튼 */}
      <ImageDropzone onFile={open} busy={busy} error={error}>
        <Button
          variant="outline"
          size="sm"
          icon="sparkle"
          iconPosition="start"
          disabled={busy}
          onClick={openSample}
        >
          샘플 이미지로 해 보기
        </Button>
      </ImageDropzone>

      {/* 상태 안내(role="status") */}
      <p role="status" className={styles.status}>
        {status}
      </p>

      {/* 이미지를 열면 원본과 픽셀 아트를 나란히 비교하고 조절 도구를 보여 줍니다. */}
      {image && art ? (
        <>
          <div className={styles.compare}>
            <figure className={styles.figure}>
              <div className={styles.frame}>
                <PixelCanvas
                  data={image.frames[0]}
                  width={image.width}
                  height={image.height}
                  className={styles.smooth}
                  label={`원본 이미지 ${image.name}`}
                />
              </div>
              <figcaption>
                <span>원본</span>
                <span>
                  {image.width}×{image.height}
                </span>
              </figcaption>
            </figure>
            <figure className={styles.figure}>
              <div className={styles.frame}>
                <PixelCanvas
                  data={art.frames[0]}
                  width={art.width}
                  height={art.height}
                  label={`픽셀 아트로 바꾼 이미지, ${art.width}×${art.height}픽셀, ${art.colorCount}색`}
                />
              </div>
              <figcaption>
                <span>픽셀 아트</span>
                <span>
                  {art.width}×{art.height} · {art.colorCount}색
                </span>
              </figcaption>
            </figure>
          </div>

          {/* 조절: 픽셀 크기(라디오)와 색 수(슬라이더) */}
          <div className={styles.controls}>
            <fieldset className={styles.group}>
              <legend className={styles.legend}>픽셀 크기 (긴 변)</legend>
              <div className={styles.choices}>
                {SIZES.map((value) => (
                  <label
                    key={value}
                    className={styles.choice}
                    data-checked={size === value}
                  >
                    <input
                      type="radio"
                      name={`${groupId}-size`}
                      value={value}
                      checked={size === value}
                      onChange={() => setSize(value)}
                    />
                    {value}px
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={rangeId} className={styles.rangeLabel}>
                색 수
              </label>
              <div className={styles.range}>
                <input
                  id={rangeId}
                  type="range"
                  min={4}
                  max={32}
                  step={2}
                  value={colors}
                  onChange={(event) => setColors(Number(event.target.value))}
                />
                <output htmlFor={rangeId}>{colors}</output>
              </div>
            </div>
          </div>

          {/* 스튜디오에서 이어 그리기 버튼 */}
          <div className={styles.actions}>
            <Button
              variant="crimson"
              icon="arrow-right"
              disabled={busy}
              onClick={continueInStudio}
            >
              스튜디오에서 이어 그리기
            </Button>
          </div>
        </>
      ) : null}
    </div>
  )
}
